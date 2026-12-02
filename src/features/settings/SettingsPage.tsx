import DeleteForeverIcon from '@mui/icons-material/DeleteForever';
import DownloadIcon from '@mui/icons-material/Download';
import UploadIcon from '@mui/icons-material/Upload';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import Grid from '@mui/material/Grid';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import ConfirmDialog from '../../components/ConfirmDialog';
import { DISCLAIMER } from '../../components/labels';
import MoneyField from '../../components/MoneyField';
import { notify } from '../../components/notify';
import PageHeader from '../../components/PageHeader';
import { YEAR_MONTH_RE } from '../../engine/months';
import { CURRENCIES, type Currency, type Plan } from '../../engine/types';
import { CURRENCY_LABEL } from '../../lib/format';
import { downloadBackup, parseBackup } from '../../store/backup';
import { deleteAllData } from '../../store/persistence';
import { undo, useAppStore, usePlan, type ThemeMode } from '../../store/store';

function PlanSettings({ plan }: { plan: Plan }) {
  const updatePlanFields = useAppStore((s) => s.updatePlanFields);
  return (
    <Card>
      <CardHeader title="Plan" />
      <CardContent>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 4 }}>
            <TextField
              select
              fullWidth
              label="Currency"
              value={plan.currency}
              onChange={(e) => updatePlanFields({ currency: e.target.value as Currency })}
              helperText="Display only. Amounts are never converted."
            >
              {CURRENCIES.map((c) => (
                <MenuItem key={c} value={c}>
                  {CURRENCY_LABEL[c]}
                </MenuItem>
              ))}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <MoneyField
              fullWidth
              label="Monthly budget"
              value={plan.monthlyBudget}
              currency={plan.currency}
              onCommit={(monthlyBudget) => updatePlanFields({ monthlyBudget })}
              helperText="Everything you can put towards debt each month"
            />
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <TextField
              type="month"
              fullWidth
              label="Start month"
              value={plan.startMonth}
              onChange={(e) => {
                if (YEAR_MONTH_RE.test(e.target.value)) updatePlanFields({ startMonth: e.target.value });
              }}
              helperText="The first month of payments"
              slotProps={{ inputLabel: { shrink: true } }}
            />
          </Grid>
        </Grid>
      </CardContent>
    </Card>
  );
}

function DataSettings({ plan }: { plan: Plan | null }) {
  const navigate = useNavigate();
  const replacePlan = useAppStore((s) => s.replacePlan);
  const fileInput = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Plan | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    const result = parseBackup(await file.text());
    if (fileInput.current) fileInput.current.value = '';
    if (result.ok) {
      setImportError(null);
      setPending(result.plan);
    } else setImportError(result.error);
  };

  return (
    <Card>
      <CardHeader title="Your data" subheader="Stored only in this browser (IndexedDB). Export a backup to move it or keep it safe." />
      <CardContent>
        <Stack spacing={2}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <Button variant="outlined" startIcon={<DownloadIcon />} disabled={!plan} onClick={() => plan && downloadBackup(plan)}>
              Export backup
            </Button>
            <Button variant="outlined" startIcon={<UploadIcon />} onClick={() => fileInput.current?.click()}>
              Import backup
            </Button>
            <Button variant="outlined" color="error" startIcon={<DeleteForeverIcon />} onClick={() => setConfirmDelete(true)}>
              Delete all data
            </Button>
          </Stack>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            hidden
            aria-label="Backup file"
            data-testid="backup-file"
            onChange={(e) => void onFile(e.target.files?.[0])}
          />
          {importError && (
            <Alert severity="error" onClose={() => setImportError(null)}>
              {importError} Your current data was not changed.
            </Alert>
          )}
        </Stack>
      </CardContent>
      <ConfirmDialog
        open={pending !== null}
        title="Replace your plan with this backup?"
        confirmLabel="Replace"
        onConfirm={() => {
          if (!pending) return;
          replacePlan(pending);
          notify('Backup imported', plan ? { action: { label: 'Undo', onClick: undo } } : {});
        }}
        onClose={() => setPending(null)}
      >
        {plan
          ? `The backup has ${pending?.debts.length ?? 0} debts and ${pending?.scenarios.length ?? 0} scenarios. It replaces what is in this browser now; you can undo right after.`
          : `The backup has ${pending?.debts.length ?? 0} debts and ${pending?.scenarios.length ?? 0} scenarios.`}
      </ConfirmDialog>
      <ConfirmDialog
        open={confirmDelete}
        title="Delete all data?"
        confirmLabel="Delete everything"
        destructive
        onConfirm={async () => {
          await deleteAllData();
          notify('All data deleted from this browser', { severity: 'info' });
          navigate('/');
        }}
        onClose={() => setConfirmDelete(false)}
      >
        This removes your debts, scenarios and preferences from this browser. It can&rsquo;t be undone, so export a backup first if you
        might want them later.
      </ConfirmDialog>
    </Card>
  );
}

export default function SettingsPage() {
  const plan = usePlan();
  const themeMode = useAppStore((s) => s.themeMode);
  const setThemeMode = useAppStore((s) => s.setThemeMode);

  return (
    <Stack spacing={3}>
      <PageHeader title="Settings" />
      {plan && <PlanSettings plan={plan} />}
      <Card>
        <CardHeader title="Appearance" />
        <CardContent>
          <Typography id="theme-label" variant="body2" sx={{ mb: 1 }}>
            Theme
          </Typography>
          <ToggleButtonGroup
            exclusive
            color="primary"
            value={themeMode}
            onChange={(_, value: ThemeMode | null) => value && setThemeMode(value)}
            aria-labelledby="theme-label"
          >
            <ToggleButton value="system">System</ToggleButton>
            <ToggleButton value="light">Light</ToggleButton>
            <ToggleButton value="dark">Dark</ToggleButton>
          </ToggleButtonGroup>
        </CardContent>
      </Card>
      <DataSettings plan={plan} />
      <Card>
        <CardHeader title="About and privacy" />
        <CardContent>
          <Stack spacing={1.5}>
            <Typography>
              ClearPath runs entirely in your browser. There is no account, no server, no analytics and no third-party request of any
              kind: the font is bundled with the app and a Content-Security-Policy blocks every other origin. Your plan is saved in this
              browser&rsquo;s IndexedDB and works offline.
            </Typography>
            <Typography>
              Calculations assume monthly compounding and fixed rates. Credit cards usually compound daily, so real interest can be a
              little higher.
            </Typography>
            <Alert severity="info">{DISCLAIMER}</Alert>
          </Stack>
        </CardContent>
      </Card>
    </Stack>
  );
}
