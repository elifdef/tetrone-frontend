import { useState, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import StickerService, {
    type BulkRenameItemPayload,
    type StickerPackPayload,
} from '@features/stickers/service/sticker.service';
import { notifyError, notifySuccess } from '@common/Notify';
import { useModal } from '@app/providers/modal-context';
import type { StickerPackFormValues } from '../components/StickerPackSettings';
import type { StickerItem, StickerPackItem } from '@/types/sticker';

const packSchema = z.object({
    title: z.string().trim().min(2, 'errors.required').max(50, 'errors.max_length'),
    description: z.string().max(64, 'errors.max_length').default(''),
    is_published: z.boolean().default(false),
    cover: z.any().optional(),
    cover_sticker_id: z.union([z.number(), z.string()]).nullable().optional(),
});

export interface UseStickerPackFormOptions {
    existingPack?: StickerPackItem | null;
    getCurrentStickers: () => StickerItem[];
    onSuccess?: () => void;
    onRefresh?: () => void;
    onClose: () => void;
}

export function useStickerPackForm({
    existingPack = null,
    getCurrentStickers,
    onSuccess,
    onRefresh,
    onClose,
}: UseStickerPackFormOptions) {
    const { t } = useTranslation();
    const { openConfirm } = useModal();
    const [coverPreview, setCoverPreview] = useState<string | null>(null);

    const form = useForm<StickerPackFormValues>({
        resolver: zodResolver(packSchema),
        defaultValues: {
            title: '',
            description: '',
            is_published: false,
            cover: null,
            cover_sticker_id: null,
        },
    });

    const { setValue, watch, reset } = form;

    const titleValue = watch('title') ?? '';
    const descriptionValue = watch('description') ?? '';
    const isPublishedValue = watch('is_published') ?? false;
    const coverStickerIdValue = watch('cover_sticker_id');

    const syncFormWithPack = useCallback(
        (pack: StickerPackItem | null) => {
            if (pack) {
                reset({
                    title: pack.title,
                    description: pack.description ?? '',
                    is_published: Boolean(pack.is_published),
                    cover: null,
                    cover_sticker_id: null,
                });
                setCoverPreview(pack.cover_url ?? null);
            } else {
                reset({
                    title: '',
                    description: '',
                    is_published: false,
                    cover: null,
                    cover_sticker_id: null,
                });
                setCoverPreview(null);
            }
        },
        [reset]
    );

    const handleCoverSelect = useCallback(
        (file: File) => {
            setValue('cover', file);
            setValue('cover_sticker_id', null);
            const reader = new FileReader();
            reader.onloadend = () => {
                if (typeof reader.result === 'string') {
                    setCoverPreview(reader.result);
                }
            };
            reader.readAsDataURL(file);
        },
        [setValue]
    );

    const handleCoverStickerSelect = useCallback(
        (sticker: StickerItem) => {
            setValue('cover', null);
            setValue('cover_sticker_id', sticker.id);
            setCoverPreview(sticker.url);
        },
        [setValue]
    );

    const clearDeletedCoverSticker = useCallback(
        (deletedIds: Array<number | string>) => {
            if (coverStickerIdValue === null || coverStickerIdValue === undefined) {
                return;
            }
            const deletedSet = new Set(deletedIds.map(String));
            if (deletedSet.has(String(coverStickerIdValue))) {
                setValue('cover_sticker_id', null);
                setCoverPreview(existingPack?.cover_url ?? null);
            }
        },
        [coverStickerIdValue, existingPack?.cover_url, setValue]
    );

    const saveMutation = useMutation({
        mutationFn: async (data: StickerPackFormValues) => {
            if (existingPack) {
                const originalMap = new Map(
                    (existingPack.stickers ?? []).map((s) => [String(s.id), s.shortcode])
                );
                const renamedStickers: BulkRenameItemPayload[] = getCurrentStickers()
                    .filter((s) => {
                        const orig = originalMap.get(String(s.id));
                        return orig !== undefined && orig !== s.shortcode;
                    })
                    .map((s) => ({ id: s.id, shortcode: s.shortcode }));

                const updatePayload: StickerPackPayload = {
                    title: data.title.trim(),
                    description: data.description.trim() || null,
                    is_published: data.is_published,
                    cover: data.cover ?? null,
                    cover_sticker_id: data.cover ? null : (data.cover_sticker_id ?? null),
                    ...(renamedStickers.length > 0 ? { stickers: renamedStickers } : {}),
                };

                return StickerService.updatePack(existingPack.short_name, updatePayload);
            }

            return StickerService.createPack({
                title: data.title.trim(),
                description: data.description.trim() || null,
                is_published: data.is_published,
                cover: data.cover ?? null,
            });
        },
        onSuccess: () => {
            notifySuccess(t(existingPack ? 'stickers.pack_updated' : 'stickers.pack_created'));
            onSuccess?.();
            onRefresh?.();
            onClose();
        },
        onError: (error: Error) => {
            notifyError(error.message || t('common.error'));
        },
    });

    const deletePackMutation = useMutation({
        mutationFn: async () => {
            if (!existingPack) return null;
            return StickerService.deletePack(existingPack.short_name);
        },
        onSuccess: () => {
            notifySuccess(t('stickers.pack_deleted'));
            onRefresh?.();
            onClose();
        },
        onError: (error: Error) => {
            notifyError(error.message || t('common.error'));
        },
    });

    const handleDeletePack = useCallback(async () => {
        const isConfirmed = await openConfirm(
            t('stickers.confirm_delete_pack'),
            t('stickers.delete_pack')
        );
        if (isConfirmed) {
            deletePackMutation.mutate();
        }
    }, [openConfirm, t, deletePackMutation]);

    return {
        form,
        titleValue,
        descriptionValue,
        isPublishedValue,
        coverPreview,
        syncFormWithPack,
        handleCoverSelect,
        handleCoverStickerSelect,
        clearDeletedCoverSticker,
        submitPack: form.handleSubmit((values) => saveMutation.mutate(values)),
        isSaving: saveMutation.isPending,
        handleDeletePack,
        isDeletingPack: deletePackMutation.isPending,
    };
}