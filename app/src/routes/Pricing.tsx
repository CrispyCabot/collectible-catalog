import { Link } from 'react-router';
import { paddleCheckoutConfig } from '../billing/checkoutConfig.js';
import { REFUNDS_URL } from '../components/legalLinks.js';

const ROWS: [feature: string, free: string, pro: string][] = [
  ['Price', '$0', '$4 a month, or $36 a year (3 months free)'],
  ['Collections', '1', '100'],
  ['Uploaded photos', '10', '1,000'],
  ['Photos per item', '1', '10'],
  ['Photo sharpness', '1,600 px', '2,400 px'],
  ['Largest photo you can upload', '10 MB', '25 MB'],
  ['Uploads per hour', '30', '150'],
  ['A theme of its own for each collection', 'No', 'Yes'],
  ['Items per collection', '5,000', '5,000'],
  ['Lookups (fill items from a catalog)', 'Yes', 'Yes'],
  ['Values, value history and trade list', 'Yes', 'Yes'],
  ['Wish list ranking', 'Yes', 'Yes'],
  ['Account theme', 'Yes', 'Yes'],
  ['Share by link, or list publicly', 'Yes', 'Yes'],
  ['CSV import and export', 'Yes', 'Yes'],
  ['Use it from an AI assistant', 'Yes', 'Yes'],
];

export function Pricing() {
  const checkout = paddleCheckoutConfig() !== null;

  return (
    <main className="page page--narrow">
      <h1>Catalog your collection for free</h1>
      <p>
        Collectible Catalog's free plan covers one collection with everything in it. Pro is for collectors with
        more collections and more photos.
      </p>

      <div className="tablewrap">
        <table className="plans">
          <thead>
            <tr>
              <th scope="col">
                <span className="visually-hidden">Feature</span>
              </th>
              <th scope="col">Free</th>
              <th scope="col">Pro{!checkout && <span className="tag">Coming soon</span>}</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([feature, free, pro]) => (
              <tr key={feature}>
                <th scope="row">{feature}</th>
                <td>{free}</td>
                <td>{pro}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {checkout ? (
        <div className="actions">
          <Link className="btn btn--primary" to="/checkout?plan=monthly">
            Go Pro for $4 a month
          </Link>
          <Link className="btn" to="/checkout?plan=yearly">
            Or $36 a year
          </Link>
        </div>
      ) : (
        <p className="notice">Pro is coming soon.</p>
      )}

      <p className="muted">Prices are in US dollars. Sales tax or VAT is added at checkout where it applies.</p>

      <h2>Questions</h2>
      <ul className="stack">
        <li>
          <strong>Can I cancel?</strong> Any time, from your account page. You keep Pro until the end of the period
          you paid for.
        </li>
        <li>
          <strong>What happens to my collections if I stop paying?</strong> Nothing is deleted. Everything you have
          stays and keeps working; you can't add collections or photos past the free limits until you are under them.
        </li>
        <li>
          <strong>Refunds?</strong> Full refund within 30 days of any payment, no questions asked. See the{' '}
          <a href={REFUNDS_URL}>Refund Policy</a>.
        </li>
        <li>
          <strong>Who handles payment?</strong> Our order process is conducted by our online reseller Paddle.com,
          which is the Merchant of Record for all our orders.
        </li>
        <li>
          <strong>Do lookups cost anything?</strong> No. Lookups are free on every plan, always.
        </li>
      </ul>
    </main>
  );
}
