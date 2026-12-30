// Ask for a demo: what the person reads, and the admin's cards.
import { describe, expect, it } from 'vitest';
import { askLine, askedText, askProblem, demoCards, makeList, stillFor, type AskedDemo } from '@/rules/demo-requests';
import { demoRequestPush } from '@/rules/notifications';

const at = '2026-12-29T18:00:00Z';
const row = (o: Partial<AskedDemo>): AskedDemo => ({
  id: 'r1', name: 'Landmine Press', muscle: 'Shoulders', equipment: 'barbell', added_by: 'proposal', status: 'waiting', created_at: at, asked_by: 'Sam Lee', email: 'sam@example.com', ...o,
});

it('says what became of a request', () => {
  const r = { name: 'Landmine Press', reason: null, created_at: at };
  expect(askedText({ ...r, status: 'waiting' })).toBe('You asked for this demo on Dec 29.');
  expect(askedText({ ...r, status: 'making' })).toBe('This demo is being made.');
  expect(askedText({ ...r, status: 'declined' })).toBe('No demo is planned for this one.');
  expect(askedText({ ...r, status: 'declined', reason: 'Too rare.' })).toBe('No demo is planned for this one. Too rare.');
});

it('a renamed exercise may ask again', () => {
  const r = { name: 'Landmine Press', reason: null, created_at: at, status: 'waiting' as const };
  expect(stillFor(r, ' landmine  PRESS ')).toBe(r);
  expect(stillFor(r, 'Zercher Squat')).toBeNull();
  expect(stillFor(null, 'Zercher Squat')).toBeNull();
});

it('says there is no connection only when there is none', () => {
  const failed = (status: number, code = '', message = 'x') => ({ status, error: { code, message } });
  expect(askProblem(failed(0), true)).toBe('Asking for a demo needs a connection.');
  // What the live database answered on 29 Dec, before it had the table.
  for (const r of [failed(0), failed(404, 'PGRST205', "Could not find the table 'public.demo_requests' in the schema cache"), failed(404, 'PGRST202'), failed(401, 'PGRST303'), failed(500)]) {
    expect(askProblem(r, false)).not.toMatch(/needs a connection|schema|PGRST/);
  }
  expect(askProblem(failed(404, 'P0002', 'This exercise is not in your account yet.'), false)).toBe('This exercise is not in your account yet.');
});

describe('the cards', () => {
  it('one for each lift and equipment, with everyone who asked', () => {
    const cards = demoCards([row({}), row({ id: 'r2', name: 'landmine press', asked_by: 'Kim', email: 'kim@example.com' }), row({ id: 'r3', equipment: 'Machine' })]);
    expect(cards.map((c) => [c.name, c.what, c.asks.length])).toEqual([['Landmine Press', 'Barbell · Shoulders', 2], ['Landmine Press', 'Machine · Shoulders', 1]]);
    expect(askLine(cards[0].asks[0])).toBe('Sam Lee, sam@example.com, Dec 29, added by their coach');
  });
  it('a new request for a lift being made waits for a decision again', () => {
    expect(demoCards([row({ status: 'making' })])[0].waiting).toBe(false);
    expect(demoCards([row({}), row({ id: 'r2', status: 'making' })])[0].waiting).toBe(true);
  });
  it('a lift whose demo has opened needs nothing more', () => {
    expect(demoCards([row({ name: 'Barbell Back Squat', equipment: 'barbell' })])).toEqual([]);
  });
  it('the list to paste names lifts, never people', () => {
    const text = makeList(demoCards([row({}), row({ id: 'r2', name: 'Turkish Get-Up', equipment: '', muscle: '' })]));
    expect(text).toBe('Landmine Press (Barbell · Shoulders)\nTurkish Get-Up');
  });
});

it('the notification says the lift and who asked, and opens Admin', () => {
  expect(demoRequestPush(row({}), 'Sam Lee')).toEqual({ title: 'Demo request: Landmine Press', body: 'Barbell · Shoulders. Asked by Sam Lee.', url: '/planner/admin', tag: 'demo-r1' });
  expect(demoRequestPush(row({ equipment: '', muscle: '' }), 'Sam Lee').body).toBe('Asked by Sam Lee.');
});
