import { FeedbackForm } from '../feedback/FeedbackForm.js';

export function Feedback() {
  return (
    <main className="page page--narrow">
      <h1>Send feedback</h1>
      <p className="muted">Ideas, problems or anything else about Collectible Catalog. It goes straight to the developer.</p>
      <div className="card">
        <FeedbackForm kind="feedback" />
      </div>
    </main>
  );
}
