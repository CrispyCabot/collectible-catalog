import { AgentConnectPanel } from '@chrisbridewell/agent-connect';
import { CURRENCIES, DEFAULT_SETTINGS, formatMoney, type AccountSettings } from '@cc/shared';
import { useEffect, useState } from 'react';
import { DeleteAccountSection } from '../account/DeleteAccountSection.js';
import { DownloadDataSection } from '../account/DownloadDataSection.js';
import { useAccount, useSaveSettings, useSettings } from '../api/queries.js';
import { PlanCard } from '../components/PlanCard.js';
import { ThemeEditor } from '../components/ThemeEditor.js';
import { getConfig } from '../config.js';
import { usePageTheme } from '../theme/ThemeContext.js';

export function Account() {
  const settings = useSettings();
  const save = useSaveSettings();
  const [draft, setDraft] = useState<AccountSettings>(DEFAULT_SETTINGS);
  useEffect(() => {
    if (settings.data !== undefined) setDraft(settings.data);
  }, [settings.data]);
  usePageTheme(draft.theme);

  if (settings.isPending) return <p className="notice">Loading…</p>;

  return (
    <main className="page page--narrow">
      <h1>Account settings</h1>
      <div className="card stack">
        <label className="field">
          <span>Display name, shown on your public collections</span>
          <input value={draft.displayName} maxLength={60} onChange={(e) => setDraft({ ...draft, displayName: e.target.value })} />
        </label>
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

      <PlanSection />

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

      <div className="agent-connect">
        <AgentConnectPanel appName="Collectible Catalog" serverUrl={`${getConfig().apiUrl}/mcp`} />
      </div>

      <DownloadDataSection />

      <DeleteAccountSection />
    </main>
  );
}

function PlanSection() {
  const account = useAccount();
  if (account.data === undefined) return null;
  return (
    <>
      <h2>Plan</h2>
      <PlanCard account={account.data} />
    </>
  );
}
