import { describe, expect, it } from 'vitest';
import { getFolderVisibility, getNextFolderVisibility } from '../utils/folderVisibility';

describe('folder visibility', () => {
  it('defaults new folders to visible', () => {
    expect(getFolderVisibility(undefined)).toBe(true);
  });

  it('restores an explicitly stored visibility value', () => {
    expect(getFolderVisibility(false)).toBe(false);
    expect(getFolderVisibility(true)).toBe(true);
  });

  it('alternates folder visibility on every click', () => {
    const hidden = getNextFolderVisibility(true);
    const visible = getNextFolderVisibility(hidden);
    expect(hidden).toBe(false);
    expect(visible).toBe(true);
  });
});
