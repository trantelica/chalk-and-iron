import Link from 'next/link';

/**
 * The ‹ Back button of a phone screen other than Home and the workout screen
 * (spec Section 5, "Back"). Every such screen shows one at the top and one at
 * the bottom, so a long screen never needs a scroll to leave. Back goes Home:
 * the planner has its own Settings page and its own Home and Menu.
 */
export function BackLink({ className = '' }: { className?: string }) {
  return <Link className={`btn link-btn back-link ${className}`.trim()} href="/app">‹ Back</Link>;
}
