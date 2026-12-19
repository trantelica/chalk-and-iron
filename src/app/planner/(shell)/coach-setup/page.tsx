'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CopyButton } from '@/components/copy-button';
import { IntakeForm, useIntake } from '@/components/coach-intake-form';
import { CoachLinkBox, ConnectedApps, ConnectionTest, useCoachLink } from '@/components/coach-connection';
import { COACH_INSTRUCTIONS } from '@/lib/coach-instructions';
import { CHECK_SETUP_REPLY } from '@/lib/coach-guide';
import { CoachGuide } from '@/components/coach-guide';
import { Collapsible } from '@/components/collapsible';
import { NoCoachBox } from '@/components/no-coach';

// Coach setup (spec Section 5, "Browser planner: new screens"), in order: the
// coach intake, connecting ChatGPT or Claude, the coach instructions to copy,
// checking the setup, the coach link, the connection test, "let's get started"
// and the guide to what you can ask your coach. The connected coach apps, with
// Disconnect, are at the bottom.

type Shot = { file: string | null; caption: string };
type Step = { text: string; shot?: Shot };

// Where a real screenshot goes: put the image in public/coach-setup/ and set
// `file` to its name (for example 'chatgpt-add-app.webp'). Until then the page
// shows a plainly marked placeholder. No app screen is drawn or invented here.
const CHATGPT: Step[] = [
  { text: 'Open ChatGPT on the web (chatgpt.com) and sign in. Click your name at the bottom left, then Settings.' },
  { text: 'Click Plugins, then Browse directory (top right). On that page click Add (top right), then Add custom MCP server.', shot: { file: 'chatgpt-1-add-app.webp', caption: 'ChatGPT: Plugins, Browse directory, then Add and Add custom MCP server' } },
  { text: 'Fill in the form. Name: Chalk and Iron. Description: leave what ChatGPT fills in. Connection: choose Server URL and paste the connector link from above. Authentication: choose OAuth, and leave Advanced OAuth settings alone. Below it ChatGPT says Custom MCP servers introduce risk: tick I understand and want to continue, then click Create.', shot: { file: 'chatgpt-2-new-app-form.webp', caption: 'ChatGPT: the new custom MCP server form with the connector link pasted' } },
  { text: 'ChatGPT opens a Chalk and Iron page. Sign in with your passkey if it asks (if a code appears, scan it with your iPhone), then press Allow.', shot: { file: 'approval-page.webp', caption: 'The Chalk and Iron approval page (Allow and Deny)' } },
  { text: 'Make a project for your coach. A project is a folder in ChatGPT that keeps the coach\'s chats and instructions together. In the left menu, under Projects, click New project. Name it Chalk and Iron coach and click Create project.' },
  { text: 'Open the project (left menu, under Projects). Click the arrow beside the project\'s name, then Project settings, and paste the instructions from step 3 into Instructions.', shot: { file: 'chatgpt-3-project.webp', caption: 'ChatGPT: Project settings, Instructions' } },
  { text: 'In a chat inside the project, add Chalk and Iron from the tools or + menu so the coach can use it.' },
];
const CLAUDE: Step[] = [
  { text: 'Open Claude on the web (claude.ai) and sign in. Click Plugins in the left menu (or your name, then Settings, then Plugins).' },
  { text: 'Click Add (top right), then Add custom connector. Paste the connector link from above into Server URL and click Continue.', shot: { file: 'claude-1-add-connector.webp', caption: 'Claude: Plugins, Add, Add custom connector with the connector link pasted' } },
  { text: 'Click Connect beside Chalk and Iron. Claude opens a Chalk and Iron page. Sign in with your passkey if it asks, then press Allow.', shot: { file: 'approval-page.webp', caption: 'The Chalk and Iron approval page (Allow and Deny)' } },
  { text: 'Make a project for your coach. A project is a space in Claude that keeps the coach\'s chats and instructions together. Click Projects in the left menu, then New project (top right). Name it Chalk and Iron coach and click Create project.' },
  { text: 'Open the project (Projects, in the left menu). On the right, beside Instructions, click Edit. A box called Set project instructions opens: paste the instructions from step 3 and click Save instructions.', shot: { file: 'claude-2-project.webp', caption: 'Claude: a project, Instructions, Edit' } },
  { text: 'In a chat inside the project, make sure Chalk and Iron is switched on in the tools menu.' },
];

