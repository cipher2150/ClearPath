import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import { closeDialog, useDialogs } from '../../components/dialogs';
import { MOD_KEY } from '../../components/keys';

const SHORTCUTS = [
  [`${MOD_KEY} + K`, 'Open the command palette'],
  [`${MOD_KEY} + Z`, 'Undo (outside text fields)'],
  [`${MOD_KEY} + Shift + Z`, 'Redo (outside text fields)'],
  ['?', 'Show these shortcuts'],
  ['↑ / ↓, Enter', 'Move through and run palette commands'],
  ['Space, then arrow keys', 'Pick up and move a debt in the custom order list'],
  ['Esc', 'Close a dialog'],
];

export default function ShortcutsDialog() {
  const open = useDialogs((s) => s.shortcuts);
  const close = () => closeDialog('shortcuts');
  return (
    <Dialog open={open} onClose={close} aria-labelledby="shortcuts-title" fullWidth maxWidth="sm">
      <DialogTitle id="shortcuts-title">Keyboard shortcuts</DialogTitle>
      <DialogContent>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Keys</TableCell>
              <TableCell>Action</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {SHORTCUTS.map(([keys, action]) => (
              <TableRow key={keys}>
                <TableCell>
                  <kbd>{keys}</kbd>
                </TableCell>
                <TableCell>{action}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DialogContent>
      <DialogActions>
        <Button onClick={close}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}
