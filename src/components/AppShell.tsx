import AltRouteIcon from '@mui/icons-material/AltRoute';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import CreditCardIcon from '@mui/icons-material/CreditCard';
import KeyboardIcon from '@mui/icons-material/Keyboard';
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';
import PlaylistAddIcon from '@mui/icons-material/PlaylistAdd';
import RedoIcon from '@mui/icons-material/Redo';
import SearchIcon from '@mui/icons-material/Search';
import SettingsIcon from '@mui/icons-material/Settings';
import ShareIcon from '@mui/icons-material/Share';
import SpaceDashboardIcon from '@mui/icons-material/SpaceDashboard';
import UndoIcon from '@mui/icons-material/Undo';
import AppBar from '@mui/material/AppBar';
import BottomNavigation from '@mui/material/BottomNavigation';
import BottomNavigationAction from '@mui/material/BottomNavigationAction';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import Link from '@mui/material/Link';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Toolbar from '@mui/material/Toolbar';
import Tooltip from '@mui/material/Tooltip';
import { Suspense, useState, type ReactElement } from 'react';
import { Outlet, Link as RouterLink, useLocation, useNavigate } from 'react-router';
import { redo, undo, useAppStore, useHistory, usePlan } from '../store/store';
import Brand from './Brand';
import { openDialog } from './dialogs';
import EmptyState from './EmptyState';
import Footer from './Footer';
import { MOD_KEY } from './keys';
import PageSkeleton from './PageSkeleton';

const DRAWER_WIDTH = 240;

const MAIN_NAV: { to: string; label: string; icon: ReactElement }[] = [
  { to: '/dashboard', label: 'Dashboard', icon: <SpaceDashboardIcon /> },
  { to: '/debts', label: 'Debts', icon: <CreditCardIcon /> },
  { to: '/schedule', label: 'Schedule', icon: <CalendarMonthIcon /> },
  { to: '/scenarios', label: 'Scenarios', icon: <AltRouteIcon /> },
];

const MORE_NAV = [
  { to: '/settings', label: 'Settings', icon: <SettingsIcon /> },
  { to: '/setup', label: 'Setup wizard', icon: <PlaylistAddIcon /> },
];

function NavItem({ to, label, icon, current }: { to: string; label: string; icon: ReactElement; current: boolean }) {
  return (
    <ListItem disablePadding>
      <ListItemButton component={RouterLink} to={to} selected={current} aria-current={current ? 'page' : undefined}>
        <ListItemIcon>{icon}</ListItemIcon>
        <ListItemText primary={label} />
      </ListItemButton>
    </ListItem>
  );
}

function SideNav() {
  const { pathname } = useLocation();
  return (
    <Box component="nav" aria-label="Main" sx={{ width: { md: DRAWER_WIDTH }, flexShrink: 0, display: { xs: 'none', md: 'block' } }}>
      <Drawer variant="permanent" open sx={{ '& .MuiDrawer-paper': { width: DRAWER_WIDTH, boxSizing: 'border-box' } }}>
        <Toolbar>
          <Brand />
        </Toolbar>
        <Divider />
        <List>
          {MAIN_NAV.map((item) => (
            <NavItem key={item.to} {...item} current={pathname === item.to} />
          ))}
        </List>
        <Divider />
        <List>
          {MORE_NAV.map((item) => (
            <NavItem key={item.to} {...item} current={pathname === item.to} />
          ))}
        </List>
      </Drawer>
    </Box>
  );
}

function MobileNav() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const current = MAIN_NAV.some((n) => n.to === pathname) ? pathname : 'more';
  const close = () => setAnchor(null);
  return (
    <Paper
      component="nav"
      aria-label="Main"
      elevation={3}
      sx={{ position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 'appBar', display: { md: 'none' } }}
    >
      <BottomNavigation showLabels value={current}>
        {MAIN_NAV.map((item) => (
          <BottomNavigationAction
            key={item.to}
            value={item.to}
            label={item.label}
            icon={item.icon}
            component={RouterLink}
            to={item.to}
            aria-current={pathname === item.to ? 'page' : undefined}
          />
        ))}
        <BottomNavigationAction
          value="more"
          label="More"
          icon={<MoreHorizIcon />}
          aria-haspopup="menu"
          aria-expanded={anchor ? 'true' : undefined}
          onClick={(e) => setAnchor(e.currentTarget)}
        />
      </BottomNavigation>
      <Menu anchorEl={anchor} open={anchor !== null} onClose={close}>
        {MORE_NAV.map((item) => (
          <MenuItem
            key={item.to}
            onClick={() => {
              close();
              navigate(item.to);
            }}
          >
            <ListItemIcon>{item.icon}</ListItemIcon>
            {item.label}
          </MenuItem>
        ))}
        <MenuItem
          onClick={() => {
            close();
            openDialog('share');
          }}
        >
          <ListItemIcon>
            <ShareIcon />
          </ListItemIcon>
          Share plan
        </MenuItem>
        <MenuItem
          onClick={() => {
            close();
            openDialog('shortcuts');
          }}
        >
          <ListItemIcon>
            <KeyboardIcon />
          </ListItemIcon>
          Keyboard shortcuts
        </MenuItem>
      </Menu>
    </Paper>
  );
}

