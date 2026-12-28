import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { queryKeys } from '../api/queries.js';
import { downloadDeviceBackup } from '../backup/BackupSection.js';
import { deviceBackup } from '../backup/deviceBackup.js';
import { describeRestore } from '../backup/describeRestore.js';
import { restoreBackup } from '../backup/restoreBackup.js';
import { accountTarget } from '../backup/restoreTargets.js';
import { clearLocalData, hasLocalData, localCollections } from './deviceCatalog.js';

/** After signing in, offers to move what was kept on this device into the account. */
export function MoveLocalDataCard({ accessToken }: { accessToken: string }) {
  const qc = useQueryClient();
  const [present, setPresent] = useState(hasLocalData);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  if (!present) return message.length === 0 ? null : <p className="notice">{message.join(' ')}</p>;

  const summary = localCollections();
  const items = summary.reduce((sum, c) => sum + c.itemCount, 0);

  async function move() {
    setBusy(true);
    setError(null);
    try {
      const result = await restoreBackup(await deviceBackup(), await accountTarget(accessToken));
      await qc.invalidateQueries({ queryKey: queryKeys.collections });
      await qc.invalidateQueries({ queryKey: queryKeys.account });
      if (result.skippedCollections.length > 0) {
        setError(
          'Your account has no room for another collection on its plan, so nothing was moved. Download a backup to keep it, or delete a collection in your account and try again.',
        );
        return;
      }
      await clearLocalData();
      setMessage(describeRestore(result));
      setPresent(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function discard() {
    if (!window.confirm('Delete the collection kept on this device? Download a backup first if you might want it.')) return;
    await clearLocalData();
    setPresent(false);
  }

  return (
    <div className="card local-notice stack">
      <p>
        <strong>This device has {summary.map((c) => c.name).join(', ')}</strong>, with {items} {items === 1 ? 'item' : 'items'}, from before you signed
        in. Move it into your account to keep it with your other collections.
      </p>
      {error !== null && <p className="error">{error}</p>}
      <div className="actions">
        <button type="button" className="btn btn--primary btn--small" disabled={busy} onClick={() => void move()}>
          {busy ? 'Moving…' : 'Move to my account'}
        </button>
        <button type="button" className="btn btn--small" disabled={busy} onClick={() => void downloadDeviceBackup()}>
          Download a backup
        </button>
        <button type="button" className="btn btn--small btn--ghost" disabled={busy} onClick={() => void discard()}>
          Delete from this device
        </button>
      </div>
    </div>
  );
}
