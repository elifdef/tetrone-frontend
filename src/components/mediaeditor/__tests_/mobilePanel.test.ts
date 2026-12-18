import { describe, expect, it } from 'vitest';
import { toggleMobileEditorPanel } from '../utils/mobilePanel';

describe('mobile editor panel state', () => {
  it('opens the requested panel', () => {
    expect(toggleMobileEditorPanel(null, 'settings')).toBe('settings');
    expect(toggleMobileEditorPanel(null, 'layers')).toBe('layers');
  });

  it('closes the active panel when the same tab is tapped again', () => {
    expect(toggleMobileEditorPanel('settings', 'settings')).toBeNull();
    expect(toggleMobileEditorPanel('layers', 'layers')).toBeNull();
  });

  it('switches directly between settings and layers', () => {
    expect(toggleMobileEditorPanel('settings', 'layers')).toBe('layers');
    expect(toggleMobileEditorPanel('layers', 'settings')).toBe('settings');
  });
});
