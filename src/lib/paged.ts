// The database answers at most 1,000 rows to one request (supabase/config.toml,
// max_rows). A table with more rows would be cut off without a word, so a list
// that can grow is read a page at a time until a page comes back short.

/** Rows a request may return, as set in supabase/config.toml. */
export const PAGE_SIZE = 1000;

interface PageResult<T> { data: T[] | null; error: { message: string } | null }

/**
 * Reads every row of a query. `page(from, to)` runs the query for rows `from`
 * to `to` (both included, like Supabase's .range()). Stops at the first page
 * shorter than `size`, or at the first error, which it returns with the rows
 * read so far.
 */
export async function readAllRows<T>(
  page: (from: number, to: number) => PromiseLike<PageResult<T>>,
  size: number = PAGE_SIZE,
): Promise<PageResult<T>> {
  const rows: T[] = [];
  for (let from = 0; ; from += size) {
    const r = await page(from, from + size - 1);
    if (r.error) return { data: rows, error: r.error };
    const got = r.data ?? [];
    rows.push(...got);
    if (got.length < size) return { data: rows, error: null };
  }
}
