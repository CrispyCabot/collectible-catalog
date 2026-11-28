import {
  STATUSES,
  STATUS_LABELS,
  cleanFieldValues,
  type Collection,
  type Currency,
  type FieldValues,
  type Item,
  type CollectibleStatus,
} from '@cc/shared';
import { useState } from 'react';
import { useDeleteItem, useSaveItem } from '../api/queries.js';
import { Dialog } from './Dialog.js';
import { FieldInput } from './FieldInput.js';
import { ImagePicker } from './ImagePicker.js';
import { MoneyInput } from './MoneyInput.js';

export function ItemEditor({
  collection,
  item,
  currency,
  onClose,
}: {
  collection: Collection;
  item: Item | null;
  currency: Currency;
  onClose: () => void;
}) {
  const save = useSaveItem(collection.id);
  const remove = useDeleteItem(collection.id);
  const [name, setName] = useState(item?.name ?? '');
  const [imageKey, setImageKey] = useState(item?.imageKey ?? null);
  const [value, setValue] = useState(item?.value ?? null);
  const [status, setStatus] = useState<CollectibleStatus>(item?.status ?? 'owned');
  const [fields, setFields] = useState<FieldValues>(item?.fields ?? {});
  const [notes, setNotes] = useState(item?.notes ?? '');

  function submit(e: React.FormEvent) {
    e.preventDefault();
    save.mutate(
      {
        id: item?.id ?? null,
        input: { name, imageKey, value, status, notes, fields: cleanFieldValues(collection.fields, fields) },
      },
      { onSuccess: onClose },
    );
  }

  return (
    <Dialog title={item === null ? 'New item' : 'Edit item'} onClose={onClose} wide>
      <form className="item-editor" onSubmit={submit}>
        <ImagePicker collectionId={collection.id} imageKey={imageKey} onChange={setImageKey} />
        <div className="item-editor__fields">
          <label className="field">
            <span>Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={200} autoFocus />
          </label>
          <fieldset className="segmented">
            <legend>Status</legend>
            {STATUSES.map((s) => (
              <label key={s} className={`segmented__option segmented__option--${s}`}>
                <input type="radio" name="status" checked={status === s} onChange={() => setStatus(s)} />
                {STATUS_LABELS[s]}
              </label>
            ))}
          </fieldset>
          {collection.showValue && (
            <label className="field">
              <span>Value</span>
              <MoneyInput currency={currency} value={value} onChange={setValue} />
            </label>
          )}
          {collection.fields.map((field) => (
            <FieldInput
              key={field.id}
              field={field}
              currency={currency}
              value={fields[field.id]}
              onChange={(v) => setFields((prev) => ({ ...prev, [field.id]: v }))}
            />
          ))}
          <label className="field">
            <span>Notes</span>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} maxLength={4000} />
          </label>
          {item?.source?.url != null && (
            <p className="muted">
              Imported from a lookup.{' '}
              <a href={item.source.url} target="_blank" rel="noreferrer noopener">
                View the source
              </a>
            </p>
          )}
          {(save.isError || remove.isError) && <p className="error">{(save.error ?? remove.error)?.message}</p>}
          <div className="actions">
            {item !== null && (
              <button
                type="button"
                className="btn btn--danger"
                disabled={remove.isPending}
                onClick={() => {
                  if (window.confirm(`Delete ${item.name}?`)) remove.mutate(item.id, { onSuccess: onClose });
                }}
              >
                Delete
              </button>
            )}
            <span className="actions__spacer" />
            <button type="button" className="btn btn--ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary" disabled={save.isPending}>
              {save.isPending ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      </form>
    </Dialog>
  );
}
