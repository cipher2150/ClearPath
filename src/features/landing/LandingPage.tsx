import AltRouteIcon from '@mui/icons-material/AltRoute';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import LockIcon from '@mui/icons-material/Lock';
import TimelineIcon from '@mui/icons-material/Timeline';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Grid from '@mui/material/Grid';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { lazy, Suspense } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router';
import PageSkeleton from '../../components/PageSkeleton';
import StandaloneLayout from '../../components/StandaloneLayout';
import { isShareHash } from '../../lib/shareLink';
import { useAppStore } from '../../store/store';

const SharedPlanView = lazy(() => import('../share/SharedPlanView'));

const FEATURES = [
  {
    icon: <CalendarMonthIcon />,
    title: 'Month-by-month payoff',
    text: 'See your exact debt-free date and every payment, interest charge and balance until then.',
  },
  {
    icon: <TimelineIcon />,
    title: 'Avalanche, snowball or your order',
    text: 'Compare strategies side by side and see how much interest each one costs.',
  },
  {
    icon: <AltRouteIcon />,
    title: 'What-if scenarios',
    text: 'Try extra payments, a bonus lump sum or a refinance, and compare the results.',
  },
];

const PAGE_NAMES: Record<string, string> = {
  '/debts': 'Debts',
  '/schedule': 'Schedule',
  '/scenarios': 'Scenarios',
  '/settings': 'Settings',
};

function Actions() {
  const navigate = useNavigate();
  const hydrated = useAppStore((s) => s.hydrated);
  const hasPlan = useAppStore((s) => s.plan !== null);
  const lastRoute = useAppStore((s) => s.lastRoute);
  const loadSample = useAppStore((s) => s.loadSample);
  const resumePath = lastRoute.split('?')[0];

  if (!hydrated) {
    return (
      <Stack direction="row" spacing={2} aria-busy="true" aria-label="Loading your saved plan">
        <Skeleton variant="rounded" width={180} height={48} />
        <Skeleton variant="rounded" width={180} height={48} />
      </Stack>
    );
  }
  if (hasPlan) {
    return (
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        <Button size="large" variant="contained" component={RouterLink} to="/dashboard">
          Continue to dashboard
        </Button>
        {PAGE_NAMES[resumePath] && (
          <Button size="large" component={RouterLink} to={lastRoute}>
            Back to {PAGE_NAMES[resumePath]}
          </Button>
        )}
      </Stack>
    );
  }
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
      <Button size="large" variant="contained" component={RouterLink} to="/setup">
        Start planning
      </Button>
      <Button
        size="large"
        variant="outlined"
        onClick={() => {
          loadSample();
          navigate('/dashboard');
        }}
      >
        Load sample data
      </Button>
    </Stack>
  );
}

function Landing() {
  return (
    <StandaloneLayout>
      <Stack spacing={{ xs: 5, md: 8 }}>
        <Stack spacing={3} sx={{ maxWidth: 720 }}>
          <Typography variant="h1">Know exactly when you&rsquo;ll be debt-free, and how much interest you can save.</Typography>
          <Typography variant="h4" component="p" sx={{ color: 'text.secondary', fontWeight: 400 }}>
            ClearPath simulates every month of your payoff, compares strategies and lets you test what-ifs. Private by design.
          </Typography>
          <Actions />
        </Stack>

        <Card component="section" aria-labelledby="privacy-title" sx={{ borderColor: 'primary.main' }}>
          <CardContent>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <Box sx={{ color: 'primary.main', fontSize: 40, lineHeight: 1 }} aria-hidden>
                <LockIcon fontSize="inherit" />
              </Box>
              <Box>
                <Typography id="privacy-title" variant="h3" component="h2" gutterBottom>
                  Your numbers never leave this browser
                </Typography>
                <Typography sx={{ color: 'text.secondary' }}>
                  No account, no server, no analytics, no third-party requests. Your plan is stored only in this browser&rsquo;s
                  IndexedDB, the app works offline, and a strict Content-Security-Policy blocks every other origin. Even the font
                  ships with the app.
                </Typography>
              </Box>
            </Stack>
          </CardContent>
        </Card>

        <Box component="section" aria-label="Features">
          <Grid container spacing={3} component="ul" sx={{ listStyle: 'none', p: 0, m: 0 }}>
            {FEATURES.map((f) => (
              <Grid key={f.title} size={{ xs: 12, md: 4 }} component="li">
                <Stack spacing={1}>
                  <Box sx={{ color: 'primary.main' }} aria-hidden>
                    {f.icon}
                  </Box>
                  <Typography variant="h4" component="h2">
                    {f.title}
                  </Typography>
                  <Typography sx={{ color: 'text.secondary' }}>{f.text}</Typography>
                </Stack>
              </Grid>
            ))}
          </Grid>
        </Box>
      </Stack>
    </StandaloneLayout>
  );
}

export default function LandingPage() {
  const { hash } = useLocation();
  if (isShareHash(hash)) {
    return (
      <Suspense fallback={<PageSkeleton />}>
        <SharedPlanView hash={hash} />
      </Suspense>
    );
  }
  return <Landing />;
}
