import { describe, expect, it } from 'vitest';
import { PAGE_SIZE, readAllRows } from '@/lib/paged';

// A table of `n` rows, answering like the database: at most `size` rows per request.
function table(n: number, size = PAGE_SIZE) {
  const calls: [number, number][] = [];
  const page = async (from: number, to: number) => {
    calls.push([from, to]);
    const data: number[] = [];
    for (let i = from; i <= Math.min(to, from + size - 1, n - 1); i++) data.push(i);
    return { data, error: null };
  };
  return { page, calls };
}

describe('reading a table past the 1,000-row limit', () => {
  it('reads one page for a short table', async () => {
    const t = table(681);
    const r = await readAllRows(t.page);
    expect(r.data).toHaveLength(681);
    expect(t.calls).toEqual([[0, 999]]);
  });
  it('reads every row of a long table, in order, with none repeated', async () => {
    const t = table(2503);
    const r = await readAllRows(t.page);
    expect(r.error).toBeNull();
    expect(r.data).toEqual(Array.from({ length: 2503 }, (_, i) => i));
    expect(t.calls).toEqual([[0, 999], [1000, 1999], [2000, 2999]]);
  });
  it('asks once more when the last page is exactly full, then stops on the empty page', async () => {
    const t = table(2000);
    const r = await readAllRows(t.page);
    expect(r.data).toHaveLength(2000);
    expect(t.calls).toHaveLength(3);
  });
  it('gives an empty list for an empty table', async () => {
    expect((await readAllRows(table(0).page)).data).toEqual([]);
  });
  it('stops at an error and returns it', async () => {
    let n = 0;
    const r = await readAllRows<number>(async () => (++n === 2 ? { data: null, error: { message: 'boom' } } : { data: Array.from({ length: 1000 }, (_, i) => i), error: null }));
    expect(r.error?.message).toBe('boom');
    expect(n).toBe(2);
  });
  it('treats a null page as empty', async () => {
    expect((await readAllRows<number>(async () => ({ data: null, error: null }))).data).toEqual([]);
  });
  it('works with a smaller page size', async () => {
    const t = table(25, 10);
    expect((await readAllRows(t.page, 10)).data).toHaveLength(25);
  });
});
