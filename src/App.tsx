import Button from '@mui/material/Button';
import CssBaseline from '@mui/material/CssBaseline';
import Stack from '@mui/material/Stack';
import { ThemeProvider } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Link as RouterLink, Routes } from 'react-router';
import PageSkeleton from './components/PageSkeleton';
import RootLayout from './components/RootLayout';
import StandaloneLayout from './components/StandaloneLayout';
import LandingPage from './features/landing/LandingPage';
import { theme } from './theme/theme';

// Every route but the landing page is its own chunk, so the first load skips DataGrid and Charts.
const AppShell = lazy(() => import('./components/AppShell'));
const SetupPage = lazy(() => import('./features/setup/SetupPage'));
const DashboardPage = lazy(() => import('./features/dashboard/DashboardPage'));
const DebtsPage = lazy(() => import('./features/debts/DebtsPage'));
const SchedulePage = lazy(() => import('./features/schedule/SchedulePage'));
const ScenariosPage = lazy(() => import('./features/scenarios/ScenariosPage'));
const SettingsPage = lazy(() => import('./features/settings/SettingsPage'));

function NotFound() {
  return (
    <StandaloneLayout>
      <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
        <Typography variant="h2" component="h1">
          Page not found
        </Typography>
        <Typography>That page doesn&rsquo;t exist. Your data is safe.</Typography>
        <Button variant="contained" component={RouterLink} to="/">
          Go home
        </Button>
      </Stack>
    </StandaloneLayout>
  );
}

export default function App() {
  return (
    <ThemeProvider theme={theme} defaultMode="system" noSsr>
      <CssBaseline enableColorScheme />
      <BrowserRouter>
        <Routes>
          <Route element={<RootLayout />}>
            <Route index element={<LandingPage />} />
            <Route
              path="setup"
              element={
                <Suspense fallback={<PageSkeleton />}>
                  <SetupPage />
                </Suspense>
              }
            />
            <Route
              element={
                <Suspense fallback={<PageSkeleton />}>
                  <AppShell />
                </Suspense>
              }
            >
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="debts" element={<DebtsPage />} />
              <Route path="schedule" element={<SchedulePage />} />
              <Route path="scenarios" element={<ScenariosPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}
