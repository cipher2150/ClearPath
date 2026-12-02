import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Grid from '@mui/material/Grid';
import Slider from '@mui/material/Slider';
import Stack from '@mui/material/Stack';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { STRATEGY_DESCRIPTION, STRATEGY_LABEL } from '../../components/labels';
import { STRATEGIES, type Currency, type Money, type Strategy } from '../../engine/types';
import { formatMoney, formatMoneyCompact } from '../../lib/format';

/** Rounds up to 1, 2 or 5 times a power of ten, so slider steps are whole minor units. */
function niceCeil(value: Money): Money {
  const v = Math.max(value, 10_000);
  const power = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 5, 10].map((m) => m * power).find((n) => n >= v) as number;
}

export default function StrategyControls({
  strategy,
  onStrategyChange,
  extra,
  maxExtra,
  currency,
  onExtraChange,
  onExtraCommit,
}: {
  strategy: Strategy;
  onStrategyChange: (strategy: Strategy) => void;
  extra: Money;
  maxExtra: Money;
  currency: Currency;
  onExtraChange: (value: Money) => void;
  onExtraCommit: (value: Money) => void;
}) {
  const max = niceCeil(Math.max(maxExtra, extra));
  const marks = [0, 0.25, 0.5, 0.75, 1].map((f) => ({ value: max * f, label: formatMoneyCompact(max * f, currency) }));
  return (
    <Card>
      <CardContent>
        <Grid container spacing={4}>
          <Grid size={{ xs: 12, md: 5 }}>
            <Typography id="strategy-label" variant="h4" component="h2" sx={{ mb: 1.5 }}>
              Strategy
            </Typography>
            <ToggleButtonGroup
              exclusive
              fullWidth
              size="small"
              color="primary"
              value={strategy}
              onChange={(_, value: Strategy | null) => value && onStrategyChange(value)}
              aria-labelledby="strategy-label"
            >
              {STRATEGIES.map((s) => (
                <ToggleButton key={s} value={s}>
                  {STRATEGY_LABEL[s]}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
            <Typography variant="body2" sx={{ color: 'text.secondary', mt: 1.5 }}>
              {STRATEGY_DESCRIPTION[strategy]}
            </Typography>
          </Grid>
          <Grid size={{ xs: 12, md: 7 }}>
            <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'baseline', mb: 1.5, gap: 2 }}>
              <Typography id="extra-label" variant="h4" component="h2">
                Extra each month
              </Typography>
              <Typography variant="money" data-testid="extra-value">
                {formatMoney(extra, currency)}
              </Typography>
            </Stack>
            <Box sx={{ px: 1.5 }}>
              <Slider
                value={extra}
                min={0}
                max={max}
                step={max / 100}
                marks={marks}
                onChange={(_, value) => onExtraChange(value as number)}
                onChangeCommitted={(_, value) => onExtraCommit(value as number)}
                getAriaValueText={(value) => formatMoney(value, currency)}
                valueLabelDisplay="auto"
                valueLabelFormat={(value) => formatMoney(value, currency)}
                slotProps={{ input: { 'aria-labelledby': 'extra-label' } }}
              />
            </Box>
          </Grid>
        </Grid>
      </CardContent>
    </Card>
  );
}
