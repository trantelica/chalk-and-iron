// Which links the Admin page shows at first (fix-order item 8).
import { describe, expect, it } from 'vitest';
import { RECENT_OTHER_LINKS, splitLinks } from '../src/app/planner/admin/links-list';

const link = (id: string, state: string, daysAgo: number) => ({ id, state, created_at: new Date(Date.UTC(2026, 11, 20) - daysAgo * 864e5).toISOString() });

describe('splitLinks', () => {
  it('keeps five as the number of recent other links', () => {
    expect(RECENT_OTHER_LINKS).toBe(5);
  });

  it('shows every waiting link and the five most recent others, newest first', () => {
    const links = [
      link('w-old', 'waiting', 60),
      ...Array.from({ length: 8 }, (_, i) => link(`o${i + 1}`, ['used', 'expired', 'cancelled'][i % 3], i + 1)),
      link('w-new', 'waiting', 0),
    ];
    const { shown, older } = splitLinks(links);
    expect(shown.map((l) => l.id)).toEqual(['w-new', 'o1', 'o2', 'o3', 'o4', 'o5', 'w-old']);
    expect(older.map((l) => l.id)).toEqual(['o6', 'o7', 'o8']);
  });

  it('waiting links never count toward the five or go behind the button', () => {
    const links = Array.from({ length: 9 }, (_, i) => link(`w${i}`, 'waiting', i));
    expect(splitLinks(links)).toMatchObject({ older: [] });
    expect(splitLinks(links).shown).toHaveLength(9);
  });

  it('has nothing older when there are five or fewer others', () => {
    const links = Array.from({ length: 5 }, (_, i) => link(`u${i}`, 'used', i));
    expect(splitLinks(links).older).toEqual([]);
    expect(splitLinks([]).shown).toEqual([]);
  });
});
