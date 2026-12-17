import { useState } from 'react';
import { useAuth } from '../auth/AuthProvider.js';
import { saveTextFile } from '../native.js';
import { exportMyData } from './exportMyData.js';

function label(progress: { done: number; total: number } | null): string {
  if (progress === null) return 'Download my data';
  if (progress.total === 0) return 'Gathering your data…';
  return `Gathering collection ${Math.min(progress.done + 1, progress.total)} of ${progress.total}…`;
}

export function DownloadDataSection() {
  const { accessToken } = useAuth();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function download(token: string) {
    setError(null);
    setProgress({ done: 0, total: 0 });
    try {
      const file = await exportMyData(token, (done, total) => setProgress({ done, total }));
      await saveTextFile(`collectible-catalog-data-${new Date().toISOString().slice(0, 10)}.json`, file, 'application/json');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setProgress(null);
    }
  }

  return (
    <>
      <h2>Your data</h2>
      <div className="card stack">
        <p className="muted">
          One JSON file with your plan, settings and every collection: its items, custom fields, wish list order, value history and a link
          to every photo.
        </p>
        {error !== null && <p className="error">{error}</p>}
        <div>
          <button
            type="button"
            className="btn"
            disabled={accessToken === null || progress !== null}
            onClick={() => accessToken !== null && void download(accessToken)}
          >
            {label(progress)}
          </button>
        </div>
      </div>
    </>
  );
}
