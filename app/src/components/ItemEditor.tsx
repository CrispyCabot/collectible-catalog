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
import { useDeleteItem, useSaveItem, useValueHistory } from '../api/queries.js';
import { Dialog } from './Dialog.js';
import { FieldInput } from './FieldInput.js';
import { ImagePicker } from './ImagePicker.js';
import { ItemSourceCredit } from './ItemSourceCredit.js';
import { MorePhotos } from './MorePhotos.js';
import { ItemValueHistory } from './ItemValueHistory.js';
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
  const history = useValueHistory(collection.id, item !== null && collection.showValue);
  const [name, setName] = useState(item?.name ?? '');
  const [imageKey, setImageKey] = useState(item?.imageKey ?? null);
  const [moreImageKeys, setMoreImageKeys] = useState(item?.moreImageKeys ?? []);
  const [value, setValue] = useState(item?.value ?? null);
  const [status, setStatus] = useState<CollectibleStatus>(item?.status ?? 'owned');
  const [quantity, setQuantity] = useState(item?.quantity ?? 1);
  const [fields, setFields] = useState<FieldValues>(item?.fields ?? {});
  const [notes, setNotes] = useState(item?.notes ?? '');

  function changeMainPhoto(key: string | null) {
    const [next, ...rest] = moreImageKeys;
    if (key === null && next !== undefined) {
      setImageKey(next);
      setMoreImageKeys(rest);
    } else setImageKey(key);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    save.mutate(
      {
        id: item?.id ?? null,
        input: { name, imageKey, moreImageKeys, value, status, quantity, notes, fields: cleanFieldValues(collection.fields, fields) },
      },
      { onSuccess: onClose },
    );
  }

  return (
    <Dialog title={item === null ? 'New item' : 'Edit item'} onClose={onClose} wide>
      <form className="item-editor" onSubmit={submit}>
        <div className="stack">
          <ImagePicker collectionId={collection.id} imageKey={imageKey} onChange={changeMainPhoto} />
          <MorePhotos collectionId={collection.id} mainImageKey={imageKey} imageKeys={moreImageKeys} onChange={setMoreImageKeys} />
        </div>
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
          {status === 'owned' && (
            <label className="field">
              <span>How many you own</span>
              <input
                type="number"
                min={0}
                max={9999}
                step={1}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(0, Math.min(9999, Math.trunc(Number(e.target.value) || 0))))}
              />
              {quantity > 1 && <small className="muted">{quantity - 1} spare on your trade list</small>}
            </label>
          )}
          {collection.showValue && (
            <label className="field">
              <span>Value</span>
              <MoneyInput currency={currency} value={value} onChange={setValue} />
            </label>
          )}
          {item !== null && collection.showValue && history.data !== undefined && (
            <ItemValueHistory points={history.data} itemId={item.id} currency={currency} />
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
          {item?.source != null && <ItemSourceCredit source={item.source} />}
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
