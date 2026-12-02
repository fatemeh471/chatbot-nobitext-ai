const STOP = new Set([
  "از",
  "به",
  "در",
  "که",
  "را",
  "این",
  "آن",
  "با",
  "برای",
  "یک",
  "و",
  "یا",
  "چه",
  "چگونه",
  "است",
  "هست",
  "می",
  "شود",
  "رو",
  "تو",
  "من",
  "اگر",
  "تا",
  "هر",
  "نه",
  "روی",
  "هم",
  "کن",
  "دارد",
  "باشد",
  "باشه",
  "the",
  "and",
  "for",
]);

export function fold(text: string) {
  return text
    .replace(/\u200c/g, " ")
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .toLowerCase();
}

export function tokens(text: string) {
  return fold(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((token) => token.length > 1 && !STOP.has(token));
}

export function topMatches<T>(
  query: string,
  items: T[],
  textOf: (item: T) => string,
  limit: number,
  titleOf?: (item: T) => string,
) {
  const queryTokens = [...new Set(tokens(query))];
  if (!queryTokens.length) return [];

  const ranked = items
    .map((item) => {
      const body = new Set(tokens(textOf(item)));
      const title = new Set(titleOf ? tokens(titleOf(item)) : []);
      let score = 0;
      for (const token of queryTokens) {
        if (title.has(token)) score += 3;
        else if (body.has(token)) score += 1;
      }
      return { item, score };
    })
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score);

  const best = ranked[0]?.score ?? 0;
  return ranked
    .filter((row) => row.score * 2 >= best)
    .slice(0, limit)
    .map((row) => row.item);
}
