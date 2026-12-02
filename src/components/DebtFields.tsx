import Grid from '@mui/material/Grid';
import InputAdornment from '@mui/material/InputAdornment';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import type { ReactNode } from 'react';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import { DEBT_KINDS, type Currency } from '../engine/types';
import { currencySymbol } from '../lib/format';
import type { DebtFormValues } from '../store/schema';
import { KIND_LABEL } from './labels';

/** The five fields of one debt, for any react-hook-form form; `prefix` points at the debt (e.g. "debts.0."). */
export default function DebtFields<T extends FieldValues>({
  control,
  prefix,
  currency,
}: {
  control: Control<T>;
  prefix: string;
  currency: Currency;
}) {
  const name = (key: keyof DebtFormValues) => `${prefix}${key}` as Path<T>;
  const symbol = <InputAdornment position="start">{currencySymbol(currency)}</InputAdornment>;

  const text = (key: keyof DebtFormValues, label: string, adornment?: { start?: ReactNode; end?: ReactNode }) => (
    <Controller
      control={control}
      name={name(key)}
      render={({ field: { ref, ...field }, fieldState }) => (
        <TextField
          {...field}
          inputRef={ref}
          label={label}
          fullWidth
          error={Boolean(fieldState.error)}
          helperText={fieldState.error?.message ?? ' '}
          slotProps={{
            input: {
              startAdornment: adornment?.start,
              endAdornment: adornment?.end,
            },
            htmlInput: key === 'name' ? { maxLength: 60 } : { inputMode: 'decimal' },
          }}
        />
      )}
    />
  );

  return (
    <Grid container spacing={2}>
      <Grid size={{ xs: 12, sm: 6, md: 3 }}>{text('name', 'Name')}</Grid>
      <Grid size={{ xs: 12, sm: 6, md: 2.25 }}>
        <Controller
          control={control}
          name={name('kind')}
          render={({ field: { ref, ...field } }) => (
            <TextField {...field} inputRef={ref} select label="Type" fullWidth helperText=" ">
              {DEBT_KINDS.map((kind) => (
                <MenuItem key={kind} value={kind}>
                  {KIND_LABEL[kind]}
                </MenuItem>
              ))}
            </TextField>
          )}
        />
      </Grid>
      <Grid size={{ xs: 12, sm: 4, md: 2.5 }}>{text('balance', 'Balance', { start: symbol })}</Grid>
      <Grid size={{ xs: 6, sm: 4, md: 1.75 }}>
        {text('apr', 'APR', { end: <InputAdornment position="end">%</InputAdornment> })}
      </Grid>
      <Grid size={{ xs: 6, sm: 4, md: 2.5 }}>{text('minPayment', 'Minimum payment', { start: symbol })}</Grid>
    </Grid>
  );
}
