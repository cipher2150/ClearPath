import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';

export default function EmptyState({
  icon,
  title,
  description,
  actions,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  actions: ReactNode;
}) {
  return (
    <Paper variant="outlined" sx={{ p: { xs: 3, md: 6 }, textAlign: 'center' }}>
      <Stack spacing={2} sx={{ alignItems: 'center', maxWidth: 480, mx: 'auto' }}>
        <Stack sx={{ color: 'primary.main', fontSize: 48 }} aria-hidden>
          {icon}
        </Stack>
        <Typography variant="h3" component="h2">
          {title}
        </Typography>
        <Typography sx={{ color: 'text.secondary' }}>{description}</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
          {actions}
        </Stack>
      </Stack>
    </Paper>
  );
}
