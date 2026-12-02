import Grid from '@mui/material/Grid';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';

/** Shown while saved data loads from IndexedDB or a page's code downloads. */
export default function PageSkeleton() {
  return (
    <Stack spacing={3} aria-busy="true" aria-label="Loading">
      <Skeleton variant="text" width={240} height={48} />
      <Grid container spacing={2}>
        {[0, 1, 2, 3].map((i) => (
          <Grid key={i} size={{ xs: 6, md: 3 }}>
            <Skeleton variant="rounded" height={104} />
          </Grid>
        ))}
      </Grid>
      <Skeleton variant="rounded" height={320} />
    </Stack>
  );
}
