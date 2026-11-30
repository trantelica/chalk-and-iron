import { createHash } from 'node:crypto';
import type { Caller } from './auth';

// The one-minute repeat guard (design Section 3, end of "Propose tools"): a
// propose call repeated word for word within a minute returns the first
// proposal, so a coach app that retries does not fill the inbox with copies.
// Each proposal stores a fingerprint of the call that made it
// (proposals.request_hash). The propose tools (tools-propose.ts) call
// addProposal, which hands the card, its targets and the fingerprint to one
// guarded database step (add_coach_proposal, migration
// 20261130000100_card_and_targets_in_one_step.sql): the card and its targets
// are saved together or not at all, and the repeat check happens in the same step.

/** The same value with object keys in a fixed order, so key order never makes two calls differ. */
function canonical(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(canonical);
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canonical((v as Record<string, unknown>)[k])]));
  }
  return v;
}

/** A fingerprint of one call: the tool and its inputs, word for word. */
export function requestHash(tool: string, args: unknown): string {
  return createHash('sha256').update(tool + '\n' + JSON.stringify(canonical(args ?? {}))).digest('hex');
}

export interface ProposalDraft {
  source: string;
  kind: 'exercise' | 'workout' | 'campaign' | 'today_change' | 'profile_update';
  applies_to: 'today' | 'library' | 'campaign' | 'profile';
  summary_lines: string[];
  payload: unknown;
  expires_at?: string | null;
  targets?: Array<{ record_kind: string; record_id: string; version_seen: number | null }>;
}

export interface AddedProposal {
  proposal_id: string;
  status: string;
  applies_to: string;
  expires_at: string | null;
  /** True when this was a repeat of a call made in the last minute, and nothing new was added. */
  repeat: boolean;
}

/**
 * Adds one pending proposal with its targets, in one step, unless the same call
 * made one in the last minute, in which case that one comes back. The database
 * allows a coach's pass to add a card only this way (the coach lock).
 */
export async function addProposal(caller: Caller, tool: string, args: unknown, draft: ProposalDraft): Promise<AddedProposal> {
  const { data, error } = await caller.db.rpc('add_coach_proposal', {
    p_card: {
      source: draft.source,
      kind: draft.kind,
      applies_to: draft.applies_to,
      summary_lines: draft.summary_lines,
      payload: draft.payload,
      expires_at: draft.expires_at ?? null,
      request_hash: requestHash(tool, args),
      targets: draft.targets ?? [],
    },
  });
  if (error || !data) throw new Error('proposal add: ' + (error?.message ?? 'nothing returned'));
  const r = data as { proposal_id: string; status: string; applies_to: string; expires_at: string | null; repeat: boolean };
  return { proposal_id: r.proposal_id, status: r.status, applies_to: r.applies_to, expires_at: r.expires_at, repeat: r.repeat };
}
