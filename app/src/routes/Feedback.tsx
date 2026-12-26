import { FEEDBACK_SUBJECT_PARAM } from '@cc/shared';
import { useSearchParams } from 'react-router';
import { FeedbackForm } from '../feedback/FeedbackForm.js';

export function Feedback() {
  const [params] = useSearchParams();
  const subject = params.get(FEEDBACK_SUBJECT_PARAM);

  return (
    <main className="page page--narrow">
      <h1>Send feedback</h1>
      <p className="muted">Ideas, problems or anything else about Collectible Catalog. It goes straight to the developer.</p>
      <div className="card">
        <FeedbackForm key={subject} kind="feedback" {...(subject === null ? {} : { initialSubject: subject })} />
      </div>
    </main>
  );
}
