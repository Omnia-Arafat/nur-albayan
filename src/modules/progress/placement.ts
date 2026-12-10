/** One graded card of the placement test. */
export type PlacementRead = { page: number; right: boolean };

/**
 * Where a learner should start, from the placement test (cards in book order). Reading goes wrong for good
 * where a miss is followed by another within the next two cards; one slip alone is not counted. The learner
 * starts at the first page after the last card they read right before that point, so no page they have not
 * shown is skipped. With no such point, the start is the last card's page.
 */
export function placementStart(reads: PlacementRead[], pages: number[]): number {
  const book = [...pages].sort((a, b) => a - b);
  if (!reads.length) return book[0] ?? 1;
  const stuck = reads.findIndex((r, i) => !r.right && reads.slice(i + 1, i + 3).some((x) => !x.right));
  // A miss on the last card, with nothing after it to confirm it, still counts.
  const at = stuck >= 0 ? stuck : !reads[reads.length - 1].right ? reads.length - 1 : -1;
  if (at < 0) return reads[reads.length - 1].page;
  if (at === 0) return book[0] ?? reads[0].page;
  const before = reads[at - 1].page;
  return Math.min(book.find((p) => p > before) ?? reads[at].page, reads[at].page);
}

/** Picks `n` items spread evenly over `pages` (in book order), one per page; `pick` chooses within a page. */
export function spread<T>(pages: { page: number; items: T[] }[], n: number, pick: (items: T[]) => T): T[] {
  const usable = pages.filter((p) => p.items.length);
  if (usable.length <= n) return usable.map((p) => pick(p.items));
  return Array.from({ length: n }, (_, k) => pick(usable[Math.round((k * (usable.length - 1)) / (n - 1))].items));
}
