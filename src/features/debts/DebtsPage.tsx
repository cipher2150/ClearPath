import AddIcon from '@mui/icons-material/Add';
import CreditCardIcon from '@mui/icons-material/CreditCard';
import DeleteIcon from '@mui/icons-material/DeleteOutlined';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import {
  DataGrid,
  GridActionsCellItem,
  GridEditInputCell,
  type GridColDef,
  type GridRenderEditCellParams,
} from '@mui/x-data-grid';
import { useMemo } from 'react';
import { useSearchParams } from 'react-router';
import type { z } from 'zod';
import EmptyState from '../../components/EmptyState';
import { KIND_LABEL, STRATEGY_LABEL } from '../../components/labels';
import { notify } from '../../components/notify';
import PageHeader from '../../components/PageHeader';
import { usePlanContext } from '../../components/planContext';
import { DEBT_KINDS, type Currency, type Debt } from '../../engine/types';
import { formatMoney, formatPercent, parseMoney, parsePercent, toMoneyInput } from '../../lib/format';
import { aprTextSchema, debtSchema, nameSchema, positiveMoneyTextSchema } from '../../store/schema';
import { activeScenarioOf, undo, useAppStore } from '../../store/store';
import AddDebtDialog from './AddDebtDialog';
import CustomOrderList from './CustomOrderList';

/**
 * Checks the typed text with the same zod rule the forms use and shows the message on the cell.
 * Validation is synchronous on purpose: DataGrid drops an Enter that arrives while async
 * preProcessEditCellProps is still running. processRowUpdate rejects invalid rows.
 */
function ValidatedEditCell({ schema, ...params }: GridRenderEditCellParams & { schema: z.ZodType }) {
  const result = schema.safeParse(params.value ?? '');
  const message = result.success ? '' : result.error.issues[0].message;
  return (
    <Tooltip open={Boolean(message)} title={message} placement="bottom-start" arrow>
      <GridEditInputCell {...params} error={Boolean(message)} />
    </Tooltip>
  );
}

const editableWith = (schema: z.ZodType) =>
  ({ editable: true, renderEditCell: (p: GridRenderEditCellParams) => <ValidatedEditCell {...p} schema={schema} /> }) as const;

/** Amount cells edit as text ("85,000.50") but sort and save as minor units. */
function moneyColumn(field: 'balance' | 'minPayment', headerName: string, currency: Currency): GridColDef<Debt> {
  return {
    ...editableWith(positiveMoneyTextSchema),
    field,
    headerName,
    width: 160,
    align: 'right',
    headerAlign: 'right',
    valueGetter: (value: number) => toMoneyInput(value),
    valueFormatter: (value: string) => formatMoney(parseMoney(value) ?? 0, currency),
    valueSetter: (value: string, row) => ({ ...row, [field]: parseMoney(value) ?? Number.NaN }),
    sortComparator: (a: string, b: string) => (parseMoney(a) ?? 0) - (parseMoney(b) ?? 0),
  };
}

function buildColumns(currency: Currency, onDelete: (debt: Debt) => void): GridColDef<Debt>[] {
  return [
    { ...editableWith(nameSchema), field: 'name', headerName: 'Name', flex: 1, minWidth: 160 },
    {
      field: 'kind',
      headerName: 'Type',
      type: 'singleSelect',
      editable: true,
      width: 160,
      valueOptions: DEBT_KINDS.map((k) => ({ value: k, label: KIND_LABEL[k] })),
    },
    moneyColumn('balance', 'Balance', currency),
    {
      ...editableWith(aprTextSchema),
      field: 'apr',
      headerName: 'APR',
      width: 110,
      align: 'right',
      headerAlign: 'right',
      valueGetter: (value: number) => String(value),
      valueFormatter: (value: string) => formatPercent(parsePercent(value) ?? 0),
      valueSetter: (value: string, row) => ({ ...row, apr: parsePercent(value) ?? Number.NaN }),
      sortComparator: (a: string, b: string) => (parsePercent(a) ?? 0) - (parsePercent(b) ?? 0),
    },
    moneyColumn('minPayment', 'Minimum payment', currency),
    {
      field: 'actions',
      type: 'actions',
      headerName: 'Actions',
      width: 90,
      getActions: ({ row }) => [
        <GridActionsCellItem key="delete" icon={<DeleteIcon />} label={`Delete ${row.name}`} onClick={() => onDelete(row)} />,
      ],
    },
  ];
}

export default function DebtsPage() {
  const plan = usePlanContext();
  const { updateDebt, removeDebt, setCustomOrder } = useAppStore.getState();
  const [params, setParams] = useSearchParams();
  const scenario = activeScenarioOf(plan);

  const columns = useMemo(
    () =>
      buildColumns(plan.currency, (debt) => {
        removeDebt(debt.id);
        notify(`Deleted ${debt.name}`, { severity: 'info', action: { label: 'Undo', onClick: undo } });
      }),
    [plan.currency, removeDebt],
  );

  const processRowUpdate = (row: Debt, previous: Debt) => {
    const parsed = debtSchema.safeParse(row);
    if (!parsed.success) throw new Error("That value isn't valid, so it wasn't saved. The cell shows what to fix.");
    const { id, ...patch } = parsed.data;
    if (JSON.stringify(parsed.data) !== JSON.stringify(previous)) updateDebt(id, patch);
    return parsed.data;
  };

  const openAdd = () => setParams({ add: '1' });

  return (
    <Stack spacing={3}>
      <PageHeader
        title="Debts"
        subtitle="Double-click a cell, or select it and press Enter, to edit. Changes save automatically."
        actions={
          <Button variant="contained" startIcon={<AddIcon />} onClick={openAdd}>
            Add debt
          </Button>
        }
      />
      {plan.debts.length === 0 ? (
        <EmptyState
          icon={<CreditCardIcon fontSize="inherit" />}
          title="No debts yet"
          description="Add each loan or card with its balance, interest rate and minimum payment."
          actions={
            <Button variant="contained" onClick={openAdd}>
              Add a debt
            </Button>
          }
        />
      ) : (
        <Card>
          <DataGrid
            rows={plan.debts}
            columns={columns}
            autoHeight
            hideFooter
            disableRowSelectionOnClick
            label="Debts"
            processRowUpdate={processRowUpdate}
            onProcessRowUpdateError={(error: Error) => notify(error.message, { severity: 'error' })}
            sx={{ border: 0 }}
          />
        </Card>
      )}
      {scenario.strategy === 'custom' ? (
        <CustomOrderList debts={plan.debts} order={scenario.customOrder} currency={plan.currency} onChange={setCustomOrder} />
      ) : (
        <Alert severity="info">
          Extra payments follow the {STRATEGY_LABEL[scenario.strategy]} order. Pick Custom on the dashboard to choose your own
          order here.
        </Alert>
      )}
      <AddDebtDialog open={params.get('add') === '1'} onClose={() => setParams({}, { replace: true })} currency={plan.currency} />
    </Stack>
  );
}
