import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { KNOWLEDGE } from "@/lib/nobitex/knowledge";
import { snapshotMarketDocs } from "@/lib/nobitex/market";
import { listFacts } from "@/lib/nobitex/memory";
import { topMatches } from "@/lib/nobitex/text";
import { EMBEDDING_MODEL, OPENROUTER_API_KEY, OPENROUTER_BASE, openRouterHeaders } from "@/lib/openrouter";

type Source = "knowledge" | "market" | "memory";

type Draft = {
  id: string;
  title: string;
  text: string;
  source: Source;
  hash: string;
};

type StoredDoc = Draft & {
  vector: number[];
};

type IndexFile = {
  embeddingModel: string;
  liveSyncedAt: string | null;
  liveError: string | null;
  docs: StoredDoc[];
};

const FILE = path.join(process.cwd(), "data", "rag-index.json");
const LIVE_TTL_MS = 3 * 60 * 1000;
const BATCH = 16;

const EMPTY: IndexFile = {
  embeddingModel: EMBEDDING_MODEL,
  liveSyncedAt: null,
  liveError: null,
  docs: [],
};

let syncing: Promise<void> | null = null;

function hashText(text: string) {
  const stable = text.replace(/زمان خواندن:[^\n]*\n?/g, "");
  return createHash("sha256").update(stable).digest("hex");
}

function draft(id: string, title: string, text: string, source: Source): Draft {
  return { id, title, text, source, hash: hashText(text) };
}

async function load(): Promise<IndexFile> {
  try {
    const raw = await readFile(FILE, "utf8");
    const data = JSON.parse(raw) as IndexFile;
    if (!Array.isArray(data.docs)) return { ...EMPTY };
    return {
      embeddingModel: typeof data.embeddingModel === "string" ? data.embeddingModel : "",
      liveSyncedAt: typeof data.liveSyncedAt === "string" ? data.liveSyncedAt : null,
      liveError: typeof data.liveError === "string" ? data.liveError : null,
      docs: data.docs.filter(
        (doc) =>
          typeof doc?.id === "string" &&
          typeof doc.text === "string" &&
          Array.isArray(doc.vector),
      ),
    };
  } catch {
    return { ...EMPTY, docs: [] };
  }
}

async function save(index: IndexFile) {
  await mkdir(path.dirname(FILE), { recursive: true });
  await writeFile(FILE, JSON.stringify(index), "utf8");
}

async function embed(input: string[]) {
  if (!OPENROUTER_API_KEY) {
    throw new Error("OPENROUTER_API_KEY برای ساخت embedding نیست");
  }

  const vectors: number[][] = [];

  for (let start = 0; start < input.length; start += BATCH) {
    const slice = input.slice(start, start + BATCH);
    const response = await fetch(`${OPENROUTER_BASE}/embeddings`, {
      method: "POST",
      headers: openRouterHeaders(),
      body: JSON.stringify({ model: EMBEDDING_MODEL, input: slice }),
      signal: AbortSignal.timeout(30000),
    });

    if (!response.ok) {
      const detail = (await response.text()).slice(0, 180);
      throw new Error(`embedding پاسخ ${response.status} داد: ${detail}`);
    }

    const json = (await response.json()) as {
      data?: { embedding?: number[]; index?: number }[];
    };
    const rows = Array.isArray(json.data) ? json.data : [];
    const ordered: any = rows
      .slice()
      .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
      .map((row) => row.embedding);

    if (ordered.length !== slice.length || ordered.some((row: any) => !Array.isArray(row))) {
      throw new Error("پاسخ embedding ناقص بود");
    }

    vectors.push(...ordered);
  }

  return vectors;
}

function cosine(a: number[], b: number[]) {
  let dot = 0;
  let left = 0;
  let right = 0;
  const length = Math.min(a.length, b.length);
  for (let i = 0; i < length; i += 1) {
    dot += a[i] * b[i];
    left += a[i] * a[i];
    right += b[i] * b[i];
  }
  if (!left || !right) return 0;
  return dot / (Math.sqrt(left) * Math.sqrt(right));
}

function merge(previous: StoredDoc[], drafts: Draft[]): StoredDoc[] {
  const byId = new Map(previous.map((doc) => [doc.id, doc]));
  return drafts.map((item) => {
    const old = byId.get(item.id);
    if (old && old.hash === item.hash && old.vector.length) return { ...old, ...item };
    return { ...item, vector: [] };
  });
}

