import { brandIcon } from "./branding";
export function search<T>(
  items: T[],
  q: string,
  label: (x: T) => string,
  boost: (x: T) => number = () => 0,
): T[] {
  const query = q.trim().toLowerCase();
  return items
    .map((item) => {
      const s = label(item).toLowerCase();
      let score = 0;
      if (!query) score = 1;
      else if (s === query) score = 1000;
      else if (s.startsWith(query)) score = 600;
      else if (s.includes(query)) score = 300;
      else {
        let i = 0;
        for (const c of s) if (c === query[i]) i++;
        if (i === query.length) score = 100;
      }
      return { item, score: score ? score + Math.min(50, Math.max(0, boost(item))) : 0 };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.item);
}
export function parseUnread(title: string, url?: string): number {
  const m =
    title.match(/^\s*\((\d{1,5})\)\s/) ??
    (brandIcon(url) === "gmail" ? title.match(/^\s*Inbox\s*\(([\d,]+)\)/i) : null);
  return m ? Number(m[1]!.replaceAll(",", "")) : 0;
}
