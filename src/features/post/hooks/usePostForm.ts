import {
    useState,
    useCallback,
    type ChangeEvent,
    type DragEvent,
    type ClipboardEvent,
    type Dispatch,
    type SetStateAction,
} from 'react';
import { useTranslation } from 'react-i18next';
import { notifyError } from '@common/Notify';
import { MAX_FILE_SIZE_KB } from '@/config';
import { getMediaCategory, isForbiddenFile, isImageFile } from '@utils/fileTypes';

export type MediaFlagType = 'is_spoiler' | 'is_nsfw';

export interface AttachedFileMeta {
    custom_title?: string;
    custom_cover?: File | null;
    is_spoiler?: boolean;
    is_nsfw?: boolean;
}

export type PostFormFile = File & AttachedFileMeta;

export interface PostMediaPreviewItem {
    url: string;
    type: string;
    name: string;
    size: number;
    custom_title: string;
    custom_cover: File | null;
    custom_cover_url: string;
    is_spoiler: boolean;
    is_nsfw: boolean;
}

export interface PendingMediaSetupItem {
    index: number;
    category: 'audio' | 'video';
    originalName: string;
    defaultTitle: string;
    size: number;
}

export interface MediaMetaPatch {
    custom_title?: string;
    custom_cover?: File | null;
}

export type FileSelectInput =
    | ChangeEvent<HTMLInputElement>
    | FileList
    | File[]
    | {
          target?: { files?: FileList | File[] | null; value?: string } | null;
          files?: FileList | File[] | null;
      }
    | null
    | undefined;

export interface UsePostFormReturn {
    files: PostFormFile[];
    setFiles: Dispatch<SetStateAction<PostFormFile[]>>;
    previews: PostMediaPreviewItem[];
    setPreviews: Dispatch<SetStateAction<PostMediaPreviewItem[]>>;
    isDragging: boolean;
    pendingMediaSetup: PendingMediaSetupItem[];
    applyPendingMediaSetup: (updatesByIndex: Record<string | number, MediaMetaPatch> | null | undefined) => void;
    dismissPendingMediaSetup: () => void;
    updateMediaMeta: (indexToUpdate: number, patch: MediaMetaPatch) => void;
    handleDragOver: (e: DragEvent<HTMLElement>) => void;
    handleDragLeave: (e: DragEvent<HTMLElement>) => void;
    handleDrop: (e: DragEvent<HTMLElement>) => void;
    handleFileSelect: (input: FileSelectInput) => void;
    handlePaste: (e: ClipboardEvent<HTMLElement>) => void;
    removeFile: (indexToRemove: number | string) => void;
    replaceFile: (indexToReplace: number | null, newFile: PostFormFile) => void;
    clearFiles: () => void;
}

const stripExtension = (filename = ''): string => {
    const idx = filename.lastIndexOf('.');
    return idx > 0 ? filename.slice(0, idx) : filename;
};

const revokeBlobUrl = (url?: string): void => {
    if (url && url.startsWith('blob:')) {
        URL.revokeObjectURL(url);
    }
};

