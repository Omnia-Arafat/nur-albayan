/**
 * The printed book's pages as scanned pictures (public/book-pages): page-N.webp at reading size and
 * page-N-thumb.webp for lists. Every page of the book from the first to the last has one.
 */
export const SCANNED_PAGES = { first: 1, last: 97 } as const;

export const pageScan = (page: number, thumb = false) =>
  Number.isInteger(page) && page >= SCANNED_PAGES.first && page <= SCANNED_PAGES.last
    ? `/book-pages/page-${page}${thumb ? "-thumb" : ""}.webp`
    : null;
