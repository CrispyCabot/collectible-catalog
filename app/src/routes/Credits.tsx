import { LOOKUP_DEFINITIONS, LOOKUP_IDS } from '@cc/shared';
import { LookupCredit } from '../components/LookupCredit.js';

export function Credits() {
  return (
    <main className="page page--narrow">
      <h1>Credits</h1>
      <div className="stack">
        {LOOKUP_IDS.map((id) => (
          <section key={id} className="card">
            <h2>{LOOKUP_DEFINITIONS[id].name}</h2>
            <LookupCredit lookupId={id} full />
          </section>
        ))}
      </div>
    </main>
  );
}
