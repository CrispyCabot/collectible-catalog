import type { Collection } from '@cc/shared';
import { useMemo, useState } from 'react';
import { useImportItems, useUpdateCollection } from '../api/queries.js';
import { planImport } from '../csv/planImport.js';
import { Dialog } from './Dialog.js';

export function CsvImportDialog({ collection, onClose }: { collection: Collection; onClose: () => void }) {
  const [text, setText] = useState<string | null>(null);
  const [fileName, setFileName] = useState('');
  const [addNewColumns, setAddNewColumns] = useState(true);
  const [imported, setImported] = useState<number | null>(null);
  const update = useUpdateCollection(collection.id);
  const importItems = useImportItems(collection.id);
  const plan = useMemo(() => (text === null ? null : planImport(text, collection.fields, addNewColumns)), [text, collection.fields, addNewColumns]);
  const busy = update.isPending || importItems.isPending;

  async function run() {
    if (plan === null) return;
    if (JSON.stringify(plan.fields) !== JSON.stringify(collection.fields)) {
      await update.mutateAsync({ fields: plan.fields, version: collection.version });
    }
    setImported(await importItems.mutateAsync(plan.items));
  }

  return (
    <Dialog title="Import from a CSV file" onClose={onClose}>
      <div className="stack">
        {imported !== null ? (
          <>
            <p>Imported {imported} items.</p>
            <div className="actions">
              <span className="actions__spacer" />
              <button type="button" className="btn btn--primary" onClick={onClose}>
                Done
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="muted">
              The first row names the columns. Name is required; Status, Quantity, Value, Notes, Image and More images are read when present, and
              other columns fill custom fields with the same name. Every row becomes a new item.
            </p>
            <label className="field">
              <span>File</span>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file === undefined) return;
                  setFileName(file.name);
                  void file.text().then(setText);
                }}
              />
            </label>
            <label className="check">
              <input type="checkbox" checked={addNewColumns} onChange={(e) => setAddNewColumns(e.target.checked)} />
              Add columns this collection doesn't have as new text fields
            </label>
            {plan !== null && (
              <div className="card import-summary">
                <p>
                  <strong>{plan.items.length}</strong> items to add from {fileName}.
                  {plan.skippedRows > 0 && ` ${plan.skippedRows} rows have no name and will be skipped.`}
                </p>
                {plan.matchedColumns.length > 0 && <p className="muted">Columns read: {plan.matchedColumns.join(', ')}</p>}
                {plan.newFieldNames.length > 0 && <p className="muted">New fields: {plan.newFieldNames.join(', ')}</p>}
                {plan.ignoredColumns.length > 0 && <p className="muted">Ignored: {plan.ignoredColumns.join(', ')}</p>}
              </div>
            )}
            {(update.isError || importItems.isError) && <p className="error">{(update.error ?? importItems.error)?.message}</p>}
            <div className="actions">
              <span className="actions__spacer" />
              <button type="button" className="btn btn--ghost" onClick={onClose}>
                Cancel
              </button>
              <button type="button" className="btn btn--primary" disabled={busy || plan === null || plan.items.length === 0} onClick={() => void run()}>
                {busy ? 'Importing…' : `Import ${plan?.items.length ?? 0} items`}
              </button>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}
