import { DeleteAccountPage } from '@chrisbridewell/auth';
import { Link } from 'react-router';
import { AccountDataSummary } from '../account/AccountDataSummary.js';
import { APP_NAME, deleteAccount } from '../account/deleteAccount.js';

export function DeleteAccount() {
  return (
    <DeleteAccountPage
      appName={APP_NAME}
      onDelete={deleteAccount}
      appDataSummary={<AccountDataSummary />}
      footer={<Link to="/">Back to Collectible Catalog</Link>}
    />
  );
}
