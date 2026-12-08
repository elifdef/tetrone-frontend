import { useState, useEffect, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useEditPost } from '@features/post/hooks/useEditPost';
import PostService from '@features/post/services/post.service';
import AttachBar from '@features/post/components/AttachBar';
import MediaPreviews from '@features/post/components/MediaPreviews';
import YouTubePreviews from '@features/post/components/YouTubePreviews';
import SmartEditor from '@components/editor/SmartEditor';
import StickerService from '@/features/stickers/service/sticker.service';
import { notifySuccess, notifyError } from '@common/Notify';
import Modal from '@components/modals/Modal';
import MediaUploadSetupModal from '@components/modals/MediaUploadSetupModal';
import Button from '@ui/Button';
import Tabs from '@ui/Tabs';
import Checkbox from '@ui/Checkbox';
import DateInput from '@ui/DateInput';
import { SettingsIcon, EditIcon, SearchIcon } from '@ui/Icons';
import { useModal } from '@context/ModalContext';
import type { EditPostModalProps, UpdatePostPayload } from '@features/post/types/post';

interface GlobalStickerPack {
    id: number;
    title: string;
    cover_url: string;
}

const toLocalISOString = (isoString?: string | null): string => {
    if (!isoString) return '';
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return '';
    const tzOffset = date.getTimezoneOffset() * 60000;
    const localISOTime = new Date(date.getTime() - tzOffset).toISOString().slice(0, -1);
    return localISOTime.substring(0, 16);
};