function Screenshot({ shot }: { shot: Shot }) {
  if (shot.file) {
    return <figure className="shot"><img src={`/coach-setup/${shot.file}`} alt={shot.caption} /><figcaption className="muted">{shot.caption}</figcaption></figure>;
  }
  return (
    <figure className="shot" aria-label="Screenshot placeholder">
      <strong>Screenshot to come</strong>
      <figcaption className="muted">{shot.caption}</figcaption>
    </figure>
  );
}

function Head({ n, title }: { n: number; title: string }) {
  return <div className="step-head"><span className="step-no" aria-hidden="true">{n}</span><h2>{title}</h2></div>;
}

export default function CoachSetup() {
  const intake = useIntake();
  const coachLink = useCoachLink();
  const [origin, setOrigin] = useState('');
  useEffect(() => setOrigin(window.location.origin), []);
  const connector = `${origin}/mcp`;

  return (
    <>
      <div className="muted">
        Set up your coach in order. Your coach is your own ChatGPT or Claude project: you talk to it there, not inside Chalk and Iron. Chalk and Iron receives the coach&apos;s cards for you to accept or decline. It reads your training in Chalk and Iron and can only propose changes: nothing changes until you accept it in the app. Nothing on this page calls an AI service.
      </div>

      <div className="notice phone-only" role="note" aria-label="Open on a computer">Open this page on a computer. ChatGPT and Claude add connectors only on their websites.</div>
      <div><strong>You connect your coach in step 2.</strong></div>

      <NoCoachBox />

      <section className="pbox setup-step" aria-label="Before you start">
        <h2>Before you start</h2>
        <ul className="how-list">
          <li><strong>Which plan you need.</strong> Claude: every plan, including Free, can add a custom connector (on Team and Enterprise, an owner adds it for everyone). ChatGPT: Pro works (read and propose, tested by the app&apos;s builder). Business, Enterprise and Edu plans can add connectors, per ChatGPT&apos;s help pages. Plus is not stated, so try it: if ChatGPT will not let you add a connector, use Claude. Free ChatGPT cannot.</li>
          <li><strong>ChatGPT&apos;s warning.</strong> When you add a connector of your own, ChatGPT shows a risk warning (with a box to tick) saying that an unknown connector could be unsafe. That is ChatGPT&apos;s standard message for every connector you add yourself. This one is your own Chalk and Iron, so it is safe to continue. It can only read your training and send cards that wait for your OK. If ChatGPT also asks you to approve a card from your coach, choose to allow it.</li>
        </ul>
      </section>

      <section className="pbox setup-step" aria-label="Step 1, the coach intake">
        <Head n={1} title="Tell your coach about you" />
        <IntakeForm intake={intake} />
        <div className="muted">You can change any answer later on <Link href="/planner/profile">Profile and gyms</Link>, where you also set your gym&apos;s equipment.</div>
      </section>

      <section className="pbox setup-step" aria-label="Step 2, connect your coach app">
        <Head n={2} title="Connect ChatGPT or Claude" />
        <div className="muted"><strong>Start a new project just for this.</strong> A project is a folder in ChatGPT or Claude that keeps your coach&apos;s chats and instructions together; the steps below show how to make one. Use it only for your Chalk and Iron coach. Do not add the instructions to a project you already use for other things: other instructions and files in a shared project compete with the coach's.</div>
        <div className="stack">
          <div className="muted">Your connector link. You paste this into your coach app. There is no key or password to copy.</div>
          <div className="row">
            <input type="text" readOnly aria-label="Connector link" value={connector} onFocus={(e) => e.currentTarget.select()} style={{ minWidth: 280, flex: 1 }} />
            <CopyButton text={connector} label="Copy the link" />
          </div>
        </div>
        <div><strong>Open the one you use:</strong></div>
        {([['ChatGPT', CHATGPT], ['Claude', CLAUDE]] as [string, Step[]][]).map(([name, list]) => (
          <Collapsible key={name} className="coll-box" title={`${name}, step by step`} summary={`${list.length} steps, with pictures`}>
            <ol className="how-list" aria-label={`Steps for ${name}`}>
              {list.map((s, i) => (
                <li key={i}>
                  <div>{s.text}</div>
                  {s.shot && <Screenshot shot={s.shot} />}
                </li>
              ))}
            </ol>
          </Collapsible>
        ))}
        <div className="muted">The apps change their menus now and then. If a name differs a little, look for the closest one. Connecting needs a plan that allows your own connectors (see Before you start).</div>
      </section>

      <section className="pbox setup-step" aria-label="Step 3, the coach instructions">
        <Head n={3} title="Give your coach its instructions" />
        <div className="muted">Paste this into the instructions of your coach project, once the connector is attached. It tells the coach to read your data first and to only propose changes.</div>
        <CopyButton text={COACH_INSTRUCTIONS} label="Copy the instructions" className="btn primary small-primary" />
        <textarea className="copy-box" readOnly aria-label="Coach instructions" value={COACH_INSTRUCTIONS} onFocus={(e) => e.currentTarget.select()} />
        <div className="muted">In ChatGPT, start each chat inside your coach project, so these instructions apply. If it ever answers without using Chalk and Iron, name it: type <em>@Chalk and Iron</em> in your message. Your own ChatGPT or Claude personal settings (such as custom instructions and memory) also shape your coach&apos;s tone.</div>
      </section>

      <section className="pbox setup-step" aria-label="Step 4, check your setup">
        <Head n={4} title="Check your setup" />
        <div className="muted">In a chat inside your coach project, send this. Your coach should reply with exactly one line:</div>
        <div className="row"><strong>&ldquo;check setup&rdquo;</strong><CopyButton text="check setup" label="Copy" /></div>
        <div className="row"><code aria-label="Expected reply">{CHECK_SETUP_REPLY}</code></div>
        <div className="muted">If it replies with anything else, paste the instructions from step 3 into your coach project again, and send &ldquo;check setup&rdquo; once more. The most likely cause is stale instructions in the project: paste them again and start a new chat inside the project. ChatGPT may need you to say &ldquo;Use my project instructions&rdquo; once.</div>
      </section>

      <section className="pbox setup-step" aria-label="Step 5, the coach link">
        <Head n={5} title="Save your coach link" />
        <CoachLinkBox link={coachLink.link} reload={coachLink.reload} />
      </section>

      <section className="pbox setup-step" aria-label="Step 6, the connection test">
        <Head n={6} title="Test the connection" />
        <div className="muted">Start the test, then ask your coach a question about you in your coach chat. When it reads your data, this page tells you the connection works.</div>
        <ConnectionTest />
      </section>

      <section className="pbox setup-step" aria-label="Step 7, let's get started">
        <Head n={7} title="Let's get started" />
        <div className="muted">In your coach chat, say this. Your coach reads your answers, asks about anything you left open, and proposes a first campaign. Its cards arrive in <Link href="/planner/proposals">Input from Coach</Link> and on your phone&apos;s Coach screen for you to accept or decline.</div>
        <div className="row"><strong>&ldquo;Let&apos;s get started&rdquo;</strong><CopyButton text="Let's get started" label="Copy" /></div>
      </section>

      <CoachGuide link={coachLink.link ?? null} onSetupPage />

      <h2>Connected coach apps</h2>
      <div className="pbox"><ConnectedApps /></div>
    </>
  );
}