function TopBar() {
  const { canUndo, canRedo } = useHistory();
  const hasPlan = usePlan() !== null;
  return (
    <AppBar position="sticky">
      <Toolbar sx={{ gap: 0.5, px: { xs: 2, md: 4 } }}>
        <Box sx={{ display: { md: 'none' } }}>
          <Brand />
        </Box>
        <Box sx={{ flexGrow: 1 }} />
        <Tooltip title={`Undo (${MOD_KEY}+Z)`}>
          <span>
            <IconButton aria-label="Undo" disabled={!canUndo} onClick={undo}>
              <UndoIcon />
            </IconButton>
          </span>
        </Tooltip>
        <Tooltip title={`Redo (${MOD_KEY}+Shift+Z)`}>
          <span>
            <IconButton aria-label="Redo" disabled={!canRedo} onClick={redo}>
              <RedoIcon />
            </IconButton>
          </span>
        </Tooltip>
        <Tooltip title="Share a read-only link">
          <span>
            <IconButton aria-label="Share plan" disabled={!hasPlan} onClick={() => openDialog('share')}>
              <ShareIcon />
            </IconButton>
          </span>
        </Tooltip>
        <Button
          variant="outlined"
          color="inherit"
          startIcon={<SearchIcon />}
          onClick={() => openDialog('palette')}
          aria-keyshortcuts="Control+K Meta+K"
          sx={{ ml: 1, display: { xs: 'none', sm: 'inline-flex' } }}
        >
          Commands ({MOD_KEY}+K)
        </Button>
        <IconButton aria-label="Open command palette" onClick={() => openDialog('palette')} sx={{ display: { sm: 'none' } }}>
          <SearchIcon />
        </IconButton>
      </Toolbar>
    </AppBar>
  );
}

function NoPlan() {
  const loadSample = useAppStore((s) => s.loadSample);
  return (
    <EmptyState
      icon={<PlaylistAddIcon fontSize="inherit" />}
      title="No plan yet"
      description="Add your debts and monthly budget to see when you'll be debt-free, or explore with sample data first."
      actions={
        <>
          <Button variant="contained" component={RouterLink} to="/setup">
            Start planning
          </Button>
          <Button variant="outlined" onClick={loadSample}>
            Load sample data
          </Button>
        </>
      }
    />
  );
}

export default function AppShell() {
  const hydrated = useAppStore((s) => s.hydrated);
  const plan = usePlan();
  const { pathname } = useLocation();

  let content: ReactElement;
  if (!hydrated) content = <PageSkeleton />;
  else if (!plan && pathname !== '/settings') content = <NoPlan />;
  else
    content = (
      <Suspense fallback={<PageSkeleton />}>
        <Outlet context={plan} />
      </Suspense>
    );

  return (
    <Box sx={{ display: 'flex', minHeight: '100dvh' }}>
      <Link
        href="#main"
        sx={{ position: 'absolute', left: -9999, zIndex: 'tooltip', '&:focus': { left: 16, top: 16, p: 1, bgcolor: 'background.paper' } }}
      >
        Skip to content
      </Link>
      <SideNav />
      <Box sx={{ flexGrow: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <TopBar />
        <Box
          component="main"
          id="main"
          tabIndex={-1}
          sx={{ flexGrow: 1, width: '100%', maxWidth: 1400, mx: 'auto', px: { xs: 2, md: 4 }, py: 3, outline: 'none' }}
        >
          {content}
        </Box>
        <Box sx={{ pb: { xs: 8, md: 0 } }}>
          <Footer />
        </Box>
      </Box>
      <MobileNav />
    </Box>
  );
}