export const usePostForm = (initialFilesCount = 0): UsePostFormReturn => {
    const { t } = useTranslation();
    const [files, setFiles] = useState<PostFormFile[]>([]);
    const [previews, setPreviews] = useState<PostMediaPreviewItem[]>([]);
    const [isDragging, setIsDragging] = useState<boolean>(false);
    const [pendingMediaSetup, setPendingMediaSetup] = useState<PendingMediaSetupItem[]>([]);

    const addFiles = useCallback(
        (filesList: FileList | File[] | null | undefined) => {
            if (!filesList || filesList.length === 0) return;

            const validFiles: PostFormFile[] = [];
            let hasOversized = false;
            let hasForbidden = false;

            Array.from(filesList).forEach((file) => {
                if (!file) return;

                if (isForbiddenFile(file)) {
                    hasForbidden = true;
                    return;
                }

                const isImage = isImageFile(file);
                const maxSize = isImage ? 10 * 1024 * 1024 : MAX_FILE_SIZE_KB * 1024;

                if (file.size > maxSize) {
                    hasOversized = true;
                } else {
                    validFiles.push(file);
                }
            });

            if (hasForbidden) {
                notifyError(t('error.not_allowed_types'));
            }

            if (hasOversized) {
                notifyError(t('error.file_too_large', { size: MAX_FILE_SIZE_KB / 1024 }));
            }

            if (initialFilesCount + files.length + validFiles.length > 10) {
                notifyError(t('error.max_files'));
                return;
            }

            if (validFiles.length === 0) return;

            const startIndex = files.length;
            const setupBatch: PendingMediaSetupItem[] = [];

            const newPreviews: PostMediaPreviewItem[] = validFiles.map((f, idx) => {
                let fileUrl = '';
                try {
                    fileUrl = URL.createObjectURL(f);
                } catch (e) {
                    console.error('URL creation error', e);
                }

                const category = getMediaCategory(f);
                if (category === 'audio' || category === 'video') {
                    setupBatch.push({
                        index: startIndex + idx,
                        category,
                        originalName: f.name || (category === 'video' ? 'video' : 'audio'),
                        defaultTitle: stripExtension(f.name || ''),
                        size: f.size || 0,
                    });
                }

                return {
                    url: fileUrl,
                    type: f.type || '',
                    name: f.name || 'Pasted_Image.png',
                    size: f.size || 0,
                    custom_title: '',
                    custom_cover: null,
                    custom_cover_url: '',
                    is_spoiler: false,
                    is_nsfw: false,
                };
            });

            setFiles((prev) => [...prev, ...validFiles]);
            setPreviews((prev) => [...prev, ...newPreviews]);

            if (setupBatch.length > 0) {
                setPendingMediaSetup(setupBatch);
            }
        },
        [initialFilesCount, files.length, t]
    );

    const handleDragOver = useCallback((e: DragEvent<HTMLElement>) => {
        e.preventDefault();
        setIsDragging(true);
    }, []);

    const handleDragLeave = useCallback((e: DragEvent<HTMLElement>) => {
        e.preventDefault();
        setIsDragging(false);
    }, []);

    const handleDrop = useCallback(
        (e: DragEvent<HTMLElement>) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(false);
            if (e.dataTransfer?.files) {
                addFiles(e.dataTransfer.files);
            }
        },
        [addFiles]
    );

    const handleFileSelect = useCallback(
        (input: FileSelectInput) => {
            if (!input) return;

            if (input instanceof FileList || Array.isArray(input)) {
                addFiles(input);
            } else if ('target' in input && input.target && input.target.files) {
                addFiles(input.target.files);
                input.target.value = '';
            } else if ('files' in input && input.files) {
                addFiles(input.files);
            }
        },
        [addFiles]
    );

    const handlePaste = useCallback(
        (e: ClipboardEvent<HTMLElement>) => {
            const items = e.clipboardData?.items;
            if (!items) return;

            const pastedFiles: File[] = [];
            for (let i = 0; i < items.length; i++) {
                if (items[i].kind === 'file') {
                    const file = items[i].getAsFile();
                    if (file) pastedFiles.push(file);
                }
            }

            if (pastedFiles.length > 0) {
                e.preventDefault();
                e.stopPropagation();
                addFiles(pastedFiles);
            }
        },
        [addFiles]
    );

    const updateMediaMeta = useCallback((indexToUpdate: number, patch: MediaMetaPatch) => {
        setFiles((prev) => {
            const updated = [...prev];
            const target = updated[indexToUpdate];
            if (!target) return prev;

            if (Object.prototype.hasOwnProperty.call(patch, 'custom_title')) {
                target.custom_title = patch.custom_title || '';
            }
            if (Object.prototype.hasOwnProperty.call(patch, 'custom_cover')) {
                target.custom_cover = patch.custom_cover || null;
            }
            return updated;
        });

        setPreviews((prev) => {
            const updated = [...prev];
            const current = updated[indexToUpdate];
            if (!current) return prev;

            const nextItem: PostMediaPreviewItem = { ...current };

            if (Object.prototype.hasOwnProperty.call(patch, 'custom_title')) {
                nextItem.custom_title = patch.custom_title || '';
            }

            if (Object.prototype.hasOwnProperty.call(patch, 'custom_cover')) {
                revokeBlobUrl(nextItem.custom_cover_url);
                nextItem.custom_cover = patch.custom_cover || null;
                nextItem.custom_cover_url = patch.custom_cover
                    ? URL.createObjectURL(patch.custom_cover)
                    : '';
            }

            updated[indexToUpdate] = nextItem;
            return updated;
        });
    }, []);

    const applyPendingMediaSetup = useCallback(
        (updatesByIndex: Record<string | number, MediaMetaPatch> | null | undefined) => {
            Object.entries(updatesByIndex || {}).forEach(([idxStr, patch]) => {
                updateMediaMeta(Number(idxStr), patch);
            });
            setPendingMediaSetup([]);
        },
        [updateMediaMeta]
    );

    const dismissPendingMediaSetup = useCallback(() => {
        setPendingMediaSetup([]);
    }, []);

    const removeFile = useCallback((indexToRemove: number | string) => {
        if (typeof indexToRemove !== 'number') return;

        setFiles((prev) => prev.filter((_, idx) => idx !== indexToRemove));
        setPreviews((prev) => {
            const updated = [...prev];
            const removedItem = updated.splice(indexToRemove, 1)[0];
            revokeBlobUrl(removedItem?.url);
            revokeBlobUrl(removedItem?.custom_cover_url);
            return updated;
        });
    }, []);

    const replaceFile = useCallback((indexToReplace: number | null, newFile: PostFormFile) => {
        if (indexToReplace === null) return;
        setFiles((prev) => {
            const newFiles = [...prev];
            const existing = newFiles[indexToReplace];
            if (!existing) return prev;

            newFile.is_nsfw = existing.is_nsfw ?? false;
            newFile.is_spoiler = existing.is_spoiler ?? false;
            if (existing.custom_title !== undefined) {
                newFile.custom_title = existing.custom_title;
            }
            if (existing.custom_cover !== undefined) {
                newFile.custom_cover = existing.custom_cover;
            }

            newFiles[indexToReplace] = newFile;
            return newFiles;
        });

        setPreviews((prev) => {
            const updated = [...prev];
            const current = updated[indexToReplace];
            if (!current) return prev;

            revokeBlobUrl(current.url);

            updated[indexToReplace] = {
                ...current,
                url: URL.createObjectURL(newFile),
                name: newFile.name || 'Edited_Image.jpg',
                type: newFile.type || current.type,
                size: newFile.size || current.size,
            };
            return updated;
        });
    }, []);

    const clearFiles = useCallback(() => {
        setFiles([]);
        setPreviews((prev) => {
            prev.forEach((p) => {
                revokeBlobUrl(p?.url);
                revokeBlobUrl(p?.custom_cover_url);
            });
            return [];
        });
        setPendingMediaSetup([]);
    }, []);

    return {
        files,
        setFiles,
        previews,
        setPreviews,
        isDragging,
        pendingMediaSetup,
        applyPendingMediaSetup,
        dismissPendingMediaSetup,
        updateMediaMeta,
        handleDragOver,
        handleDragLeave,
        handleDrop,
        handleFileSelect,
        handlePaste,
        removeFile,
        replaceFile,
        clearFiles,
    };
};