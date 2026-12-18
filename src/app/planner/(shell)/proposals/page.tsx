'use client';
import { ProposalCards } from '@/components/proposal-cards';

// Input from Coach (spec Section 5, "Browser planner: new screens"): the same inbox as
// the phone's Coach screen, in the wide planner, with room for a full campaign.
export default function ProposalsPage() {
  return (
    <>
      <div className="muted">
        Your coach (in ChatGPT or Claude) sends its cards here to accept or decline. These are your coach&apos;s cards and days sent from the planner, newest first. Accept applies the whole card or none of it. Decline leaves everything as it was, and you can tell your coach why.
      </div>
      <ProposalCards mode="all" className="pbox cards proposals-wide" />
    </>
  );
}
