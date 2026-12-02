import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import { useMemo } from 'react';
import { closeDialog, useDialogs } from '../../components/dialogs';
import { notify } from '../../components/notify';
import type { Plan } from '../../engine/types';
import { buildShareUrl, MAX_SHARE_BYTES, shareSizeBytes } from '../../lib/shareLink';
import { usePlan } from '../../store/store';

function ShareContent({ plan, onClose }: { plan: Plan; onClose: () => void }) {
  const url = useMemo(() => buildShareUrl(plan, window.location.origin), [plan]);
  const tooLarge = shareSizeBytes(plan) > MAX_SHARE_BYTES;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      notify('Link copied');
    } catch {
      notify("Couldn't copy automatically. Select the link and copy it.", { severity: 'warning' });
    }
  };

  return (
    <>
      <DialogTitle id="share-title">Share a read-only link</DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: 2 }}>
          Your whole plan is packed into the part of this link after the &ldquo;#&rdquo;. Browsers never send that part to any
          server, ClearPath&rsquo;s included, so it only reaches the people you give the link to. Anyone with the link can see these
          numbers.
        </DialogContentText>
        {tooLarge ? (
          <Alert severity="warning">This plan is too large to share as a link. Export a backup file instead.</Alert>
        ) : (
          <TextField
            label="Share link"
            value={url}
            fullWidth
            multiline
            maxRows={4}
            onFocus={(e) => e.target.select()}
            slotProps={{ htmlInput: { readOnly: true, 'data-testid': 'share-url' } }}
          />
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        <Button variant="contained" onClick={copy} disabled={tooLarge}>
          Copy link
        </Button>
      </DialogActions>
    </>
  );
}

export default function ShareDialog() {
  const open = useDialogs((s) => s.share);
  const plan = usePlan();
  const close = () => closeDialog('share');
  return (
    <Dialog open={open && plan !== null} onClose={close} aria-labelledby="share-title" fullWidth maxWidth="sm">
      {plan && <ShareContent plan={plan} onClose={close} />}
    </Dialog>
  );
}
