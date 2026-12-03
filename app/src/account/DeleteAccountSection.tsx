import { DeleteAccountPanel } from '@chrisbridewell/auth';
import { AccountDataSummary } from './AccountDataSummary.js';
import { APP_NAME, deleteAccount } from './deleteAccount.js';

export function DeleteAccountSection() {
  return (
    <section className="danger-zone" aria-labelledby="danger-zone-title">
      <h2 id="danger-zone-title">Danger zone</h2>
      <DeleteAccountPanel appName={APP_NAME} onDelete={deleteAccount} appDataSummary={<AccountDataSummary />} />
    </section>
  );
}
