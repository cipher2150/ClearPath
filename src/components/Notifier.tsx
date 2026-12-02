import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Snackbar from '@mui/material/Snackbar';
import { dismissNotice, useNotice } from './notify';

export default function Notifier() {
  const notice = useNotice((s) => s.notice);
  return (
    <Snackbar
      key={notice?.id}
      open={notice !== null}
      autoHideDuration={notice?.action ? 8000 : 5000}
      onClose={(_, reason) => {
        if (reason !== 'clickaway') dismissNotice();
      }}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      sx={{ bottom: { xs: 88, md: 24 } }}
    >
      <Alert
        severity={notice?.severity ?? 'info'}
        variant="filled"
        onClose={dismissNotice}
        action={
          notice?.action && (
            <Button
              color="inherit"
              size="small"
              onClick={() => {
                notice.action?.onClick();
                dismissNotice();
              }}
            >
              {notice.action.label}
            </Button>
          )
        }
        sx={{ width: '100%' }}
      >
        {notice?.message}
      </Alert>
    </Snackbar>
  );
}
