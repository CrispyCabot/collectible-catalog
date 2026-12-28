import { parseBackup } from '@cc/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { exportMyData } from '../account/exportMyData.js';
import { queryKeys, useDataMode } from '../api/queries.js';
import { saveTextFile } from '../native.js';
import { deviceBackup } from './deviceBackup.js';
import { describeRestore } from './describeRestore.js';
import { restoreBackup } from './restoreBackup.js';
import { accountTarget, deviceTarget } from './restoreTargets.js';

export function backupFileName(): string {
  return `collectible-catalog-backup-${new Date().toISOString().slice(0, 10)}.json`;
}

export async function downloadDeviceBackup(): Promise<void> {
  await saveTextFile(backupFileName(), JSON.stringify(await deviceBackup()), 'application/json');
}

export function BackupSection() {
  const { mode, accessToken } = useDataMode();
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function run(label: string, task: () => Promise<string[]>) {
    setError(null);
    setMessage([]);
    setBusy(label);
    try {
      setMessage(await task());
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  }

  const download = () =>
    run('Gathering your data…', async () => {
      if (accessToken === null) await downloadDeviceBackup();
      else await saveTextFile(backupFileName(), await exportMyData(accessToken, () => undefined), 'application/json');
      return [];
    });

  const restore = (file: File) =>
    run('Restoring…', async () => {
      const backup = parseBackup(await file.text());
      if (backup === null) throw new Error('This file is not a Collectible Catalog backup.');
      const result = await restoreBackup(backup, accessToken === null ? deviceTarget() : await accountTarget(accessToken));
      await qc.invalidateQueries({ queryKey: queryKeys.collections });
      await qc.invalidateQueries({ queryKey: queryKeys.account });
      return describeRestore(result);
    });

  if (mode === 'loading') return null;

  return (
    <>
      <h2>Back up and restore</h2>
      <div className="card stack">
        <p className="muted">
          {mode === 'local'
            ? 'One file with your settings and collections, photos included. Keep it somewhere safe: collections on this device are lost if the app or browser data is cleared.'
            : 'One file with your plan, settings and every collection: its items, custom fields, wish list order, value history and a link to every photo.'}{' '}
          Restoring a backup adds each of its collections as a new private collection.
        </p>
        {message.map((line) => (
          <p key={line} className="notice">
            {line}
          </p>
        ))}
        {error !== null && <p className="error">{error}</p>}
        <div className="actions">
          <button type="button" className="btn" disabled={busy !== null} onClick={() => void download()}>
            {busy ?? 'Download a backup'}
          </button>
          <button type="button" className="btn btn--ghost" disabled={busy !== null} onClick={() => input.current?.click()}>
            Restore from a backup
          </button>
        </div>
        <input
          ref={input}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file !== undefined) void restore(file);
          }}
        />
      </div>
    </>
  );
}
