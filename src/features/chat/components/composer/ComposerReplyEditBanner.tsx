import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import RichText from '@common/RichText';
import { getShareDeletedKey } from '@features/sharing/utils/sharePermissions';
import { parseRichText, getPlainText, hasRichContent } from '../utils/messageParser';
import type { ChatMessageItem, PendingForwardState, SharedEntityData } from '@/types/chat';
import type { TipTapDoc } from '@/types/tiptap';

export type { PendingForwardState };

export interface ComposerReplyEditBannerProps {
    editingMessage?: ChatMessageItem | null;
    replyingTo?: ChatMessageItem | null;
    replyingToName?: string;
    pendingForward?: PendingForwardState | null;
    onCancel?: () => void;
}

const CloseSmallSvg = () => (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
        <line x1="18" y1="6" x2="6" y2="18" />
        <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
);

function asDocOrString(value: unknown): TipTapDoc | string | null {
    if (typeof value === 'string') return value;
    if (typeof value === 'object' && value !== null && 'type' in value) {
        return value as TipTapDoc;
    }
    return null;
}

function getShareablePreview(
    shareable: SharedEntityData | null | undefined,
    t: TFunction
): string | null {
    if (!shareable) return null;
    if (shareable.is_deleted) {
        return t(getShareDeletedKey(shareable.type));
    }

    switch (shareable.type) {
        case 'post': {
            const textPreview = getPlainText(asDocOrString(shareable.post?.content));
            return textPreview
                ? `${t('chat.badges.post')}: ${textPreview}`
                : t('chat.badges.post');
        }
        case 'comment': {
            const textPreview = getPlainText(shareable.comment?.content);
            return textPreview
                ? `${t('chat.badges.forwarded_comment')}: ${textPreview}`
                : t('chat.badges.forwarded_comment');
        }
        case 'user': {
            const fullName =
                [shareable.user?.first_name, shareable.user?.last_name]
                    .filter(Boolean)
                    .join(' ') || shareable.user?.username;
            return fullName
                ? `${t('chat.badges.shared_profile')}: ${fullName}`
                : t('chat.badges.shared_profile');
        }
        case 'space': {
            const spaceName = shareable.space?.name || shareable.space?.username;
            return spaceName
                ? `${t('chat.badges.shared_space')}: ${spaceName}`
                : t('chat.badges.shared_space');
        }
        case 'sticker_pack': {
            const packTitle =
                shareable.sticker_pack?.title || shareable.sticker_pack?.short_name;
            return packTitle
                ? `${t('chat.badges.shared_sticker_pack')}: ${packTitle}`
                : t('chat.badges.shared_sticker_pack');
        }
        case 'chat': {
            const chatTitle = getPlainText(shareable.chat?.title);
            return chatTitle
                ? `${t('chat.badges.shared_chat')}: ${chatTitle}`
                : t('chat.badges.shared_chat');
        }
        default:
            return t('chat.badges.forwarded_message');
    }
}

export default function ComposerReplyEditBanner({
    editingMessage,
    replyingTo,
    replyingToName,
    pendingForward,
    onCancel,
}: ComposerReplyEditBannerProps) {
    const { t } = useTranslation();

    const hasForward = Boolean(
        pendingForward?.messageUuids && pendingForward.messageUuids.length > 0
    );
    if (!replyingTo && !editingMessage && !hasForward) return null;

    if (hasForward && pendingForward) {
        const count = pendingForward.messageUuids.length;
        const firstItem = pendingForward.items?.[0];
        const firstHasRich = hasRichContent(firstItem?.text);
        const fallbackLabel = firstItem
            ? getShareablePreview(firstItem.shareable, t) ||
              (firstItem.files?.length
                  ? `[${firstItem.files[0].name || t('chat.badges.file')}]`
                  : '')
            : '';

        return (
            <div className="flex items-center justify-between px-[10px] py-[5px] mb-[8px] bg-bg-box border border-border text-[11px]">
                <div className="truncate pr-[10px] flex items-center gap-[6px]">
                    <span className="font-bold text-theme-link shrink-0">
                        {t('chat.composer.forwarding_count', { count })}:
                    </span>
                    {firstHasRich ? (
                        <div className="text-text-muted truncate">
                            <RichText
                                text={parseRichText(firstItem?.text)}
                                className="post-text [&_p]:inline [&_p]:m-0"
                                limit={100000}
                            />
                        </div>
                    ) : (
                        fallbackLabel && (
                            <span className="text-text-muted truncate">{fallbackLabel}</span>
                        )
                    )}
                </div>
                <button
                    type="button"
                    title={t('chat.composer.cancel')}
                    aria-label={t('chat.composer.cancel')}
                    onClick={onCancel}
                    className="text-[11px] text-text-muted hover:text-theme-error bg-transparent border-none cursor-pointer shrink-0 flex items-center"
                >
                    <CloseSmallSvg />
                </button>
            </div>
        );
    }

    const targetObj = editingMessage || replyingTo;
    const contentText = targetObj?.text ?? targetObj?.reply_to?.text;
    const hasContent = hasRichContent(contentText);
    const filesList = targetObj?.files ?? targetObj?.reply_to?.files ?? [];
    const shareableObj = targetObj?.shareable ?? targetObj?.reply_to?.shareable;
    const shareableLabel = getShareablePreview(shareableObj, t);

    return (
        <div className="flex items-center justify-between px-[10px] py-[5px] mb-[8px] bg-bg-box border border-border text-[11px]">
            <div className="truncate pr-[10px] flex items-center gap-[6px]">
                <span className="font-bold text-theme-link shrink-0">
                    {editingMessage
                        ? t('chat.composer.editing_message')
                        : t('chat.composer.replying_to', { name: replyingToName })}
                    :
                </span>
                <div className="text-text-muted truncate">
                    {hasContent ? (
                        <RichText
                            text={parseRichText(contentText)}
                            className="post-text [&_p]:inline [&_p]:m-0"
                            limit={100000}
                        />
                    ) : shareableLabel ? (
                        <span>[{shareableLabel}]</span>
                    ) : filesList.length > 0 ? (
                        <span>[{filesList[0].name || t('chat.badges.attachment')}]</span>
                    ) : (
                        <span>[{t('chat.badges.media')}]</span>
                    )}
                </div>
            </div>
            <button
                type="button"
                title={t('chat.composer.cancel')}
                aria-label={t('chat.composer.cancel')}
                onClick={onCancel}
                className="text-[11px] text-text-muted hover:text-theme-error bg-transparent border-none cursor-pointer shrink-0 flex items-center"
            >
                <CloseSmallSvg />
            </button>
        </div>
    );
}