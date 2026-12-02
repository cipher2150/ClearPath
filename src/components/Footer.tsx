import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { DISCLAIMER } from './labels';

export default function Footer() {
  return (
    <Box component="footer" sx={{ px: { xs: 2, md: 4 }, py: 3, borderTop: 1, borderColor: 'divider' }}>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {DISCLAIMER} Your data stays in this browser: no account, no server, no tracking.
      </Typography>
    </Box>
  );
}
