import { fold } from "@/lib/nobitex/text";

const BASE = "https://apiv2.nobitex.ir";

type Quote = "rls" | "usdt";

type Coin = {
  id: string;
  title: string;
  fa: string[];
  en: string[];
};

export type Market = {
  src: string;
  dst: Quote;
  title: string;
  symbol: string;
  pair: string;
};

export type Frame = {
  resolution: string;
  label: string;
  seconds: number;
};

const COINS: Coin[] = [
  { id: "btc", title: "بیت‌کوین", fa: ["بیت کوین", "بیتکوین"], en: ["bitcoin", "btc"] },
  { id: "eth", title: "اتریوم", fa: ["اتریوم"], en: ["ethereum", "eth"] },
  { id: "usdt", title: "تتر", fa: ["تتر"], en: ["tether", "usdt"] },
  { id: "sol", title: "سولانا", fa: ["سولانا"], en: ["solana", "sol"] },
  { id: "doge", title: "دوج‌کوین", fa: ["دوج کوین", "دوجکوین"], en: ["dogecoin", "doge"] },
  { id: "xrp", title: "ریپل", fa: ["ریپل"], en: ["ripple", "xrp"] },
  { id: "trx", title: "ترون", fa: ["ترون"], en: ["tron", "trx"] },
  { id: "ada", title: "کاردانو", fa: ["کاردانو"], en: ["cardano", "ada"] },
  { id: "bnb", title: "بی‌ان‌بی", fa: ["بی ان بی", "بایننس کوین"], en: ["bnb"] },
  { id: "ltc", title: "لایت‌کوین", fa: ["لایت کوین", "لایتکوین"], en: ["litecoin", "ltc"] },
  { id: "shib", title: "شیبا", fa: ["شیبا"], en: ["shib"] },
  { id: "ton", title: "تون‌کوین", fa: ["تون کوین", "تونکوین"], en: ["toncoin", "ton"] },
];

const FRAMES: { re: RegExp; frame: Frame }[] = [
  { re: /دو\s*روز|(^|[^a-z])2d([^a-z]|$)/, frame: { resolution: "2D", label: "دو روز", seconds: 2 * 86400 } },
  { re: /سه\s*روز|(^|[^a-z])3d([^a-z]|$)/, frame: { resolution: "3D", label: "سه روز", seconds: 3 * 86400 } },
  { re: /روزانه|یک\s*روز|(^|[^a-z])1d([^a-z]|$)/, frame: { resolution: "D", label: "یک روز", seconds: 86400 } },
  { re: /دوازده\s*ساعت|(^|[^\d])12\s*ساعت/, frame: { resolution: "720", label: "دوازده ساعت", seconds: 12 * 3600 } },
  { re: /شش\s*ساعت|(^|[^\d])6\s*ساعت/, frame: { resolution: "360", label: "شش ساعت", seconds: 6 * 3600 } },
  { re: /چهار\s*ساعت|(^|[^\d])4\s*ساعت|(^|[^a-z])4h([^a-z]|$)/, frame: { resolution: "240", label: "چهار ساعت", seconds: 4 * 3600 } },
  { re: /سه\s*ساعت|(^|[^\d])3\s*ساعت|(^|[^a-z])3h([^a-z]|$)/, frame: { resolution: "180", label: "سه ساعت", seconds: 3 * 3600 } },
  { re: /یک\s*ساعت|(^|[^\d])1\s*ساعت|تایم\s*فریم\s*ساعت|(^|[^a-z])1h([^a-z]|$)/, frame: { resolution: "60", label: "یک ساعت", seconds: 3600 } },
  { re: /نیم\s*ساعت|(^|[^\d])30\s*دقیقه|(^|[^a-z])30m([^a-z]|$)/, frame: { resolution: "30", label: "۳۰ دقیقه", seconds: 1800 } },
  { re: /یک\s*ربع|ربع\s*ساعت|(^|[^\d])15\s*دقیقه|(^|[^a-z])15m([^a-z]|$)/, frame: { resolution: "15", label: "۱۵ دقیقه", seconds: 900 } },
  { re: /پنج\s*دقیقه|(^|[^\d])5\s*دقیقه|(^|[^a-z])5m([^a-z]|$)/, frame: { resolution: "5", label: "۵ دقیقه", seconds: 300 } },
  { re: /یک\s*دقیقه|(^|[^\d])1\s*دقیقه|(^|[^a-z])1m([^a-z]|$)/, frame: { resolution: "1", label: "۱ دقیقه", seconds: 60 } },
];

const HOUR = FRAMES.find((item) => item.frame.resolution === "60")!.frame;