export default function EditPostModal({ isOpen, onClose, post, onSaveSuccess }: EditPostModalProps) {
    const { t } = useTranslation();
    const [activeTab, setActiveTab] = useState<'content' | 'settings'>('content');

    const [maxLimit, setMaxLimit] = useState<number | string>(8);
    const [reactionsDisabled, setReactionsDisabled] = useState<boolean>(false);
    const [allowedPacks, setAllowedPacks] = useState<number[]>([]);
    const [blockedPacks, setBlockedPacks] = useState<number[]>([]);
    const [isSavingSettings, setIsSavingSettings] = useState<boolean>(false);

    const [isScheduled, setIsScheduled] = useState<boolean>(false);
    const [scheduleDate, setScheduleDate] = useState<string>('');
    const [canComment, setCanComment] = useState<boolean>(true);

    const [searchQuery, setSearchQuery] = useState<string>('');
    const [globalPacks, setGlobalPacks] = useState<GlobalStickerPack[]>([]);
    const [isLoadingPacks, setIsLoadingPacks] = useState<boolean>(false);

    const { openConfirm } = useModal();

    const {
        editContent,
        setEditContent,
        existingMedia,
        removeExistingMedia,
        removedPreviews,
        toggleYouTubePreview,
        external,
        handleSave,
        previews: newPreviews,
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
        removeFile: removeNewFile,
    } = useEditPost(post, async (postId: number | string, editData: UpdatePostPayload) => {
        if (isScheduled && scheduleDate) {
            const dateObj = new Date(scheduleDate);
            editData.published_at = dateObj.toISOString();
        }
        editData.payload = {
            ...(typeof editData.payload === 'object' && editData.payload !== null ? editData.payload : {}),
            can_comment: canComment,
        };

        if (onSaveSuccess) await onSaveSuccess(postId, editData);
        onClose();
    });

    useEffect(() => {
        if (isOpen && post) {
            setActiveTab('content');
            setIsScheduled(!post.is_published);
            setScheduleDate(post.published_at ? toLocalISOString(post.published_at) : '');
            setCanComment(post.can_comment ?? true);

            if (post.reaction_config) {
                setMaxLimit(post.reaction_config.max_limit || 8);
                setReactionsDisabled(post.reaction_config.max_limit === 0);
                setAllowedPacks(post.reaction_config.allowed_packs || []);
                setBlockedPacks(post.reaction_config.blocked_packs || []);
            } else {
                setMaxLimit(8);
                setReactionsDisabled(false);
                setAllowedPacks([]);
                setBlockedPacks([]);
            }
        }
    }, [isOpen, post]);

    useEffect(() => {
        if (activeTab !== 'settings') return;
        const delayDebounceFn = setTimeout(() => {
            setIsLoadingPacks(true);
            StickerService.searchGlobalPacks(searchQuery)
                .onSuccess((res: { packs?: GlobalStickerPack[] }) => setGlobalPacks(res.packs || []))
                .onError((err: unknown) => console.error(err))
                .onFinally(() => setIsLoadingPacks(false));
        }, 500);
        return () => clearTimeout(delayDebounceFn);
    }, [searchQuery, activeTab]);

    const togglePackState = (packId: number) => {
        if (allowedPacks.includes(packId)) {
            setAllowedPacks((prev) => prev.filter((id) => id !== packId));
            setBlockedPacks((prev) => [...prev, packId]);
        } else if (blockedPacks.includes(packId)) {
            setBlockedPacks((prev) => prev.filter((id) => id !== packId));
        } else {
            setAllowedPacks((prev) => [...prev, packId]);
        }
    };

    const saveSettings = () => {
        if (!post) return;
        setIsSavingSettings(true);
        const parsedLimit = Number(maxLimit);
        const limitToSave = reactionsDisabled ? 0 : Number.isNaN(parsedLimit) || parsedLimit < 1 ? 1 : parsedLimit;

        PostService.updateReactionConfig(post.id, {
            max_limit: limitToSave,
            allowed_packs: allowedPacks,
            blocked_packs: blockedPacks,
        })
            .onSuccess((res: { code?: string }) => {
                notifySuccess(t(`code.${res.code}`));
                if (onSaveSuccess) onSaveSuccess();
                onClose();
            })
            .onError((err: { code?: string }) => {
                notifyError(t(`code.${err.code || 'ERR_UNKNOWN'}`));
            })
            .onFinally(() => {
                setIsSavingSettings(false);
            });
    };

    const footerButtons =
        activeTab === 'content' ? (
            <div className="flex justify-between items-center w-full border-t border-border pt-[10px] mt-[10px]">
                <AttachBar onFileSelect={handleFileSelect} />
                <div className="flex gap-[10px]">
                    <Button variant="secondary" onClick={onClose}>
                        {t('action.cancel')}
                    </Button>
                    <Button onClick={handleSave}>{t('action.save')}</Button>
                </div>
            </div>
        ) : (
            <div className="flex justify-end gap-[10px] w-full border-t border-border pt-[10px] mt-[10px]">
                <Button variant="secondary" onClick={onClose}>
                    {t('action.cancel')}
                </Button>
                <Button onClick={saveSettings} disabled={isSavingSettings}>
                    {t('action.save')}
                </Button>
            </div>
        );

    const editTabs = [
        {
            id: 'content',
            label: (
                <div className="flex items-center gap-[6px]">
                    <EditIcon width={14} height={14} /> {t('action.edit')}
                </div>
            ),
        },
        {
            id: 'settings',
            label: (
                <div className="flex items-center gap-[6px]">
                    <SettingsIcon width={14} height={14} /> {t('common.settings')}
                </div>
            ),
        },
    ];

    const handleAttemptClose = async () => {
        const confirm = await openConfirm(
            t('common.unsaved_changes_desc'),
            t('common.unsaved_changes_title'),
            t('action.discard')
        );
        if (!confirm) return;
        onClose();
    };

    if (!isOpen || !post) return null;

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={t('action.edit_post')}
            dialogClassName={isDragging ? 'border border-theme-link border-dashed' : ''}
            footer={footerButtons}
            sizeClass="modal-lg"
            onCloseRequest={handleAttemptClose}
            preventOutsideClose={true}
        >
            <Tabs
                tabs={editTabs}
                activeTab={activeTab}
                onChange={(tabId: string) => setActiveTab(tabId as 'content' | 'settings')}
                className="mb-[15px]"
            />

            <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onPaste={handlePaste}
                className="relative"
            >
                {activeTab === 'content' && (
                    <>
                        {isDragging && (
                            <div className="absolute inset-0 z-50 bg-[rgba(91,155,213,0.1)] flex items-center justify-center border-2 border-dashed border-theme-link pointer-events-none">
                                <span className="text-theme-link font-bold text-[14px] bg-bg-page px-[15px] py-[5px] rounded-[2px]">
                                    {t('post.drop_files')}
                                </span>
                            </div>
                        )}

                        {isScheduled && (
                            <div className="mb-[10px] p-[10px] bg-bg-page border border-border flex gap-[15px] items-end">
                                <div className="flex-1">
                                    <DateInput
                                        label={t('editor.schedule_title')}
                                        value={scheduleDate}
                                        onChange={(e) => setScheduleDate(e.target.value)}
                                        showTimeSelect={true}
                                        minDate={new Date().toISOString().split('T')[0]}
                                    />
                                </div>
                                <div className="pb-[8px]">
                                    <Checkbox
                                        checked={canComment}
                                        onChange={(e: ChangeEvent<HTMLInputElement>) => setCanComment(e.target.checked)}
                                        label={t('post.allow_comments')}
                                    />
                                </div>
                            </div>
                        )}

                        <div className="border border-input-border bg-input-bg rounded-[2px]">
                            <SmartEditor preset="post" value={editContent} onChange={setEditContent} />
                        </div>

                        <MediaPreviews previews={existingMedia} onRemove={removeExistingMedia} isExisting={true} />
                        <MediaPreviews previews={newPreviews} onRemove={removeNewFile} onUpdateMediaMeta={updateMediaMeta} />
                        <MediaUploadSetupModal
                            items={pendingMediaSetup}
                            onApply={applyPendingMediaSetup}
                            onClose={dismissPendingMediaSetup}
                        />
                        <YouTubePreviews
                            youtubeLinks={external.youtube}
                            removedPreviews={removedPreviews}
                            onToggle={toggleYouTubePreview}
                        />
                    </>
                )}

                {activeTab === 'settings' && (
                    <div className="flex flex-col gap-[15px] text-[11px] text-text-main font-tahoma">
                        <div className="flex items-center">
                            <label className="flex items-center cursor-pointer select-none">
                                <input
                                    type="checkbox"
                                    checked={reactionsDisabled}
                                    onChange={(e) => setReactionsDisabled(e.target.checked)}
                                    className="m-0 mr-[8px] w-[14px] h-[14px] accent-theme-link cursor-pointer border-border"
                                />
                                <span className="text-[11px] text-text-main font-bold">{t('post.disable_reactions')}</span>
                            </label>
                        </div>

                        {!reactionsDisabled && (
                            <>
                                <div className="flex flex-col">
                                    <label className="text-[11px] font-bold text-theme-link mb-[4px]">
                                        {t('post.max_unique_stickers')}
                                    </label>
                                    <input
                                        type="number"
                                        className="w-[100px] bg-input-bg border border-input-border text-text-main text-[11px] p-[6px] rounded-[2px] focus:outline-none focus:border-theme-link shadow-[inset_1px_1px_2px_rgba(0,0,0,0.1)]"
                                        min="1"
                                        max="50"
                                        value={maxLimit}
                                        onChange={(e) => setMaxLimit(e.target.value)}
                                    />
                                    <div className="text-[10px] text-text-muted mt-[4px]">
                                        {t('post.max_unique_stickers_hint')}
                                    </div>
                                </div>

                                <div className="flex flex-col border-t border-border pt-[15px]">
                                    <label className="text-[11px] font-bold text-theme-link mb-[8px]">
                                        {t('post.pack_selection_title')}
                                    </label>

                                    <div className="flex gap-[15px] mb-[10px]">
                                        <span className="text-[10px] font-bold flex items-center gap-[4px] text-text-muted">
                                            <span className="w-[8px] h-[8px] rounded-full bg-border"></span>{' '}
                                            {t('post.pack_neutral')}
                                        </span>
                                        <span className="text-[10px] font-bold flex items-center gap-[4px] text-theme-success">
                                            <span className="w-[8px] h-[8px] rounded-full bg-theme-success"></span>{' '}
                                            {t('post.pack_allowed')}
                                        </span>
                                        <span className="text-[10px] font-bold flex items-center gap-[4px] text-theme-error">
                                            <span className="w-[8px] h-[8px] rounded-full bg-theme-error"></span>{' '}
                                            {t('post.pack_blocked')}
                                        </span>
                                    </div>

                                    <div className="relative flex items-center mb-[10px]">
                                        <SearchIcon className="absolute left-[8px] text-text-muted" width={14} height={14} />
                                        <input
                                            type="text"
                                            placeholder={t('post.search_packs')}
                                            value={searchQuery}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                            className="w-full bg-input-bg border border-input-border text-text-main text-[11px] py-[6px] pr-[8px] pl-[28px] rounded-[2px] focus:outline-none focus:border-theme-link shadow-[inset_1px_1px_2px_rgba(0,0,0,0.1)]"
                                        />
                                    </div>

                                    {isLoadingPacks ? (
                                        <div className="text-[11px] text-text-muted italic text-center p-[20px]">
                                            {t('common.loading')}
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-5 gap-[8px] max-h-[200px] overflow-y-auto p-[4px]">
                                            {globalPacks.map((pack) => {
                                                const isAllowed = allowedPacks.includes(pack.id);
                                                const isBlocked = blockedPacks.includes(pack.id);

                                                let btnClass =
                                                    'relative border border-border bg-bg-page hover:border-theme-link cursor-pointer p-[4px] rounded-[2px] transition-colors outline-none flex items-center justify-center';
                                                if (isAllowed) {
                                                    btnClass =
                                                        'relative border border-theme-success bg-[rgba(75,179,75,0.1)] cursor-pointer p-[4px] rounded-[2px] transition-colors outline-none flex items-center justify-center';
                                                }
                                                if (isBlocked) {
                                                    btnClass =
                                                        'relative border border-theme-error bg-[rgba(255,51,71,0.1)] cursor-pointer p-[4px] rounded-[2px] transition-colors outline-none flex items-center justify-center';
                                                }

                                                return (
                                                    <button
                                                        key={pack.id}
                                                        type="button"
                                                        className={btnClass}
                                                        onClick={() => togglePackState(pack.id)}
                                                        title={pack.title}
                                                    >
                                                        <img
                                                            src={pack.cover_url}
                                                            alt={pack.title}
                                                            className="w-full h-auto object-contain"
                                                        />
                                                        {isAllowed && (
                                                            <div className="absolute top-[-6px] right-[-6px] w-[14px] h-[14px] rounded-full bg-theme-success flex items-center justify-center text-[8px] font-bold text-white shadow-sm">
                                                                ✓
                                                            </div>
                                                        )}
                                                        {isBlocked && (
                                                            <div className="absolute top-[-6px] right-[-6px] w-[14px] h-[14px] rounded-full bg-theme-error flex items-center justify-center text-[8px] font-bold text-white shadow-sm">
                                                                ✖
                                                            </div>
                                                        )}
                                                    </button>
                                                );
                                            })}
                                            {globalPacks.length === 0 && (
                                                <div className="col-span-5 text-[11px] text-text-muted italic text-center p-[20px]">
                                                    {t('common.no_results')}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </>
                        )}
                    </div>
                )}
            </div>
        </Modal>
    );
}