import AddIcon from '@mui/icons-material/Add';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardHeader from '@mui/material/CardHeader';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Grid from '@mui/material/Grid';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { useState } from 'react';
import ConfirmDialog from '../../components/ConfirmDialog';
import { STRATEGY_LABEL } from '../../components/labels';
import { notify } from '../../components/notify';
import PageHeader from '../../components/PageHeader';
import { usePlanContext } from '../../components/planContext';
import type { Currency, Scenario } from '../../engine/types';
import { formatMoney } from '../../lib/format';
import { nameSchema } from '../../store/schema';
import { activeScenarioOf, undo, useAppStore } from '../../store/store';
import ScenarioCompare from './ScenarioCompare';
import ScenarioEditor from './ScenarioEditor';

function summary(s: Scenario, currency: Currency): string {
  const parts = [STRATEGY_LABEL[s.strategy]];
  if (s.extraMonthly) parts.push(`+${formatMoney(s.extraMonthly, currency)}/mo`);
  if (s.lumpSums.length) parts.push(`${s.lumpSums.length} lump sum${s.lumpSums.length > 1 ? 's' : ''}`);
  if (s.refinances.length) parts.push(`${s.refinances.length} refinance${s.refinances.length > 1 ? 's' : ''}`);
  return parts.join(' · ');
}

function RenameDialog({ scenario, onClose }: { scenario: Scenario; onClose: () => void }) {
  const updateScenario = useAppStore((s) => s.updateScenario);
  const [name, setName] = useState(scenario.name);
  const check = nameSchema.safeParse(name);
  const save = () => {
    if (!check.success) return;
    updateScenario(scenario.id, { name: check.data });
    onClose();
  };
  return (
    <Dialog open onClose={onClose} aria-labelledby="rename-title" fullWidth maxWidth="xs">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <DialogTitle id="rename-title">Rename scenario</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            label="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={!check.success}
            helperText={check.success ? ' ' : check.error.issues[0].message}
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={!check.success}>
            Save
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export default function ScenariosPage() {
  const plan = usePlanContext();
  const { addScenario, duplicateScenario, deleteScenario, setActiveScenario } = useAppStore.getState();
  const [selectedId, setSelectedId] = useState(plan.activeScenarioId);
  const [menu, setMenu] = useState<{ anchor: HTMLElement; scenario: Scenario } | null>(null);
  const [renaming, setRenaming] = useState<Scenario | null>(null);
  const [deleting, setDeleting] = useState<Scenario | null>(null);
  const selected = plan.scenarios.find((s) => s.id === selectedId) ?? activeScenarioOf(plan);
  const onlyOne = plan.scenarios.length === 1;

  const act = (fn: (s: Scenario) => void) => () => {
    if (menu) fn(menu.scenario);
    setMenu(null);
  };

  return (
    <Stack spacing={3}>
      <PageHeader
        title="Scenarios"
        subtitle="Try what-ifs side by side. The active scenario drives the dashboard and schedule."
        actions={
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => {
              setSelectedId(addScenario());
              notify('New scenario created from the active one');
            }}
          >
            New from current
          </Button>
        }
      />
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 4 }}>
          <Card>
            <CardHeader title="Your scenarios" />
            <List aria-label="Scenarios">
              {plan.scenarios.map((s) => {
                const active = s.id === plan.activeScenarioId;
                return (
                  <ListItem
                    key={s.id}
                    disablePadding
                    secondaryAction={
                      <IconButton
                        edge="end"
                        aria-label={`Actions for ${s.name}`}
                        aria-haspopup="menu"
                        onClick={(e) => setMenu({ anchor: e.currentTarget, scenario: s })}
                      >
                        <MoreVertIcon />
                      </IconButton>
                    }
                  >
                    <ListItemButton selected={s.id === selected.id} onClick={() => setSelectedId(s.id)} sx={{ gap: 1 }}>
                      <ListItemText primary={s.name} secondary={summary(s, plan.currency)} />
                      {active && <Chip size="small" color="primary" label="Active" />}
                    </ListItemButton>
                  </ListItem>
                );
              })}
            </List>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, md: 8 }}>
          <ScenarioEditor plan={plan} scenario={selected} />
        </Grid>
      </Grid>
      {plan.scenarios.length > 1 ? (
        <ScenarioCompare plan={plan} />
      ) : (
        <Card>
          <CardHeader title="Compare scenarios" subheader="Create a second scenario to compare two plans side by side." />
        </Card>
      )}

      <Menu anchorEl={menu?.anchor} open={menu !== null} onClose={() => setMenu(null)}>
        <MenuItem disabled={menu?.scenario.id === plan.activeScenarioId} onClick={act((s) => setActiveScenario(s.id))}>
          Set active
        </MenuItem>
        <MenuItem onClick={act(setRenaming)}>Rename</MenuItem>
        <MenuItem onClick={act((s) => setSelectedId(duplicateScenario(s.id)))}>Duplicate</MenuItem>
        <MenuItem disabled={onlyOne} onClick={act(setDeleting)}>
          {onlyOne ? 'Delete (keep at least one)' : 'Delete'}
        </MenuItem>
      </Menu>
      {renaming && <RenameDialog scenario={renaming} onClose={() => setRenaming(null)} />}
      <ConfirmDialog
        open={deleting !== null}
        title={`Delete “${deleting?.name ?? ''}”?`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (!deleting) return;
          deleteScenario(deleting.id);
          notify(`Deleted ${deleting.name}`, { severity: 'info', action: { label: 'Undo', onClick: undo } });
        }}
        onClose={() => setDeleting(null)}
      >
        Its strategy, extra payments, lump sums and refinances will be removed.
      </ConfirmDialog>
    </Stack>
  );
}
