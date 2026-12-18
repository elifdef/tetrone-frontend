export const getFolderVisibility = (storedValue: boolean | undefined): boolean =>
  storedValue ?? true;

export const getNextFolderVisibility = (currentValue: boolean): boolean => !currentValue;
