import { zodResolver } from '@hookform/resolvers/zod';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import { useForm } from 'react-hook-form';
import DebtFields from '../../components/DebtFields';
import { notify } from '../../components/notify';
import type { Currency } from '../../engine/types';
import { debtFormSchema, debtFromForm, emptyDebtForm, type DebtFormValues } from '../../store/schema';
import { useAppStore } from '../../store/store';

export default function AddDebtDialog({ open, onClose, currency }: { open: boolean; onClose: () => void; currency: Currency }) {
  const addDebt = useAppStore((s) => s.addDebt);
  const { control, handleSubmit, reset } = useForm<DebtFormValues>({
    resolver: zodResolver(debtFormSchema),
    defaultValues: emptyDebtForm(),
    mode: 'onTouched',
  });

  const close = () => {
    reset(emptyDebtForm());
    onClose();
  };

  const submit = handleSubmit((values) => {
    addDebt(debtFromForm(values));
    notify(`Added ${values.name.trim()}`);
    close();
  });

  return (
    <Dialog open={open} onClose={close} aria-labelledby="add-debt-title" fullWidth maxWidth="md">
      <form onSubmit={submit} noValidate>
        <DialogTitle id="add-debt-title">Add a debt</DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 1 }}>
            <DebtFields control={control} prefix="" currency={currency} />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={close}>Cancel</Button>
          <Button type="submit" variant="contained">
            Add debt
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