type StatRow = {
  isClosed?: boolean;
  bestSell?: string;
  bestBuy?: string;
  volumeSrc?: string;
  volumeDst?: string;
  latest?: string;
  dayLow?: string;
  dayHigh?: string;
  dayOpen?: string;
  dayChange?: string;
};

type CandleResponse = {
  s?: string;
  errmsg?: string;
  t?: number[];
  o?: number[];
  h?: number[];
  l?: number[];
  c?: number[];
  v?: number[];
};

function hasEn(text: string, word: string) {
  return new RegExp(`(^|[^a-z0-9])${word}([^a-z0-9]|$)`).test(text);
}

function mentioned(text: string, coin: Coin) {
  return coin.fa.some((word) => text.includes(word)) || coin.en.some((word) => hasEn(text, word));
}

function toMarket(src: string, dst: Quote): Market {
  const coin = COINS.find((item) => item.id === src);
  const quote = dst === "usdt" ? "USDT" : "IRT";
  return {
    src,
    dst,
    title: coin?.title ?? src.toUpperCase(),
    symbol: `${src.toUpperCase()}${quote}`,
    pair: `${src}-${dst}`,
  };
}

export function detectMarkets(question: string): Market[] {
  const text = fold(question);
  const found = COINS.filter((coin) => mentioned(text, coin));
  const bases = found.filter((coin) => coin.id !== "usdt");
  const hasUsdt = found.some((coin) => coin.id === "usdt");

  if (!bases.length && hasUsdt) return [toMarket("usdt", "rls")];
  if (!bases.length) return [];

  if (bases.length === 1 && hasUsdt && !/و\s*تتر|و\s*usdt/.test(text)) {
    return [toMarket(bases[0].id, "usdt")];
  }

  const markets = bases.map((coin) => toMarket(coin.id, "rls"));
  if (hasUsdt) markets.push(toMarket("usdt", "rls"));
  return markets.slice(0, 2);
}

export function detectFrame(question: string): Frame | null {
  const text = fold(question);
  return FRAMES.find((item) => item.re.test(text))?.frame ?? null;
}

export function wantsCandles(question: string, frame: Frame | null) {
  if (frame) return true;
  return /وضعیت|تحلیل|روند|کندل|نمودار|rsi/.test(fold(question));
}

export function wantsOverview(question: string) {
  return /وضعیت بازار|حال بازار|بازار چطور|نمای بازار/.test(fold(question));
}

export function wantsMarketList(question: string) {
  return /چه بازار|لیست بازار|بازارها|چه رمز|کدام رمز|نمادها/.test(fold(question));
}

function amount(value: number) {
  const digits = value >= 1000 ? 0 : value >= 1 ? 2 : 6;
  return new Intl.NumberFormat("fa-IR", { maximumFractionDigits: digits }).format(value);
}

function price(value: number, dst: Quote) {
  if (dst === "usdt") return `${amount(value)} تتر`;
  return `${amount(value)} ریال (${amount(value / 10)} تومان)`;
}

function move(percent: number) {
  const text = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 2 }).format(
    Math.abs(percent),
  );
  if (Math.abs(percent) < 0.005) return "تقریباً بدون تغییر";
  return percent > 0 ? `${text} درصد بالاتر` : `${text} درصد پایین‌تر`;
}

function tehran(unixSeconds: number) {
  return new Intl.DateTimeFormat("fa-IR", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(unixSeconds * 1000));
}

