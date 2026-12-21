import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from '@components/modals/Modal';
import ShareToChatPanel from './ShareToChatPanel';
import ShareToWallPanel from './ShareToWallPanel';
import { getShareChatTitleKey } from '../utils/sharePermissions';
import type { SharedEntityType } from '@/types/chat';
import type { SpacePost } from '@/types/space';
import type { PostEntity, ShareableEntityInput } from '@features/post/types/post';

export type ShareModalTab = 'chat' | 'wall';

export interface ShareEntityModalProps {
    isOpen: boolean;
    onClose: () => void;
    initialTab?: ShareModalTab;
    shareable?: ShareableEntityInput | null;
    shareableType?: SharedEntityType;
    shareableId?: string | number | null;
    post?: PostEntity | null;
    titlePreview?: string;
    wallPreview?: ReactNode;
    onRepostSuccess?: (createdPost?: SpacePost) => void;
}

export default function ShareEntityModal({
    isOpen,
    onClose,
    initialTab = 'chat',
    shareable = null,
    shareableType,
    shareableId,
    post = null,
    titlePreview = '',
    wallPreview = null,
    onRepostSuccess,
}: ShareEntityModalProps) {
    const { t } = useTranslation();
    const [activeTab, setActiveTab] = useState<ShareModalTab>(initialTab);
    const [isBusy, setIsBusy] = useState<boolean>(false);

    const effectiveShareable = useMemo<ShareableEntityInput | null>(() => {
        if (shareable) return shareable;
        if (
            shareableType &&
            shareableId !== undefined &&
            shareableId !== null &&
            shareableId !== ''
        ) {
            return { type: shareableType, id: shareableId };
        }
        if (post) {
            return { type: 'post', id: post.id };
        }
        return null;
    }, [shareable, shareableType, shareableId, post]);

    const shareableKey = effectiveShareable
        ? `${effectiveShareable.type}:${String(effectiveShareable.id)}`
        : '';

    useEffect(() => {
        if (isOpen) {
            setActiveTab(initialTab);
            setIsBusy(false);
        }
    }, [isOpen, initialTab, shareableKey]);

    if (!isOpen || !effectiveShareable) return null;

    const modalTitle =
        activeTab === 'chat'
            ? t(getShareChatTitleKey(effectiveShareable.type))
            : effectiveShareable.type !== 'post'
              ? t('post.share_to_wall_title')
              : t('post.repost_modal_title');

    const bodyClassName =
        activeTab === 'wall'
            ? '!p-0 !overflow-visible flex flex-col'
            : '!p-0 flex flex-col max-h-[75vh]';

    return (
        <Modal
            isOpen={isOpen}
            onClose={isBusy ? undefined : onClose}
            title={modalTitle}
            sizeClass="modal-md"
            bodyClassName={bodyClassName}
        >
            <div role="tablist" className="shrink-0 flex border-b border-border bg-bg-page">
                <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'chat'}
                    disabled={isBusy}
                    onClick={() => setActiveTab('chat')}
                    className={`flex-1 py-[8px] px-[12px] text-[11px] font-bold border-0 border-b-[2px] cursor-pointer transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
                        activeTab === 'chat'
                            ? 'bg-bg-box text-theme-link border-b-theme-link'
                            : 'bg-transparent text-text-muted border-b-transparent hover:text-theme-link hover:bg-bg-hover'
                    }`}
                >
                    {t('action.share_to_chat')}
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'wall'}
                    disabled={isBusy}
                    onClick={() => setActiveTab('wall')}
                    className={`flex-1 py-[8px] px-[12px] text-[11px] font-bold border-0 border-b-[2px] cursor-pointer transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
                        activeTab === 'wall'
                            ? 'bg-bg-box text-theme-link border-b-theme-link'
                            : 'bg-transparent text-text-muted border-b-transparent hover:text-theme-link hover:bg-bg-hover'
                    }`}
                >
                    {t('action.share_to_wall')}
                </button>
            </div>

            {activeTab === 'chat' ? (
                <ShareToChatPanel
                    shareableType={effectiveShareable.type}
                    shareableId={effectiveShareable.id}
                    titlePreview={titlePreview}
                    onClose={onClose}
                    onBusyChange={setIsBusy}
                />
            ) : (
                <ShareToWallPanel
                    shareable={effectiveShareable}
                    post={post}
                    titlePreview={titlePreview}
                    wallPreview={wallPreview}
                    onRepostSuccess={onRepostSuccess}
                    onClose={onClose}
                    onBusyChange={setIsBusy}
                />
            )}
        </Modal>
    );
}