import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation } from '@tanstack/react-query';
import Modal from '@components/modals/Modal';
import Button from '@ui/Button';
import StickerService from '@features/stickers/service/sticker.service';
import { notifyError, notifySuccess } from '@common/Notify';
import StickerPackGrid from '../StickerPackGrid';
import StickerBulkToolbar from '../StickerBulkToolbar';
import StickerPackSettings from '../StickerPackSettings';
import StickerEditorModal from './StickerEditorModal';
import { usePackStickersManager } from '../../hooks/usePackStickersManager';
import { useStickerPackForm } from '../../hooks/useStickerPackForm';
import type { StickerEditorFormPayload, StickerItem, StickerPackItem } from '@/types/sticker';

export interface CreateStickerPackModalProps {
    isOpen: boolean;
    onClose: () => void;
    existingPack?: StickerPackItem | null;
    onSuccess?: () => void;
    onRefresh?: () => void;
}

export default function CreateStickerPackModal({
    isOpen,
    onClose,
    existingPack = null,
    onSuccess,
    onRefresh,
}: CreateStickerPackModalProps) {
    const { t } = useTranslation();
    const [editingSticker, setEditingSticker] = useState<StickerItem | null>(null);
    const [isStickerEditorOpen, setIsStickerEditorOpen] = useState<boolean>(false);

    const stickersManager = usePackStickersManager({
        packShortName: existingPack?.short_name,
        onStickersDeleted: (deletedIds) => packForm.clearDeletedCoverSticker(deletedIds),
        onRefresh,
    });

    const packForm = useStickerPackForm({
        existingPack,
        getCurrentStickers: () => stickersManager.stickers,
        onSuccess,
        onRefresh,
        onClose,
    });

    const { syncStickers } = stickersManager;
    const { syncFormWithPack } = packForm;

    useEffect(() => {
        if (!isOpen) return;
        syncStickers(existingPack?.stickers ?? []);
        syncFormWithPack(existingPack);
    }, [isOpen, existingPack, syncStickers, syncFormWithPack]);

    const stickerMutation = useMutation({
        mutationFn: async (stickerData: StickerEditorFormPayload) => {
            if (!existingPack) return null;

            if (stickerData.isNew) {
                if (!stickerData.file) {
                    throw new Error(t('stickers.err_no_file'));
                }
                return StickerService.addSticker(existingPack.short_name, {
                    file: stickerData.file,
                    shortcode: stickerData.shortcode,
                    keywords: stickerData.keywords,
                });
            }

            if (stickerData.id === undefined) {
                throw new Error(t('common.error'));
            }

            return StickerService.updateSticker(stickerData.id, {
                file: stickerData.file,
                shortcode: stickerData.shortcode,
                keywords: stickerData.keywords,
            });
        },
        onSuccess: (res, variables) => {
            if (res?.sticker) {
                stickersManager.upsertSticker(res.sticker, variables.isNew);
            }
            notifySuccess(t('stickers.sticker_added'));
            onRefresh?.();
            setIsStickerEditorOpen(false);
            setEditingSticker(null);
        },
        onError: (error: Error) => notifyError(error.message || t('common.error')),
    });

    const deleteStickerMutation = useMutation({
        mutationFn: async (stickerId: number | string) => {
            await StickerService.deleteSticker(stickerId);
            return stickerId;
        },
        onSuccess: (deletedId) => {
            stickersManager.removeSticker(deletedId);
            packForm.clearDeletedCoverSticker([deletedId]);
            notifySuccess(t('stickers.sticker_deleted'));
            onRefresh?.();
            setIsStickerEditorOpen(false);
            setEditingSticker(null);
        },
        onError: (error: Error) => notifyError(error.message || t('common.error')),
    });

    const footer = (
        <div className="flex justify-between w-full items-center">
            <div>
                {existingPack && (
                    <Button
                        variant="danger"
                        onClick={packForm.handleDeletePack}
                        disabled={packForm.isDeletingPack}
                    >
                        {packForm.isDeletingPack
                            ? t('common.loading')
                            : t('stickers.delete_pack')}
                    </Button>
                )}
            </div>
            <div className="flex gap-[8px]">
                <Button
                    variant="primary"
                    onClick={packForm.submitPack}
                    disabled={packForm.isSaving}
                >
                    {packForm.isSaving ? t('common.loading') : t('action.save')}
                </Button>
                <Button variant="secondary" onClick={onClose} disabled={packForm.isSaving}>
                    {t('action.cancel')}
                </Button>
            </div>
        </div>
    );

    return (
        <>
            <Modal
                isOpen={isOpen}
                onClose={onClose}
                title={existingPack ? t('stickers.edit_pack') : t('stickers.create_new_pack')}
                footer={footer}
                sizeClass="modal-lg"
                bodyClassName="bg-bg-page"
            >
                <div className="bg-bg-box border border-border p-[15px] shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
                    <form onSubmit={(e) => e.preventDefault()}>
                        <StickerPackSettings
                            register={packForm.form.register}
                            errors={packForm.form.formState.errors}
                            titleValue={packForm.titleValue}
                            descriptionValue={packForm.descriptionValue}
                            isPublishedValue={packForm.isPublishedValue}
                            coverPreview={packForm.coverPreview}
                            stickers={stickersManager.stickers}
                            onCoverSelect={packForm.handleCoverSelect}
                            onCoverStickerSelect={packForm.handleCoverStickerSelect}
                        />
                    </form>
                </div>

                {existingPack ? (
                    <div className="mt-[15px] bg-bg-box border border-border p-[15px] shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
                        <StickerPackGrid
                            stickers={stickersManager.stickers}
                            mode={stickersManager.mode}
                            selectedSet={stickersManager.selectedSet}
                            renamePreviewMap={stickersManager.renamePreviewMap}
                            onAddClick={() => {
                                setEditingSticker(null);
                                setIsStickerEditorOpen(true);
                            }}
                            onStickerClick={(sticker) => {
                                setEditingSticker(sticker);
                                setIsStickerEditorOpen(true);
                            }}
                            onToggleSelect={stickersManager.toggleSelect}
                            onEnterSelectMode={stickersManager.enterSelectMode}
                            onEnterRenameMode={stickersManager.enterRenameMode}
                            toolbar={
                                <StickerBulkToolbar
                                    mode={stickersManager.mode}
                                    selectedCount={stickersManager.selectedIds.length}
                                    totalCount={stickersManager.stickers.length}
                                    pattern={stickersManager.pattern}
                                    startNumber={stickersManager.startNumber}
                                    hasFormatErrors={stickersManager.hasRenameFormatErrors}
                                    hasDuplicates={stickersManager.hasRenameDuplicates}
                                    canApplyRename={stickersManager.canApplyRename}
                                    isDeleting={stickersManager.isBulkDeleting}
                                    onPatternChange={stickersManager.setPattern}
                                    onStartNumberChange={stickersManager.setStartNumber}
                                    onToggleSelectAll={stickersManager.toggleSelectAll}
                                    onEnterRename={stickersManager.enterRenameMode}
                                    onApplyRename={stickersManager.applyBulkRename}
                                    onDeleteSelected={stickersManager.deleteSelectedWithConfirm}
                                    onExitMode={stickersManager.exitMode}
                                />
                            }
                        />
                    </div>
                ) : (
                    <div className="mt-[12px] px-[12px] py-[8px] bg-bg-box border border-border text-[11px] text-text-muted">
                        {t('stickers.create_pack_stickers_hint')}
                    </div>
                )}
            </Modal>

            {isStickerEditorOpen && (
                <StickerEditorModal
                    stickerToEdit={editingSticker}
                    onClose={() => setIsStickerEditorOpen(false)}
                    onSuccess={(data) => stickerMutation.mutate(data)}
                    onDelete={(id) => deleteStickerMutation.mutate(id)}
                />
            )}
        </>
    );
}