function asNumber(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

async function getJson(path: string) {
  const response = await fetch(`${BASE}${path}`, {
    headers: {
      Accept: "application/json",
      "User-Agent": "NamadAI/1.0",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });

  const raw = await response.text();
  if (!response.ok) {
    throw new Error(`نوبیتکس پاسخ ${response.status} داد`);
  }

  try {
    return JSON.parse(raw) as unknown;
  } catch {
    throw new Error("پاسخ نوبیتکس قابل خواندن نبود. درخواست بازار باید از IP ایران باشد");
  }
}

function formatStat(market: Market, row: StatRow) {
  const latest = asNumber(row.latest);
  const lines = [
    `بازار ${market.title}، کلید ${market.pair}، نماد کندل ${market.symbol}.`,
    `منبع: ${BASE}/market/stats?srcCurrency=${market.src}&dstCurrency=${market.dst}`,
    `زمان خواندن: ${tehran(Date.now() / 1000)} به وقت تهران.`,
    row.isClosed ? "بازار بسته است." : "بازار باز است.",
  ];

  if (latest !== null) lines.push(`آخرین قیمت: ${price(latest, market.dst)}.`);

  const bestBuy = asNumber(row.bestBuy);
  const bestSell = asNumber(row.bestSell);
  if (bestBuy !== null && bestSell !== null) {
    lines.push(`بهترین خرید: ${price(bestBuy, market.dst)}. بهترین فروش: ${price(bestSell, market.dst)}.`);
  }

  const dayOpen = asNumber(row.dayOpen);
  const dayLow = asNumber(row.dayLow);
  const dayHigh = asNumber(row.dayHigh);
  if (dayOpen !== null && dayLow !== null && dayHigh !== null) {
    lines.push(
      `باز شدن امروز: ${price(dayOpen, market.dst)}. کف امروز: ${price(dayLow, market.dst)}. سقف امروز: ${price(dayHigh, market.dst)}.`,
    );
  }

  const dayChange = asNumber(row.dayChange);
  if (dayChange !== null) lines.push(`تغییر نسبت به باز شدن روز: ${move(dayChange)}.`);

  const volumeSrc = asNumber(row.volumeSrc);
  const volumeDst = asNumber(row.volumeDst);
  if (volumeSrc !== null) lines.push(`حجم مبدا: ${amount(volumeSrc)} ${market.title}.`);
  if (volumeDst !== null) lines.push(`حجم مقصد: ${price(volumeDst, market.dst)}.`);

  return lines.join("\n");
}

export async function describeStats(market: Market) {
  const data = (await getJson(
    `/market/stats?srcCurrency=${market.src}&dstCurrency=${market.dst}`,
  )) as { status?: string; stats?: Record<string, StatRow> };

  const row = data.stats?.[market.pair];
  if (data.status !== "ok" || !row) {
    return `بازار ${market.pair} در آمار نوبیتکس پیدا نشد. قیمتی برایش نساز.`;
  }

  return formatStat(market, row);
}

export async function snapshotMarketDocs() {
  const docs: { id: string; title: string; text: string }[] = [];
  const errors: string[] = [];

  for (const dst of ["rls", "usdt"] as const) {
    let data: { status?: string; stats?: Record<string, StatRow> };
    try {
      data = (await getJson(`/market/stats?dstCurrency=${dst}`)) as {
        status?: string;
        stats?: Record<string, StatRow>;
      };
    } catch (error) {
      errors.push(error instanceof Error ? error.message : `آمار ${dst} خوانده نشد`);
      continue;
    }

    if (data.status !== "ok" || !data.stats) {
      errors.push(`آمار بازار ${dst} از نوبیتکس نیامد`);
      continue;
    }

    if (dst === "rls") {
      const keys = Object.keys(data.stats)
        .filter((key) => key.endsWith("-rls"))
        .sort();
      docs.push({
        id: "market:list-rls",
        title: "فهرست بازارهای ریالی نوبیتکس",
        text: `بازارهای ریالی که از /market/stats خوانده شد (${new Intl.NumberFormat("fa-IR").format(keys.length)} بازار): ${keys.join("، ")}. بازار تتری هر کدام از این مبداها با مقصد usdt است و در این فهرست نیامده.`,
      });
    }

    for (const coin of COINS) {
      if (dst === "usdt" && coin.id === "usdt") continue;
      const market = toMarket(coin.id, dst);
      const row = data.stats[market.pair];
      if (!row) continue;
      const quote = dst === "rls" ? "تومانی" : "تتری";
      docs.push({
        id: `market:${market.pair}`,
        title: `آمار زنده ${market.title} ${quote}`,
        text: formatStat(market, row),
      });
    }
  }

  if (!docs.length) {
    throw new Error(errors.join(" ") || "هیچ بازاری برای ایندکس برنگشت");
  }
  return docs;
}

function sma(values: number[], period: number) {
  if (values.length < period) return null;
  const slice = values.slice(-period);
  return slice.reduce((sum, value) => sum + value, 0) / period;
}

function rsi(values: number[], period = 14) {
  if (values.length <= period) return null;

  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i += 1) {
    const delta = values[i] - values[i - 1];
    if (delta >= 0) gain += delta;
    else loss -= delta;
  }

  let avgGain = gain / period;
  let avgLoss = loss / period;

  for (let i = period + 1; i < values.length; i += 1) {
    const delta = values[i] - values[i - 1];
    avgGain = (avgGain * (period - 1) + Math.max(delta, 0)) / period;
    avgLoss = (avgLoss * (period - 1) + Math.max(-delta, 0)) / period;
  }

  if (avgLoss === 0) return 100;
  const relative = avgGain / avgLoss;
  return 100 - 100 / (1 + relative);
}

export async function describeCandles(market: Market, frame: Frame) {
  const to = Math.floor(Date.now() / 1000);
  const from = to - frame.seconds * 100;
  const path = `/market/udf/history?symbol=${market.symbol}&resolution=${frame.resolution}&from=${from}&to=${to}`;
  const data = (await getJson(path)) as CandleResponse;

  if (data.s === "no_data") {
    return `برای ${market.symbol} در تایم‌فریم ${frame.label} کندلی از نوبیتکس برنگشت.`;
  }
  if (data.s !== "ok" || !data.c?.length || !data.t?.length) {
    return `خواندن کندل ${market.symbol} ناموفق بود${data.errmsg ? `: ${data.errmsg}` : ""}. وضعیتی نساز.`;
  }

  const scale = market.dst === "rls" ? 10 : 1;
  const open = data.o ?? [];
  const high = data.h ?? [];
  const low = data.l ?? [];
  const close = data.c.map((value) => value * scale);
  const last = close.length - 1;
  const lastClose = close[last];
  const lastOpen = (open[last] ?? data.c[last]) * scale;
  const prevClose = close[last - 1];
  const firstClose = close[0];
  const mean = sma(close, 20);
  const strength = rsi(close);
  const candleMove = prevClose ? ((lastClose - prevClose) / prevClose) * 100 : 0;
  const highs = (data.h ?? []).map((value) => value * scale);
  const lows = (data.l ?? []).map((value) => value * scale);
  const windowHigh = highs.length ? Math.max(...highs) : lastClose;
  const windowLow = lows.length ? Math.min(...lows) : lastClose;
  const windowMove = firstClose ? ((lastClose - firstClose) / firstClose) * 100 : 0;

  const notes = [
    lastClose >= lastOpen ? "کندل آخر صعودی است" : "کندل آخر نزولی است",
    mean === null
      ? "تعداد کندل برای میانگین ۲۰ کافی نبود"
      : lastClose >= mean
        ? "قیمت آخر بالای میانگین ۲۰ کندل است"
        : "قیمت آخر زیر میانگین ۲۰ کندل است",
    strength === null
      ? "تعداد کندل برای RSI کافی نبود"
      : strength >= 70
        ? "RSI در ناحیه بالا است"
        : strength <= 30
          ? "RSI در ناحیه پایین است"
          : "RSI در میانه است",
    Math.abs(windowMove) < 0.3
      ? "در این پنجره قیمت تقریباً بدون جهت مشخص مانده"
      : windowMove > 0
        ? "در این پنجره قیمت بالاتر آمده"
        : "در این پنجره قیمت پایین‌تر آمده",
  ];

  const lines = [
    `تحلیل تایم‌فریم ${frame.label} برای ${market.title}. این محاسبه توصیه خرید یا فروش نیست.`,
    `منبع: ${BASE}${path}`,
    `تعداد کندل: ${close.length}. از ${tehran(data.t[0])} تا ${tehran(data.t[last])}.`,
    `کندل آخر: باز شدن ${price(lastOpen, market.dst)}، بالا ${price((high[last] ?? 0) * scale, market.dst)}، پایین ${price((low[last] ?? 0) * scale, market.dst)}، بسته شدن ${price(lastClose, market.dst)}.`,
    `نسبت به کندل قبلی: ${move(candleMove)}. نسبت به اول این پنجره: ${move(windowMove)}.`,
    `کف پنجره: ${price(windowLow, market.dst)}. سقف پنجره: ${price(windowHigh, market.dst)}.`,
    mean === null ? "میانگین ۲۰ کندل ساخته نشد." : `میانگین ۲۰ کندل: ${price(mean, market.dst)}.`,
    strength === null
      ? "RSI ساخته نشد."
      : `RSI ۱۴: ${new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 1 }).format(strength)}.`,
    `جمع‌بندی محاسبه‌شده: ${notes.join(". ")}.`,
    "حمایت و مقاومت جداگانه حساب نشده است. این جمع‌بندی را تغییر نده.",
  ];

  return lines.join("\n");
}

export async function describeMarketList() {
  const data = (await getJson("/market/stats?dstCurrency=rls")) as {
    stats?: Record<string, unknown>;
  };
  const keys = Object.keys(data.stats ?? {})
    .filter((key) => key.endsWith("-rls"))
    .sort();

  if (!keys.length) return "لیست بازار ریالی از نوبیتکس خالی برگشت.";

  return `بازارهای ریالی که همین حالا از /market/stats خوانده شد (${new Intl.NumberFormat("fa-IR").format(keys.length)} بازار): ${keys.join("، ")}. بازار تتری هر کدام از این مبداها با مقصد usdt است و در این فهرست نیامده.`;
}

export const defaultFrame = HOUR;
