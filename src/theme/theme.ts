import { createTheme, useColorScheme } from '@mui/material/styles';

/** Mid-tone colors that read on both light and dark surfaces; debts cycle through them. */
export const DEBT_COLORS = ['#0D9488', '#7C3AED', '#DB2777', '#CA8A04', '#2563EB', '#EA580C', '#16A34A', '#64748B'];
export const debtColor = (index: number) => DEBT_COLORS[index % DEBT_COLORS.length];

const tabularNums = { fontVariantNumeric: 'tabular-nums' } as const;

const light = {
  primary: { main: '#0F766E' },
  secondary: { main: '#4F46E5' },
  principal: { main: '#2563EB' },
  interest: { main: '#C2410C' },
  background: { default: '#F6F8F8', paper: '#FFFFFF' },
};

const dark = {
  primary: { main: '#2DD4BF' },
  secondary: { main: '#A5B4FC' },
  principal: { main: '#60A5FA' },
  interest: { main: '#FB923C' },
  background: { default: '#0B1416', paper: '#111C1F' },
};

// CardHeader types its title slot as a span; it renders as an h2 so cards appear in the document outline.
const cardTitle = { variant: 'h4', component: 'h2' } as { variant: 'h4' };

export const theme = createTheme({
  cssVariables: { colorSchemeSelector: 'class' },
  colorSchemes: { light: { palette: light }, dark: { palette: dark } },
  spacing: 8,
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: '"Inter Variable", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    h1: { fontSize: '2.25rem', fontWeight: 700, letterSpacing: '-0.02em' },
    h2: { fontSize: '1.75rem', fontWeight: 700, letterSpacing: '-0.01em' },
    h3: { fontSize: '1.375rem', fontWeight: 650 },
    h4: { fontSize: '1.125rem', fontWeight: 650 },
    h5: { fontSize: '1rem', fontWeight: 650 },
    h6: { fontSize: '0.9375rem', fontWeight: 650 },
    button: { textTransform: 'none', fontWeight: 600 },
    money: { ...tabularNums, fontWeight: 600 },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: { WebkitFontSmoothing: 'antialiased' },
        'a:focus-visible, [tabindex]:focus-visible': { outline: '2px solid currentColor', outlineOffset: 2 },
        '@media (prefers-reduced-motion: reduce)': {
          '*, *::before, *::after': {
            animationDuration: '0.01ms !important',
            transitionDuration: '0.01ms !important',
            scrollBehavior: 'auto !important',
          },
        },
      },
    },
    MuiButtonBase: {
      styleOverrides: {
        root: ({ theme }) => ({
          '&.Mui-focusVisible': { outline: `2px solid ${theme.vars.palette.primary.main}`, outlineOffset: 2 },
        }),
      },
    },
    MuiButton: { defaultProps: { disableElevation: true } },
    MuiLink: { defaultProps: { underline: 'always' } },
    MuiAppBar: {
      defaultProps: { elevation: 0, color: 'inherit' },
      styleOverrides: { root: ({ theme }) => ({ borderBottom: `1px solid ${theme.vars.palette.divider}` }) },
    },
    MuiCard: {
      defaultProps: { variant: 'outlined' },
      variants: [
        {
          props: { variant: 'stat' },
          style: ({ theme }) => ({
            padding: theme.spacing(2),
            height: '100%',
            border: `1px solid ${theme.vars.palette.divider}`,
            borderTop: `3px solid ${theme.vars.palette.primary.main}`,
            '& .MuiTypography-money': { fontSize: '1.5rem', lineHeight: 1.35 },
          }),
        },
      ],
    },
    MuiCardHeader: {
      defaultProps: { slotProps: { title: cardTitle } },
      styleOverrides: { root: { paddingBottom: 0 }, action: { alignSelf: 'center', margin: 0 } },
    },
    MuiTypography: { defaultProps: { variantMapping: { money: 'span' } } },
    MuiTableCell: {
      styleOverrides: {
        root: { variants: [{ props: { align: 'right' }, style: tabularNums }] },
        head: { fontWeight: 600 },
      },
    },
    // Five bottom-navigation items must fit a 320 px phone.
    MuiBottomNavigationAction: { styleOverrides: { root: { minWidth: 0, paddingInline: 4 } } },
    MuiToggleButton: { styleOverrides: { root: { textTransform: 'none', fontWeight: 600 } } },
    MuiAlert: { styleOverrides: { root: { alignItems: 'center' } } },
    MuiDataGrid: {
      styleOverrides: {
        root: { '--DataGrid-containerBackground': 'transparent' },
        cell: ({ theme }) => ({
          ...tabularNums,
          '&.cell--invalid, & .Mui-error': {
            backgroundColor: `rgba(${theme.vars.palette.error.mainChannel} / 0.12)`,
            color: theme.vars.palette.error.main,
            outline: `2px solid ${theme.vars.palette.error.main}`,
            outlineOffset: -2,
          },
        }),
      },
    },
  },
});

/** Resolved palette colors (hex) for the active scheme, for chart series. */
export function useChartPalette() {
  const { colorScheme } = useColorScheme();
  const p = colorScheme === 'dark' ? dark : light;
  return { principal: p.principal.main, interest: p.interest.main, primary: p.primary.main, secondary: p.secondary.main };
}
