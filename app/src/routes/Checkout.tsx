import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import { checkoutPlan, type CheckoutPlan } from '../billing/checkoutPlan.js';
import { paddleCheckoutConfig } from '../billing/checkoutConfig.js';
import { PaymentLinkCheckout } from '../billing/PaymentLinkCheckout.js';
import { ProCheckout } from '../billing/ProCheckout.js';
import { RequireAuth } from '../components/RequireAuth.js';

/** Buying Pro, and Paddle's payment links (`_ptxn`) when they point here. */
export function Checkout() {
  const config = useMemo(() => paddleCheckoutConfig(), []);
  const [params, setParams] = useSearchParams();
  const paymentLink = params.has('_ptxn');

  function changePlan(plan: CheckoutPlan) {
    setParams({ plan }, { replace: true });
  }

  return (
    <main className="page page--checkout">
      <h1>{paymentLink ? 'Checkout' : 'Go Pro'}</h1>
      {config === null ? (
        <>
          <p>Checkout is not available yet.</p>
          <p>
            <Link to="/pricing">See the plans</Link>
          </p>
        </>
      ) : paymentLink ? (
        <PaymentLinkCheckout config={config} />
      ) : (
        <RequireAuth>
          <ProCheckout config={config} plan={checkoutPlan(params.get('plan'))} onPlanChange={changePlan} />
        </RequireAuth>
      )}
    </main>
  );
}
