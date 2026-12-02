import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fold, topMatches } from "@/lib/nobitex/text";

type Fact = {
  text: string;
  at: string;
};

type Store = {
  facts: Fact[];
};

const file = path.join(process.cwd(), "data", "memory.json");

async function load(): Promise<Store> {
  try {
    const raw = await readFile(file, "utf8");
    const data = JSON.parse(raw) as Store;
    if (!Array.isArray(data.facts)) return { facts: [] };
    return {
      facts: data.facts.filter((fact) => typeof fact?.text === "string").slice(-50),
    };
  } catch {
    return { facts: [] };
  }
}

async function save(store: Store) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(store, null, 2), "utf8");
}

export async function saveFact(text: string) {
  const clean = text.trim().slice(0, 500);
  if (clean.length < 2) return "نکته‌ای برای ذخیره نیامد.";

  const store = await load();
  store.facts.push({ text: clean, at: new Date().toISOString() });
  store.facts = store.facts.slice(-50);
  await save(store);
  return `در حافظه ذخیره شد: ${clean}`;
}

export async function clearMemory() {
  await save({ facts: [] });
  return "حافظه پاک شد.";
}

export async function remember(text: string) {
  const noted = await takeMemory(text);
  if (noted) return noted;
  return saveFact(text);
}

export async function takeMemory(question: string) {
  const folded = fold(question);

  if (/حافظه را پاک کن|پاک کردن حافظه|همه چیز را فراموش/.test(folded)) {
    await save({ facts: [] });
    return "حافظه پاک شد.";
  }

  const cue =
    /(?:به خاطر بسپار|یاد بگیر که|حفظ کن که|یادت باشه که)\s*(?:که\s*)?/.exec(
      folded,
    );
  if (!cue) return "";

  const text = folded.slice(cue.index + cue[0].length).trim();
  if (text.length < 2) return "";

  const store = await load();
  store.facts.push({ text, at: new Date().toISOString() });
  store.facts = store.facts.slice(-50);
  await save(store);
  return `در حافظه ذخیره شد: ${text}`;
}

export async function listFacts() {
  const store = await load();
  return store.facts;
}

export async function recall(question: string) {
  const store = await load();
  if (!store.facts.length) return [];

  if (/حافظه|یادت هست|چی گفتم|چه گفتم|چه چیزهایی/.test(fold(question))) {
    return store.facts.slice(-8);
  }

  return topMatches(question, store.facts, (fact) => fact.text, 5);
}
