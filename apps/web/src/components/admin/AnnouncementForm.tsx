'use client';

import { useState } from 'react';
import { Field, SubmitButton, inputCls, useSubmit } from './forms';
import { sendAnnouncementAction } from '@/app/admin/actions';

type Audience = 'ALL' | 'STAFF' | 'COMMUNITY';

export default function AnnouncementForm({ communities = [] }: { communities?: { id: string; name: string }[] }) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [link, setLink] = useState('');
  const [audience, setAudience] = useState<Audience>('ALL');
  const [communityId, setCommunityId] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [sendAt, setSendAt] = useState('');
  const { pending, submit } = useSubmit();

  const who =
    audience === 'ALL' ? 'every user' : audience === 'STAFF' ? 'all staff' : `members of ${communities.find((c) => c.id === communityId)?.name ?? 'the community'}`;

  function send() {
    setConfirming(false);
    submit(() => sendAnnouncementAction({ title, body, link: link || undefined, audience, communityId: audience === 'COMMUNITY' ? communityId : undefined, sendAt: sendAt ? new Date(sendAt).toISOString() : undefined }), () => {
      setSendAt('');
      setTitle('');
      setBody('');
      setLink('');
    });
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (audience === 'COMMUNITY' && !communityId) return;
        setConfirming(true);
      }}
    >
      <Field label="Title">
        <input required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} placeholder="New feature: Malayalam voice search" />
      </Field>
      <Field label="Message">
        <textarea required maxLength={1000} rows={4} value={body} onChange={(e) => setBody(e.target.value)} className={inputCls} />
      </Field>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Link (optional)" hint="A path on this site, e.g. /c/kerala-tech">
          <input pattern="/\S*" maxLength={200} value={link} onChange={(e) => setLink(e.target.value)} className={inputCls} placeholder="/" />
        </Field>
        <Field label="Audience">
          <select value={audience} onChange={(e) => { setAudience(e.target.value as Audience); setConfirming(false); }} className={inputCls}>
            <option value="ALL">All users</option>
            <option value="STAFF">Staff only (admins & moderators)</option>
            <option value="COMMUNITY">Members of one community</option>
          </select>
        </Field>
      </div>
      {audience === 'COMMUNITY' && (
        <Field label="Community">
          <select required value={communityId} onChange={(e) => setCommunityId(e.target.value)} className={inputCls}>
            <option value="">Choose a community…</option>
            {communities.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </Field>
      )}
      <Field label="Send later (optional)" hint="Leave empty to send now. Uses your device's time; up to 30 days ahead.">
        <input type="datetime-local" value={sendAt} onChange={(e) => setSendAt(e.target.value)} className={inputCls} />
      </Field>
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-4">
        <p className="mb-2 text-[11px] uppercase tracking-wide text-[var(--text-muted)]">Preview of the member's notification</p>
        <p className="text-sm font-medium">{title || 'Your title appears here'}</p>
        <p className="mt-1 whitespace-pre-line text-sm text-[var(--text-secondary)]">{body || 'Your message appears here.'}</p>
      </div>
      <p className="text-xs text-[var(--text-muted)]">{body.length}/1000 characters · delivered as an in-app notification</p>
      {confirming ? (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-sm">
          <span>{sendAt ? `Schedule this for ${who} at ${new Date(sendAt).toLocaleString('en-GB')}?` : `Send this to ${who}? It can't be recalled.`}</span>
          <button type="button" onClick={send} disabled={pending} className="rounded-md bg-[var(--primary)] px-3 py-1 font-medium text-white hover:brightness-110 disabled:opacity-50">
            {pending ? 'Working…' : sendAt ? 'Yes, schedule' : 'Yes, send'}
          </button>
          <button type="button" onClick={() => setConfirming(false)} className="rounded-md border border-[var(--border)] px-3 py-1 hover:bg-[var(--surface)]">Cancel</button>
        </div>
      ) : (
        <SubmitButton pending={pending} label={sendAt ? 'Schedule announcement' : 'Send announcement'} />
      )}
    </form>
  );
}
