import type { Currency, CustomField, FieldValue } from '@cc/shared';
import { MoneyInput } from './MoneyInput.js';

export function FieldInput({
  field,
  value,
  currency,
  onChange,
}: {
  field: CustomField;
  value: FieldValue | undefined;
  currency: Currency;
  onChange: (value: FieldValue) => void;
}) {
  const id = `field-${field.id}`;
  let input;
  if (field.type === 'currency') {
    input = (
      <MoneyInput id={id} currency={currency} value={typeof value === 'number' ? value : null} onChange={onChange} />
    );
  } else if (field.type === 'enum') {
    input = (
      <select id={id} value={typeof value === 'string' ? value : ''} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">None</option>
        {field.options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    );
  } else {
    input = <input id={id} value={value === null || value === undefined ? '' : String(value)} onChange={(e) => onChange(e.target.value)} />;
  }
  return (
    <label className="field" htmlFor={id}>
      <span>{field.name}</span>
      {input}
    </label>
  );
}
