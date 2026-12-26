import { FEEDBACK_MESSAGE_MAX, FEEDBACK_SUBJECT_MAX, type FeedbackKind } from '@cc/shared';
import { useState } from 'react';
import { useSendFeedback } from '../api/queries.js';

const MESSAGE_LABELS: Record<FeedbackKind, string> = {
  feedback: 'Your feedback',
  themeSuggestion: 'Describe the theme: colors, fonts, the look you are after',
};

export function FeedbackForm({ kind, initialSubject }: { kind: FeedbackKind; initialSubject?: string }) {
  const send = useSendFeedback();
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState(initialSubject ?? '');
  const [message, setMessage] = useState('');

  if (send.isSuccess) return <p className="notice">Thanks! Your message was sent. Any reply will come to {email}.</p>;

  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        const trimmedSubject = subject.trim();
        send.mutate({ kind, email, message, ...(trimmedSubject === '' ? {} : { subject: trimmedSubject }) });
      }}
    >
      <label className="field">
        <span>Your email, so you can get a reply</span>
        <input type="email" required maxLength={254} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      {kind === 'feedback' && (
        <label className="field">
          <span>Subject (optional)</span>
          <input type="text" maxLength={FEEDBACK_SUBJECT_MAX} value={subject} onChange={(e) => setSubject(e.target.value)} />
        </label>
      )}
      <label className="field">
        <span>{MESSAGE_LABELS[kind]}</span>
        <textarea required rows={6} maxLength={FEEDBACK_MESSAGE_MAX} value={message} onChange={(e) => setMessage(e.target.value)} />
      </label>
      {send.isError && <p className="error">{send.error.message}</p>}
      <div className="actions">
        <span className="actions__spacer" />
        <button type="submit" className="btn btn--primary" disabled={send.isPending}>
          {send.isPending ? 'Sending…' : 'Send'}
        </button>
      </div>
    </form>
  );
}
