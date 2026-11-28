import { FIELD_TYPE_LABELS, type CustomField, type CustomFieldType } from '@cc/shared';
import { useState } from 'react';

function blank(type: CustomFieldType, name: string): CustomField {
  const id = crypto.randomUUID();
  return type === 'enum' ? { id, type, name, options: [] } : { id, type, name };
}

export function FieldsEditor({ fields, onChange }: { fields: CustomField[]; onChange: (fields: CustomField[]) => void }) {
  const [name, setName] = useState('');
  const [type, setType] = useState<CustomFieldType>('text');

  function update(index: number, field: CustomField) {
    onChange(fields.map((f, i) => (i === index ? field : f)));
  }

  function move(index: number, by: number) {
    const next = [...fields];
    const [moved] = next.splice(index, 1);
    next.splice(index + by, 0, moved!);
    onChange(next);
  }

  return (
    <div className="fields-editor">
      {fields.length === 0 && <p className="muted">No custom fields yet. Every item gets the fields you add here.</p>}
      {fields.map((field, index) => (
        <div key={field.id} className="fields-editor__row card">
          <div className="fields-editor__head">
            <input
              aria-label="Field name"
              value={field.name}
              maxLength={60}
              onChange={(e) => update(index, { ...field, name: e.target.value })}
            />
            <span className="chip">{FIELD_TYPE_LABELS[field.type]}</span>
            <button type="button" className="btn btn--small btn--ghost" disabled={index === 0} onClick={() => move(index, -1)} aria-label="Move up">
              ↑
            </button>
            <button
              type="button"
              className="btn btn--small btn--ghost"
              disabled={index === fields.length - 1}
              onClick={() => move(index, 1)}
              aria-label="Move down"
            >
              ↓
            </button>
            <button
              type="button"
              className="btn btn--small btn--danger"
              onClick={() => {
                if (window.confirm(`Remove ${field.name}? Its values on every item are cleared when items are next saved.`)) {
                  onChange(fields.filter((f) => f.id !== field.id));
                }
              }}
            >
              Remove
            </button>
          </div>
          {field.type === 'enum' && (
            <label className="field">
              <span>Choices, one per line</span>
              <textarea
                rows={Math.min(8, Math.max(3, field.options.length + 1))}
                value={field.options.join('\n')}
                onChange={(e) => update(index, { ...field, options: e.target.value.split('\n') })}
                onBlur={() =>
                  update(index, { ...field, options: [...new Set(field.options.map((o) => o.trim()).filter(Boolean))] })
                }
              />
            </label>
          )}
        </div>
      ))}
      <form
        className="fields-editor__add"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim() === '') return;
          onChange([...fields, blank(type, name.trim())]);
          setName('');
        }}
      >
        <input placeholder="New field name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        <select value={type} onChange={(e) => setType(e.target.value as CustomFieldType)}>
          {(Object.keys(FIELD_TYPE_LABELS) as CustomFieldType[]).map((t) => (
            <option key={t} value={t}>
              {FIELD_TYPE_LABELS[t]}
            </option>
          ))}
        </select>
        <button type="submit" className="btn">
          Add field
        </button>
      </form>
    </div>
  );
}
