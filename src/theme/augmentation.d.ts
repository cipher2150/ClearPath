import type { CSSProperties } from 'react';
import type {} from '@mui/x-data-grid/themeAugmentation';
import type {} from '@mui/x-charts/themeAugmentation';

declare module '@mui/material/styles' {
  interface Palette {
    principal: Palette['primary'];
    interest: Palette['primary'];
  }
  interface PaletteOptions {
    principal?: PaletteOptions['primary'];
    interest?: PaletteOptions['primary'];
  }
  interface TypographyVariants {
    money: CSSProperties;
  }
  interface TypographyVariantsOptions {
    money?: CSSProperties;
  }
}

declare module '@mui/material/Typography' {
  interface TypographyPropsVariantOverrides {
    money: true;
  }
}

// Card is a Paper, so the "stat" Card variant is declared on Paper's variant union.
declare module '@mui/material/Paper' {
  interface PaperPropsVariantOverrides {
    stat: true;
  }
}
