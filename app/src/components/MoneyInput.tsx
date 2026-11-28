import { currencySymbol, type Currency } from '@cc/shared';
import { useEffect, useState } from 'react';

function display(value: number | null): string {
  return value === null ? '' : value.toFixed(2).replace(/\.00$/, '');
}

export function MoneyInput({
  value,
  currency,
  onChange,
  id,
}: {
  value: number | null;
  currency: Currency;
  onChange: (value: number | null) => void;
  id?: string;
}) {
  const [text, setText] = useState(display(value));
  useEffect(() => setText(display(value)), [value]);

  return (
    <span className="money-input">
      <span className="money-input__symbol">{currencySymbol(currency)}</span>
      <input
        id={id}
        inputMode="decimal"
        value={text}
        placeholder="0.00"
        onChange={(e) => {
          const next = e.target.value.replace(/[^0-9.]/g, '');
          setText(next);
          const amount = Number.parseFloat(next);
          onChange(next === '' || !Number.isFinite(amount) ? null : Math.round(amount * 100) / 100);
        }}
        onBlur={() => setText(display(value))}
      />
    </span>
  );
}
