import { AgentConnectPanel } from '@chrisbridewell/agent-connect';
import { CURRENCIES, DEFAULT_SETTINGS, formatMoney, type AccountSettings } from '@cc/shared';
import { useEffect, useState } from 'react';
import { DeleteAccountSection } from '../account/DeleteAccountSection.js';
import { useAccount, useDataMode, useSaveSettings, useSettings } from '../api/queries.js';
import { BackupSection } from '../backup/BackupSection.js';
import { PlanCard } from '../components/PlanCard.js';
import { ThemeEditor } from '../components/ThemeEditor.js';
import { getConfig } from '../config.js';
import { LocalModeNotice } from '../local/LocalModeNotice.js';
import { usePageTheme } from '../theme/ThemeContext.js';

export function Account() {
  const { mode } = useDataMode();
  const settings = useSettings();
  const save = useSaveSettings();
  const [draft, setDraft] = useState<AccountSettings>(DEFAULT_SETTINGS);
  useEffect(() => {
    if (settings.data !== undefined) setDraft(settings.data);
  }, [settings.data]);
  usePageTheme(draft.theme);

  if (mode === 'loading' || settings.isPending) return <p className="notice">Loading…</p>;
  const local = mode === 'local';

  return (
    <main className="page page--narrow">
      <h1>{local ? 'Settings' : 'Account settings'}</h1>
      {local && <LocalModeNotice />}
      <div className="card stack">
        {!local && (
          <label className="field">
            <span>Display name, shown on your public collections</span>
            <input value={draft.displayName} maxLength={60} onChange={(e) => setDraft({ ...draft, displayName: e.target.value })} />
          </label>
        )}
        <label className="field">
          <span>Currency</span>
          <select
            value={draft.currency}
            onChange={(e) => setDraft({ ...draft, currency: e.target.value as AccountSettings['currency'] })}
          >
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c} ({formatMoney(1234.5, c)})
              </option>
            ))}
          </select>
        </label>
        <p className="muted">Changing the currency changes how values are shown. It does not convert amounts.</p>
      </div>

      <PlanSection onDevice={local} />

      <h2>Theme</h2>
      <p className="muted">Used everywhere, except in collections that have their own theme.</p>
      <div className="card">
        <ThemeEditor theme={draft.theme} onChange={(theme) => setDraft({ ...draft, theme })} />
      </div>

      {save.isError && <p className="error">{save.error.message}</p>}
      <div className="actions actions--sticky">
        {save.isSuccess && <span className="muted">Saved</span>}
        <span className="actions__spacer" />
        <button type="button" className="btn btn--primary" disabled={save.isPending} onClick={() => save.mutate(draft)}>
          {save.isPending ? 'Saving…' : 'Save settings'}
        </button>
      </div>

      {local ? (
        <>
          <h2>AI assistants</h2>
          <p className="muted">
            Claude, ChatGPT and other assistants connect to an account, not to this device. Make a free account and move your collection into
            it to manage it by asking.
          </p>
        </>
      ) : (
        <div className="agent-connect">
          <AgentConnectPanel appName="Collectible Catalog" serverUrl={`${getConfig().apiUrl}/mcp`} />
        </div>
      )}

      <BackupSection />

      {!local && <DeleteAccountSection />}
    </main>
  );
}

function PlanSection({ onDevice }: { onDevice: boolean }) {
  const account = useAccount();
  if (account.data === undefined) return null;
  return (
    <>
      <h2>{onDevice ? 'Limits on this device' : 'Plan'}</h2>
      <PlanCard account={account.data} onDevice={onDevice} />
    </>
  );
}
