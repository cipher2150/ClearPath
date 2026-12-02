import InputAdornment from '@mui/material/InputAdornment';
import TextField, { type TextFieldProps } from '@mui/material/TextField';
import { useState } from 'react';
import type { Currency, Money } from '../engine/types';
import { currencySymbol, parseMoney, toMoneyInput } from '../lib/format';
import { moneySchema, positiveMoneySchema } from '../store/schema';

/**
 * Text field for an amount that commits on blur or Enter, so typing doesn't flood undo history.
 * Uses the same zod rules as stored data.
 */
export default function MoneyField({
  value,
  currency,
  onCommit,
  positive = false,
  helperText,
  ...props
}: {
  value: Money;
  currency: Currency;
  onCommit: (value: Money) => void;
  positive?: boolean;
} & Omit<TextFieldProps, 'value' | 'onChange' | 'error'>) {
  const [text, setText] = useState(() => toMoneyInput(value));
  const [synced, setSynced] = useState(value);
  // Follow outside changes such as undo or an import.
  if (value !== synced) {
    setSynced(value);
    setText(toMoneyInput(value));
  }

  const parsed = parseMoney(text);
  const check = (positive ? positiveMoneySchema : moneySchema).safeParse(parsed ?? Number.NaN);
  const error = text.trim() === '' || parsed === null ? 'Enter an amount like 2,000 or 1,250.50' : check.success ? null : check.error.issues[0].message;

  const commit = () => {
    if (!error && parsed !== null && parsed !== value) onCommit(parsed);
  };

  return (
    <TextField
      {...props}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit();
      }}
      error={Boolean(error)}
      helperText={error ?? helperText}
      slotProps={{
        input: { startAdornment: <InputAdornment position="start">{currencySymbol(currency)}</InputAdornment> },
        htmlInput: { inputMode: 'decimal' },
      }}
    />
  );
}
