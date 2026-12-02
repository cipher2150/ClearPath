import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Toolbar from '@mui/material/Toolbar';
import type { ReactNode } from 'react';
import Brand from './Brand';
import Footer from './Footer';

/** Pages outside the app shell: landing, setup, shared plans. */
export default function StandaloneLayout({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <Box sx={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <Box component="header" sx={{ borderBottom: 1, borderColor: 'divider' }}>
        <Container maxWidth="lg">
          <Toolbar disableGutters sx={{ gap: 1, justifyContent: 'space-between' }}>
            <Brand />
            {actions}
          </Toolbar>
        </Container>
      </Box>
      <Container component="main" id="main" maxWidth="lg" sx={{ flexGrow: 1, py: { xs: 3, md: 6 } }}>
        {children}
      </Container>
      <Footer />
    </Box>
  );
}
