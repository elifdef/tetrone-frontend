import { useState, useRef, useMemo, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@app/providers/auth-context';
import { useModal } from '@app/providers/modal-context';
import { notifyError } from '@common/Notify';
import PostItem from '@features/post/components/PostItem';
import Button from '@ui/Button';
import Modal from '@components/modals/Modal';
import type { PostEntity } from '@features/post/types/post';
import type { StickerEditorFormPayload, StickerItem } from '@/types/sticker';

export interface StickerEditorModalProps {
    stickerToEdit?: StickerItem | null;
    onClose: () => void;
    onSuccess: (payload: StickerEditorFormPayload) => void;
    onDelete?: (id: number | string) => void;
}

export default function StickerEditorModal({
    stickerToEdit = null,
    onClose,
    onSuccess,
    onDelete,
}: StickerEditorModalProps) {
    const { t } = useTranslation();
    const { user } = useAuth();
    const { openConfirm } = useModal();

    const isEditMode = Boolean(stickerToEdit);

    const [file, setFile] = useState<File | null>(null);
    const [preview, setPreview] = useState<string | null>(stickerToEdit?.url ?? null);
    const [shortcode, setShortcode] = useState<string>(stickerToEdit?.shortcode ?? '');
    const [keywords, setKeywords] = useState<string>(stickerToEdit?.keywords ?? '');
    const [sampleIndex] = useState<number>(() => Math.floor(Math.random() * 8) + 1);

    const [isAnimatedFile, setIsAnimatedFile] = useState<boolean>(
    Boolean(stickerToEdit?.is_animated || /\.webm($|\?)/i.test(stickerToEdit?.url || '')));

    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const tagsArray = keywords.split(',').filter((k) => k.trim() !== '');
    const isKeywordsValid = tagsArray.length <= 5;
    const isShortcodeValid =
        shortcode.trim().length >= 2 &&
        shortcode.trim().length <= 30 &&
        /^[a-zA-Z0-9_]+$/.test(shortcode.trim());
    const isFormValid = preview !== null && isShortcodeValid && isKeywordsValid;

    const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
        const selectedFile = e.target.files?.[0];
        if (!selectedFile) return;

        setFile(selectedFile);
        setPreview(URL.createObjectURL(selectedFile));
        setIsAnimatedFile(
            selectedFile.type === 'image/gif' ||
            selectedFile.type === 'video/webm' ||
            /\.(gif|webm)$/i.test(selectedFile.name)
        );
    };

    const handleSave = () => {
        if (!isFormValid || !preview) {
            notifyError(t('common.error'));
            return;
        }

        onSuccess({
            id: stickerToEdit?.id,
            file,
            url: preview,
            shortcode: shortcode.trim(),
            keywords: keywords.trim(),
            isNew: !isEditMode,
        });
    };

    const handleDeleteClick = async () => {
        if (!stickerToEdit || !onDelete) return;
        const isConfirmed = await openConfirm(t('action.are_u_sure'), t('action.confirm'));
        if (isConfirmed) {
            onDelete(stickerToEdit.id);
        }
    };

    const fakePostSmall = useMemo<PostEntity>(
        () => ({
            id: -1,
            content: {
                type: 'doc',
                content: [
                    {
                        type: 'paragraph',
                        content: [
                            {
                                type: 'text',
                                text: `${t(`easter_eggs.preview_text_${sampleIndex}`)} `,
                            },
                            {
                                type: 'customSticker',
                                attrs: {
                                    id: stickerToEdit?.id ?? 0,
                                    shortcode: shortcode || 'demo_code',
                                    src: preview ?? '',
                                },
                            },
                        ],
                    },
                ],
            },
            author: user
                ? {
                      id: user.id,
                      username: user.username,
                      first_name: user.first_name,
                      last_name: user.last_name,
                      avatar: user.avatar,
                      personalization: user.personalization,
                  }
                : null,
            created_at: new Date().toISOString(),
            likes_count: 0,
            comments_count: 0,
            reposts_count: 0,
            is_liked: false,
            is_repost: false,
            original_post_id: null,
        }),
        [preview, sampleIndex, stickerToEdit?.id, shortcode, user, t]
    );

    const footerButtons = (
        <div className="flex justify-between w-full items-center">
            <div>
                {isEditMode && (
                    <Button variant="danger" onClick={handleDeleteClick}>
                        {t('action.delete')}
                    </Button>
                )}
            </div>
            <div className="flex gap-[8px]">
                <Button variant="primary" onClick={handleSave} disabled={!isFormValid}>
                    {t('action.save')}
                </Button>
                <Button variant="secondary" onClick={onClose}>
                    {t('action.cancel')}
                </Button>
            </div>
        </div>
    );

    return (
        <Modal
            isOpen={true}
            onClose={onClose}
            title={isEditMode ? t('stickers.edit_sticker') : t('stickers.add_sticker')}
            sizeClass="modal-lg"
            footer={footerButtons}
            bodyClassName="bg-bg-page p-[15px]"
        >
            <div className="flex flex-col md:flex-row gap-[15px] items-start">
                <div className="flex-1 w-full bg-bg-box border border-border p-[15px] shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
                    <div className="flex flex-col items-center mb-[15px]">
                        <button
                            type="button"
                            className="w-[120px] h-[120px] border border-dashed border-border bg-bg-page hover:border-theme-link hover:bg-nav-hover cursor-pointer p-[6px] flex flex-col items-center justify-center transition-colors"
                            onClick={() => fileInputRef.current?.click()}
                            title={t('stickers.click_to_upload')}
                        >
                            {preview ? (
                                file?.type === 'video/webm' || /\.webm($|\?)/i.test(preview) ? (
                                    <video
                                        src={preview}
                                        autoPlay
                                        loop
                                        muted
                                        playsInline
                                        className="w-full h-full object-contain"
                                    />
                                ) : (
                                    <img
                                        src={preview}
                                        alt="Preview"
                                        className="w-full h-full object-contain"
                                    />
                                )
                            ) : (
                                <>
                                    <span className="text-[32px] text-theme-link opacity-70 leading-none font-bold">
                                        +
                                    </span>
                                    <span className="text-[9px] text-text-muted mt-[4px]">
                                        PNG / WEBP / GIF
                                    </span>
                                </>
                            )}
                        </button>
                        <input
                            type="file"
                            ref={fileInputRef}
                            onChange={handleFileChange}
                            accept="image/png,image/webp"
                            className="hidden"
                        />
                    </div>

                    <div className="mb-[14px]">
                        <label className="block text-[11px] font-bold text-theme-link mb-[5px]">
                            {t('stickers.code_to_type')}:
                        </label>
                        <div className="flex items-center">
                            <span className="text-text-muted font-bold mr-[4px]">:</span>
                            <input
                                type="text"
                                className={`w-full border bg-input-bg px-[8px] py-[6px] text-[11px] text-text-main outline-none shadow-[inset_0_1px_3px_rgba(0,0,0,0.08)] ${
                                    !isShortcodeValid && shortcode.length > 0
                                        ? 'border-theme-error'
                                        : 'border-input-border focus:border-theme-link'
                                }`}
                                value={shortcode}
                                onChange={(e) => setShortcode(e.target.value)}
                                placeholder={t('stickers.placeholder_shortcode')}
                            />
                            <span className="text-text-muted font-bold ml-[4px]">:</span>
                        </div>
                        {!isShortcodeValid && shortcode.length > 0 && (
                            <span className="block text-theme-error text-[10px] mt-[4px]">
                                {t('stickers.err_shortcode_format')}
                            </span>
                        )}
                    </div>

                    <div>
                        <label className="block text-[11px] font-bold text-theme-link mb-[5px]">
                            {t('stickers.tags')}:
                        </label>
                        <input
                            type="text"
                            className={`w-full border bg-input-bg px-[8px] py-[6px] text-[11px] text-text-main outline-none shadow-[inset_0_1px_3px_rgba(0,0,0,0.08)] ${
                                !isKeywordsValid
                                    ? 'border-theme-error'
                                    : 'border-input-border focus:border-theme-link'
                            }`}
                            value={keywords}
                            onChange={(e) => setKeywords(e.target.value)}
                            placeholder={t('stickers.placeholder_tags')}
                        />
                        {!isKeywordsValid && (
                            <span className="block text-theme-error text-[10px] mt-[4px]">
                                {t('stickers.err_tags_format')}
                            </span>
                        )}
                    </div>
                </div>

                <div className="w-full md:w-[300px] shrink-0">
                    <div className="text-[11px] font-bold text-theme-link mb-[8px] pb-[4px] border-b border-border">
                        {t('stickers.preview_label')}
                    </div>
                    {preview ? (
                        <div className="bg-bg-box border border-border shadow-[0_1px_3px_rgba(0,0,0,0.05)] pointer-events-none">
                            <PostItem
                                post={fakePostSmall}
                                isOwner={false}
                                currentUserId={user?.id}
                                readonly={true}
                                isInner={true}
                            />
                        </div>
                    ) : (
                        <div className="bg-bg-box border border-border p-[20px] text-center text-text-muted text-[11px] italic">
                            {t('stickers.err_no_file')}
                        </div>
                    )}
                </div>
            </div>
        </Modal>
    );
}