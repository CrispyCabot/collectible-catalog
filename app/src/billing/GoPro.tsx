import { useNavigate } from 'react-router';
import { paddleCheckoutConfig } from './checkoutConfig.js';

export function GoPro() {
  const navigate = useNavigate();
  if (paddleCheckoutConfig() === null) return null;

  return (
    <div className="stack">
      <p>Pro gives you 100 collections, 1,000 photos, up to 10 photos per item, sharper photos and a theme for each collection.</p>
      <div className="actions">
        <button type="button" className="btn btn--primary" onClick={() => void navigate('/checkout?plan=monthly')}>
          Go Pro for $4 a month
        </button>
        <button type="button" className="btn" onClick={() => void navigate('/checkout?plan=yearly')}>
          Or $36 a year
        </button>
      </div>
      <p className="muted">Prices in US dollars. Sales tax or VAT is added at checkout where it applies.</p>
    </div>
  );
}
