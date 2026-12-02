import Button from '@mui/material/Button';
import Snackbar from '@mui/material/Snackbar';
import { useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

/** The service worker updates itself; this asks before reloading so nobody loses their place. */
export default function UpdatePrompt() {
  const [updateReady, setUpdateReady] = useState(false);
  useRegisterSW({ onNeedReload: () => setUpdateReady(true) });
  return (
    <Snackbar
      open={updateReady}
      message="Update available"
      anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      action={
        <>
          <Button color="inherit" size="small" onClick={() => window.location.reload()}>
            Reload
          </Button>
          <Button color="inherit" size="small" onClick={() => setUpdateReady(false)}>
            Later
          </Button>
        </>
      }
    />
  );
}
