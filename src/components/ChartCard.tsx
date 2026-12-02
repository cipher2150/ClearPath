import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import FormControlLabel from '@mui/material/FormControlLabel';
import Switch from '@mui/material/Switch';
import { useState, type ReactNode } from 'react';

/** A chart with a "View as table" switch, so every chart has an accessible text equivalent. */
export default function ChartCard({
  title,
  subheader,
  chart,
  table,
}: {
  title: string;
  subheader?: string;
  chart: ReactNode;
  table: ReactNode;
}) {
  const [asTable, setAsTable] = useState(false);
  return (
    <Card sx={{ height: '100%' }}>
      <CardHeader
        title={title}
        subheader={subheader}
        action={
          <FormControlLabel
            control={<Switch checked={asTable} onChange={(e) => setAsTable(e.target.checked)} />}
            label="View as table"
          />
        }
        sx={{ flexWrap: 'wrap', gap: 1 }}
      />
      <CardContent>{asTable ? table : chart}</CardContent>
    </Card>
  );
}
