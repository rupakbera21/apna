import type { YaadeinMemory } from "./yaadein-contracts";

// Input has already been filtered for the viewer. Upload time is not a story date.
export function albumGroups(
  memories: readonly YaadeinMemory[],
  oldestFirst: boolean,
) {
  const byYear = new Map<string, YaadeinMemory[]>();
  const sorted = [...memories].sort((a, b) => {
    if (!a.confirmedDate || !b.confirmedDate)
      return Number(!!b.confirmedDate) - Number(!!a.confirmedDate);
    return (
      (oldestFirst ? 1 : -1) * a.confirmedDate.localeCompare(b.confirmedDate)
    );
  });
  for (const m of sorted) {
    const year = m.confirmedDate?.slice(0, 4) ?? "";
    if (!byYear.has(year)) byYear.set(year, []);
    byYear.get(year)!.push(m);
  }
  return Array.from(byYear);
}
