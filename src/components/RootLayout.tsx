import { useColorScheme } from '@mui/material/styles';
import { lazy, Suspense, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import { useGlobalShortcuts } from '../features/command-palette/useGlobalShortcuts';
import { useAppStore } from '../store/store';
import { useDialogs } from './dialogs';
import Notifier from './Notifier';
import UpdatePrompt from './UpdatePrompt';

const CommandPalette = lazy(() => import('../features/command-palette/CommandPalette'));
const ShortcutsDialog = lazy(() => import('../features/command-palette/ShortcutsDialog'));
const ShareDialog = lazy(() => import('../features/share/ShareDialog'));

/** Downloads a dialog's code the first time it opens, then keeps it mounted so it can animate closed. */
function useOpenedOnce(name: 'palette' | 'shortcuts' | 'share'): boolean {
  const open = useDialogs((s) => s[name]);
  const [opened, setOpened] = useState(open);
  if (open && !opened) setOpened(true);
  return opened;
}

const TRACKED_ROUTES = ['/dashboard', '/debts', '/schedule', '/scenarios', '/settings'];

/** Keeps MUI's color scheme (and the no-flash script's localStorage key) in step with the saved preference. */
function useThemeModeSync() {
  const { setMode } = useColorScheme();
  const hydrated = useAppStore((s) => s.hydrated);
  const themeMode = useAppStore((s) => s.themeMode);
  useEffect(() => {
    if (hydrated) setMode(themeMode);
  }, [hydrated, themeMode, setMode]);
}

function useTrackLastRoute() {
  const { pathname, search } = useLocation();
  const hydrated = useAppStore((s) => s.hydrated);
  const setLastRoute = useAppStore((s) => s.setLastRoute);
  useEffect(() => {
    if (hydrated && TRACKED_ROUTES.includes(pathname)) setLastRoute(pathname + search);
  }, [hydrated, pathname, search, setLastRoute]);
}

export default function RootLayout() {
  useGlobalShortcuts();
  useThemeModeSync();
  useTrackLastRoute();
  const palette = useOpenedOnce('palette');
  const shortcuts = useOpenedOnce('shortcuts');
  const share = useOpenedOnce('share');
  return (
    <>
      <Outlet />
      <Suspense fallback={null}>
        {palette && <CommandPalette />}
        {shortcuts && <ShortcutsDialog />}
        {share && <ShareDialog />}
      </Suspense>
      <Notifier />
      <UpdatePrompt />
    </>
  );
}
