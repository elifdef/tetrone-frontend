export type MobileEditorPanel = 'settings' | 'layers' | null;

export const toggleMobileEditorPanel = (
  current: MobileEditorPanel,
  requested: Exclude<MobileEditorPanel, null>,
): MobileEditorPanel => current === requested ? null : requested;
