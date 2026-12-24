import { describe, expect, it } from 'vitest';
import { ALL_LISTS, FULL_READ_EVERY_MS, PlannerReads, keepSameRows } from '@/lib/planner-reads';

/** Reads that have the library loaded already, at time 0. */
function loaded() {
  const r = new PlannerReads();
  r.landed(r.begin(undefined, 0));
  return r;
}

describe('which lists an edit reads again', () => {
  it('only the list edited, with what the database changes along with it', () => {
    const r = loaded();
    expect(r.begin(['exercises'], 1).lists).toEqual(['exercises']);
    expect(r.begin(['items'], 1).lists).toEqual(['items', 'overrides']);
    expect(r.begin(['campaigns', 'days'], 1).lists).toEqual(['campaigns', 'days', 'overrides']);
  });
  it('everything when none are named', () => {
    expect(loaded().begin(undefined, 1).lists).toEqual(ALL_LISTS);
  });
  it('everything until the library has loaded once, so a part never stands in for the whole', () => {
    const r = new PlannerReads();
    r.begin(undefined, 0);
    const early = r.begin(['profile'], 1);
    expect(early.lists).toEqual(ALL_LISTS);
    r.failed(early);
    expect(r.begin(['profile'], 2).lists).toEqual(ALL_LISTS);
  });
  it('everything once more after a minute, so changes made on the phone still arrive', () => {
    const r = loaded();
    expect(r.fullReadDue(FULL_READ_EVERY_MS - 1)).toBe(false);
    expect(r.fullReadDue(FULL_READ_EVERY_MS)).toBe(true);
    r.begin(['terms'], FULL_READ_EVERY_MS); // reading a part does not count
    expect(r.fullReadDue(FULL_READ_EVERY_MS)).toBe(true);
    r.begin(undefined, FULL_READ_EVERY_MS);
    expect(r.fullReadDue(FULL_READ_EVERY_MS + 1)).toBe(false);
  });
});

describe('reads that finish out of order', () => {
  it('an older full read never puts back a list a newer read has shown', () => {
    const r = loaded();
    const full = r.begin(undefined, 1);
    const edit = r.begin(['exercises'], 2);
    expect(r.landed(edit)).toEqual(['exercises']);
    expect(r.landed(full)).toEqual(ALL_LISTS.filter((l) => l !== 'exercises'));
  });
  it('two edits of one list: the first answer arriving last is dropped', () => {
    const r = loaded();
    const one = r.begin(['items'], 1);
    const two = r.begin(['items'], 2);
    expect(r.landed(two)).toEqual(['items', 'overrides']);
    expect(r.landed(one)).toEqual([]);
  });
  it('a unit changed on the screen is not undone by a read already on its way', () => {
    const r = loaded();
    const full = r.begin(undefined, 1);
    r.setHere('profile');
    expect(r.landed(full)).not.toContain('profile');
    expect(r.landed(r.begin(undefined, 2))).toContain('profile');
  });
});

describe('a read that fails', () => {
  it('is made up for by the next read, and only then is the error over', () => {
    const r = loaded();
    r.failed(r.begin(['items'], 1));
    expect(r.settled).toBe(false);
    const next = r.begin(['terms'], 2);
    expect(next.lists).toEqual(['terms', 'items', 'overrides']);
    r.landed(next);
    expect(r.settled).toBe(true);
    expect(r.begin(['terms'], 3).lists).toEqual(['terms']);
  });
  it('owes nothing for a list a newer read has already shown', () => {
    const r = loaded();
    const old = r.begin(['exercises'], 1);
    r.landed(r.begin(['exercises'], 2));
    r.failed(old);
    expect(r.settled).toBe(true);
  });
});

describe('keeping the rows that did not change', () => {
  const a = { id: 'a', n: 1, note: null as string | null };
  const b = { id: 'b', n: 2, note: 'x' as string | null };
  it('hands back the same list when nothing changed', () => {
    const before = [a, b];
    expect(keepSameRows(before, [{ ...a }, { ...b }])).toBe(before);
  });
  it('replaces only the row that changed', () => {
    const next = keepSameRows([a, b], [{ ...a }, { ...b, n: 3 }]);
    expect(next[0]).toBe(a);
    expect(next[1]).toEqual({ id: 'b', n: 3, note: 'x' });
  });
  it('follows a new order, an added row and a removed one', () => {
    expect(keepSameRows([a, b], [{ ...b }, { ...a }])).toEqual([b, a]);
    const c = { id: 'c', n: 3, note: null };
    expect(keepSameRows([a, b], [{ ...a }, { ...b }, c])).toEqual([a, b, c]);
    expect(keepSameRows([a, b], [{ ...a }])).toEqual([a]);
  });
});
