import { useEffect } from 'react';
import { openDialog, useDialogs } from '../../components/dialogs';
import { isTextEntry } from '../../components/keys';
import { redo, undo } from '../../store/store';

/** Cmd/Ctrl+K palette, Cmd/Ctrl+Z undo, Cmd/Ctrl+Shift+Z redo, "?" shortcuts help. */
export function useGlobalShortcuts() {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();
      if (mod && key === 'k') {
        event.preventDefault();
        useDialogs.setState((s) => ({ palette: !s.palette }));
        return;
      }
      if (isTextEntry(event.target)) return;
      if (mod && key === 'z') {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      if (!mod && event.key === '?') {
        event.preventDefault();
        openDialog('shortcuts');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
