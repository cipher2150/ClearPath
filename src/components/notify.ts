import type { AlertColor } from '@mui/material/Alert';
import { create } from 'zustand';

export interface Notice {
  id: number;
  message: string;
  severity: AlertColor;
  action?: { label: string; onClick: () => void };
}

export const useNotice = create<{ notice: Notice | null }>(() => ({ notice: null }));

let seq = 0;

/** Shows one snackbar; a newer notice replaces the current one. */
export function notify(message: string, options: { severity?: AlertColor; action?: Notice['action'] } = {}) {
  useNotice.setState({ notice: { id: ++seq, message, severity: options.severity ?? 'success', action: options.action } });
}

export function dismissNotice() {
  useNotice.setState({ notice: null });
}
