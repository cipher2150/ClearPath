import Dialog from '@mui/material/Dialog';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import { useColorScheme } from '@mui/material/styles';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { closeDialog, openDialog, useDialogs } from '../../components/dialogs';
import { STRATEGY_LABEL } from '../../components/labels';
import { notify } from '../../components/notify';
import { STRATEGIES } from '../../engine/types';
import { downloadBackup } from '../../store/backup';
import { redo, undo, useAppStore, usePlan } from '../../store/store';

interface Command {
  id: string;
  group: string;
  label: string;
  run: () => void;
}

const PAGES = [
  ['/', 'Home'],
  ['/dashboard', 'Dashboard'],
  ['/debts', 'Debts'],
  ['/schedule', 'Schedule'],
  ['/scenarios', 'Scenarios'],
  ['/settings', 'Settings'],
  ['/setup', 'Setup wizard'],
] as const;

function useCommands(): Command[] {
  const navigate = useNavigate();
  const plan = usePlan();
  const { colorScheme } = useColorScheme();
  const { setStrategy, setThemeMode, loadSample } = useAppStore.getState();

  return useMemo(() => {
    const commands: Command[] = PAGES.map(([to, label]) => ({
      id: `go:${to}`,
      group: 'Go to',
      label,
      run: () => navigate(to),
    }));
    commands.push({ id: 'add-debt', group: 'Plan', label: 'Add a debt', run: () => navigate('/debts?add=1') });
    if (plan) {
      for (const s of STRATEGIES) {
        commands.push({ id: `strategy:${s}`, group: 'Plan', label: `Switch strategy to ${STRATEGY_LABEL[s]}`, run: () => setStrategy(s) });
      }
    }
    commands.push(
      {
        id: 'load-sample',
        group: 'Plan',
        label: 'Load sample data',
        run: () => {
          loadSample();
          navigate('/dashboard');
          notify('Sample data loaded', plan ? { action: { label: 'Undo', onClick: undo } } : {});
        },
      },
      { id: 'undo', group: 'Edit', label: 'Undo', run: undo },
      { id: 'redo', group: 'Edit', label: 'Redo', run: redo },
      {
        id: 'theme',
        group: 'App',
        label: `Switch to ${colorScheme === 'dark' ? 'light' : 'dark'} theme`,
        run: () => setThemeMode(colorScheme === 'dark' ? 'light' : 'dark'),
      },
      { id: 'shortcuts', group: 'App', label: 'Keyboard shortcuts', run: () => openDialog('shortcuts') },
    );
    if (plan) {
      commands.push(
        { id: 'export', group: 'Data', label: 'Export backup', run: () => downloadBackup(plan) },
        { id: 'share', group: 'Data', label: 'Share a read-only link', run: () => openDialog('share') },
      );
    }
    return commands;
  }, [navigate, plan, colorScheme, setStrategy, setThemeMode, loadSample]);
}

function Palette({ onClose }: { onClose: () => void }) {
  const commands = useCommands();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const matches = commands.filter((c) => `${c.group} ${c.label}`.toLowerCase().includes(query.trim().toLowerCase()));
  const current = Math.min(active, matches.length - 1);

  const run = (command: Command) => {
    onClose();
    command.run();
  };

  return (
    <>
      <TextField
        autoFocus
        fullWidth
        placeholder="Type a command or page"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            const step = e.key === 'ArrowDown' ? 1 : -1;
            setActive((current + step + matches.length) % Math.max(matches.length, 1));
          } else if (e.key === 'Enter' && matches[current]) {
            e.preventDefault();
            run(matches[current]);
          }
        }}
        slotProps={{
          htmlInput: {
            role: 'combobox',
            'aria-label': 'Search commands',
            'aria-expanded': true,
            'aria-controls': 'palette-list',
            'aria-activedescendant': matches[current] ? `palette-${matches[current].id}` : undefined,
            'aria-autocomplete': 'list',
          },
        }}
        sx={{ p: 2, pb: 1 }}
      />
      <List id="palette-list" role="listbox" aria-label="Commands" sx={{ maxHeight: 400, overflow: 'auto', pt: 0 }}>
        {matches.map((command, i) => (
          <ListItemButton
            key={command.id}
            id={`palette-${command.id}`}
            role="option"
            aria-selected={i === current}
            selected={i === current}
            tabIndex={-1}
            onMouseMove={() => setActive(i)}
            onClick={() => run(command)}
          >
            <ListItemText primary={command.label} secondary={command.group} />
          </ListItemButton>
        ))}
      </List>
      {matches.length === 0 && <Typography sx={{ px: 3, pb: 3 }}>No matching commands</Typography>}
    </>
  );
}

export default function CommandPalette() {
  const open = useDialogs((s) => s.palette);
  const close = () => closeDialog('palette');
  return (
    <Dialog
      open={open}
      onClose={close}
      fullWidth
      maxWidth="sm"
      aria-label="Command palette"
      sx={{ '& .MuiDialog-container': { alignItems: 'flex-start' } }}
    >
      {open && <Palette onClose={close} />}
    </Dialog>
  );
}
