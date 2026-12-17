import { useState } from "react";

/** Page numbers and the visible range are one-based. Keep the source list intact. */
export function paginate<T>(list: readonly T[], requestedPage: number, pageSize: number) {
  if (!Number.isInteger(pageSize) || pageSize < 1) throw new RangeError("Expected a positive integer page size");
  const pages = Math.ceil(list.length / pageSize);
  const page = Math.max(1, Math.min(requestedPage, pages));
  const offset = (page - 1) * pageSize;
  const items = list.slice(offset, offset + pageSize);
  return { items, page, pages, start: list.length ? offset + 1 : 0, end: offset + items.length };
}

export function usePagination<T>(list: readonly T[], pageSize: number) {
  const [requested, setPage] = useState(1);
  const result = paginate(list, requested, pageSize);
  // If the last item on a page was removed, stay on the preceding page as the list grows.
  if (requested !== result.page) setPage(result.page);
  return { ...result, setPage };
}
