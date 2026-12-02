import { create } from 'zustand';

type DialogName = 'palette' | 'shortcuts' | 'share';

/** App-wide dialogs that can be opened from the toolbar, the menu, the palette or a shortcut. */
export const useDialogs = create<Record<DialogName, boolean>>(() => ({ palette: false, shortcuts: false, share: false }));

export const openDialog = (name: DialogName) => useDialogs.setState({ [name]: true });
export const closeDialog = (name: DialogName) => useDialogs.setState({ [name]: false });