async function knowledgeAndMemory() {
  const facts = await listFacts();
  return [
    ...KNOWLEDGE.map((chunk) => draft(`knowledge:${chunk.id}`, chunk.title, chunk.text, "knowledge")),
    ...facts.map((fact, index) =>
      draft(`memory:${fact.at}:${index}`, "حافظه کاربر", fact.text, "memory"),
    ),
  ];
}

async function syncIndex() {
  const index = await load();
  let dirty = false;
  if (index.embeddingModel !== EMBEDDING_MODEL) {
    index.docs = [];
    index.embeddingModel = EMBEDDING_MODEL;
    index.liveSyncedAt = null;
    dirty = true;
  }

  const drafts = await knowledgeAndMemory();
  const fresh =
    !index.liveSyncedAt || Date.now() - Date.parse(index.liveSyncedAt) > LIVE_TTL_MS;

  if (fresh) {
    try {
      const markets = await snapshotMarketDocs();
      for (const market of markets) {
        drafts.push(draft(market.id, market.title, market.text, "market"));
      }
      index.liveSyncedAt = new Date().toISOString();
      index.liveError = null;
      dirty = true;
    } catch (error) {
      index.liveError = error instanceof Error ? error.message : "خواندن آمار نوبیتکس ناموفق بود";
      index.liveSyncedAt = new Date().toISOString();
      dirty = true;
      for (const doc of index.docs) {
        if (doc.source === "market") drafts.push(doc);
      }
    }
  } else {
    for (const doc of index.docs) {
      if (doc.source === "market") drafts.push(doc);
    }
  }

  const next = merge(index.docs, drafts);
  const pending = next.filter((doc) => doc.vector.length === 0);
  if (pending.length) {
    const vectors = await embed(pending.map((doc) => `${doc.title}\n${doc.text}`));
    pending.forEach((doc, docIndex) => {
      doc.vector = vectors[docIndex];
    });
    dirty = true;
  }

  const shapeChanged =
    next.length !== index.docs.length || next.some((doc, docIndex) => index.docs[docIndex]?.id !== doc.id);

  index.docs = next;
  if (dirty || shapeChanged) await save(index);
}

function ensureIndex() {
  if (!syncing) {
    syncing = syncIndex().finally(() => {
      syncing = null;
    });
  }
  return syncing;
}

function lexical(query: string, docs: { title: string; text: string; source: Source }[]) {
  const hits = topMatches(query, docs, (doc) => doc.text, 4, (doc) => doc.title);
  if (!hits.length) return "قطعه‌ای در ایندکس با این سؤال جور نشد.";
  return hits.map((doc) => `### ${doc.title} (${doc.source})\n${doc.text}`).join("\n\n");
}

export async function retrieveContext(query: string, limit = 5) {
  const clean = query.trim();
  if (clean.length < 2) return "سؤالی برای بازیابی نیست.";

  try {
    await ensureIndex();
    const index = await load();
    const [vector] = await embed([clean]);
    const ranked = index.docs
      .filter((doc) => doc.vector.length === vector.length)
      .map((doc) => ({ doc, score: cosine(vector, doc.vector) }))
      .sort((a, b) => b.score - a.score);

    const best = ranked[0]?.score ?? 0;
    const picked = ranked
      .filter((row) => row.score >= 0.22 && row.score >= best * 0.78)
      .slice(0, limit);

    const body = picked.length
      ? picked.map((row) => `### ${row.doc.title} (${row.doc.source})\n${row.doc.text}`).join("\n\n")
      : lexical(clean, index.docs);

    const stale = index.liveError
      ? `آخرین خواندن آمار نوبیتکس ناموفق بود: ${index.liveError}. قیمت تازه نساز.`
      : "";

    return [body, stale].filter(Boolean).join("\n\n");
  } catch (error) {
    const message = error instanceof Error ? error.message : "خطای نامشخص";
    const index = await load().catch(() => EMPTY);
    const docs = index.docs.length
      ? index.docs
      : KNOWLEDGE.map((chunk) => ({
          title: chunk.title,
          text: chunk.text,
          source: "knowledge" as const,
        }));
    return `بازیابی معنایی ناموفق بود: ${message}\n\n${lexical(clean, docs)}`;
  }
}
