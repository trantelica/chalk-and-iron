-- Chalk and Iron: the Plate stack background (11 December 2026).
-- Follows docs/SPEC.md Section 6 (Look) and tokens/backgrounds.json.
--
-- Plain-language summary for Nate:
--   * Settings gains a fourth background for the Chalk and Iron skin, Plate
--     stack. The account's saved background may now also be 'plates'.
--   * Nothing else changes, and no one's saved choice is touched.
--   * Safe to run more than once.

alter table public.profiles drop constraint if exists profiles_background_check;
alter table public.profiles add constraint profiles_background_check
  check (background in ('flat', 'steel', 'plates', 'board'));
