import { KNOWLEDGE } from "@/lib/nobitex/knowledge";
import { recall, takeMemory } from "@/lib/nobitex/memory";
import {
  defaultFrame,
  describeCandles,
  describeMarketList,
  describeStats,
  detectFrame,
  detectMarkets,
  wantsCandles,
  wantsMarketList,
  wantsOverview,
} from "@/lib/nobitex/market";
import { fold, topMatches } from "@/lib/nobitex/text";

export async function readMarket(question: string) {
  const folded = fold(question);
  const parts: string[] = [];

  if (wantsMarketList(question)) {
    parts.push(await describeMarketList());
  }

  let markets = detectMarkets(question);
  const frame = detectFrame(question);
  const analyze = wantsCandles(question, frame) && markets.length > 0;

  if (!markets.length && wantsOverview(question) && !wantsMarketList(question)) {
    markets = detectMarkets("بیت کوین و تتر");
  }

  if (!markets.length && !parts.length) {
    return "داده زنده برای این سؤال خوانده نشد، چون سؤال درباره قیمت یا وضعیت یک بازار نبود.";
  }

  let assumed = "";
  const usedFrame = frame ?? defaultFrame;
  if (analyze && !frame) {
    assumed = "تایم‌فریم در سؤال نبود. کندل یک‌ساعته فرض شد.";
  }

  for (const market of markets) {
    parts.push(await describeStats(market));
    if (analyze || (frame && markets.length)) {
      parts.push(await describeCandles(market, usedFrame));
    }
  }

  if (assumed) parts.push(assumed);
  if (!analyze && !frame && markets.length && /قیمت|چقدر|حجم|بازار/.test(folded)) {
    parts.push("کندل خوانده نشد چون سؤال تحلیل یا تایم‌فریم نداشت.");
  }

  return parts.join("\n\n");
}

export async function buildNobitexContext(question: string) {
  const memoryNote = await takeMemory(question);
  const chunks = topMatches(
    question,
    KNOWLEDGE,
    (chunk) => chunk.text,
    3,
    (chunk) => chunk.title,
  );
  const facts = await recall(question);

  let live = "داده زنده خوانده نشد.";
  try {
    live = await readMarket(question);
  } catch (error) {
    const message = error instanceof Error ? error.message : "خطای نامشخص";
    live = `خواندن API نوبیتکس ناموفق بود: ${message}. هیچ قیمت یا وضعیتی نساز.`;
  }

  const knowledge = chunks.length
    ? chunks.map((chunk) => `### ${chunk.title}\n${chunk.text}`).join("\n\n")
    : "قطعه‌ای از دانش نوبیتکس با این سؤال جور نشد.";

  const memory = facts.length
    ? facts.map((fact) => `- ${fact.text}`).join("\n")
    : "مورد مرتبطی در حافظه نیست.";

  return [
    "منابع این سؤال. فقط از همین متن جواب بده.",
    memoryNote,
    `دانش نوبیتکس:\n${knowledge}`,
    `حافظه:\n${memory}`,
    `داده زنده نوبیتکس:\n${live}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}
