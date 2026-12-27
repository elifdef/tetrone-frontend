import { useState, useRef, useEffect, useMemo } from 'react';
import type { ChangeEvent, Dispatch, SetStateAction } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import Avatar from '@ui/Avatar';
import Button from '@ui/Button';
import SmartEditor from '@components/editor/SmartEditor';
import RichText from '@common/RichText';
import { getPlainText, hasRichContent, parseRichText } from './utils/messageParser';
import ComposerReplyEditBanner from './composer/ComposerReplyEditBanner';
import type { PendingForwardState } from './composer/ComposerReplyEditBanner';
import ComposerAttachmentsPreview from './composer/ComposerAttachmentsPreview';
import AttachMenuDropdown from './composer/AttachMenuDropdown';
import GraffitiModal from './composer/GraffitiModal';
import type {
    ChatAttachmentPreview,
    ChatData,
    ChatMessageItem,
    ChatRoleValue,
} from '@/types/chat';
import type { TipTapDoc } from '@/types/tiptap';
import type { UserData } from '@/types/user';

export interface ChatComposerProps {
    myself?: UserData | null;
    activeChat?: ChatData | null;
    canSendAsGroup?: boolean;
    sendAsGroup?: boolean;
    setSendAsGroup?: Dispatch<SetStateAction<boolean>>;
    targetUser?: UserData | null;
    targetAvatar?: string | null;
    activeChatSlug?: string | null;
    editorResetKey?: number;
    slowModeEndsAt?: number | null;
    text: TipTapDoc | null;
    setText: (val: TipTapDoc | null) => void;
    files?: ChatAttachmentPreview[];
    editingMessage?: ChatMessageItem | null;
    replyingTo?: ChatMessageItem | null;
    replyingToName?: string;
    pendingForward?: PendingForwardState | null;
    handleSend: () => void;
    handleCancelReplyEdit?: () => void;
    handleFileChange?: (
        e: ChangeEvent<HTMLInputElement> | { target: { files: FileList | File[] | null } }
    ) => void;
    handleAddGraffitiFile?: (dataUrl: string) => void;
    handleRemoveFile?: (index: number) => void;
    onTyping?: () => void;
}

const formatSlowModeInterval = (seconds: number, t: TFunction): string => {
    if (seconds <= 0) return t('chat.settings.slow_mode_off');
    if (seconds % 3600 === 0) {
        return t('chat.settings.slow_mode_hours', { count: seconds / 3600 });
    }
    if (seconds % 60 === 0) {
        return t('chat.settings.slow_mode_minutes', { count: seconds / 60 });
    }
    return t('chat.settings.slow_mode_seconds', { count: seconds });
};

const formatCountdown = (seconds: number, t: TFunction): string => {
    const safeSeconds = Math.max(0, Math.floor(seconds));
    if (safeSeconds < 60) {
        return t('chat.settings.slow_mode_seconds', { count: safeSeconds });
    }
    const hours = Math.floor(safeSeconds / 3600);
    const minutes = Math.floor((safeSeconds % 3600) / 60);
    const secs = safeSeconds % 60;
    if (hours > 0) {
        return `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return `${minutes}:${String(secs).padStart(2, '0')}`;
};

const ClockSvg = () => (
    <svg
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="shrink-0"
        aria-hidden="true"
    >
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
    </svg>
);

export default function ChatComposer({
    myself,
    activeChat,
    canSendAsGroup = false,
    sendAsGroup = false,
    setSendAsGroup,
    targetUser,
    targetAvatar,
    activeChatSlug,
    editorResetKey = 0,
    slowModeEndsAt = null,
    text,
    setText,
    files,
    editingMessage,
    replyingTo,
    replyingToName,
    pendingForward,
    handleSend,
    handleCancelReplyEdit,
    handleFileChange,
    handleAddGraffitiFile,
    handleRemoveFile,
    onTyping,
}: ChatComposerProps) {
    const { t } = useTranslation();
    const [isGraffitiOpen, setIsGraffitiOpen] = useState(false);
    const [cooldownEndsAt, setCooldownEndsAt] = useState<number | null>(null);
    const [nowMs, setNowMs] = useState<number>(() => Date.now());

    const isInitialMountRef = useRef(true);
    const initializedSlugsRef = useRef<Set<string>>(new Set());
    const lastSentAtBySlugRef = useRef<Record<string, string>>({});
    const cooldownBySlugRef = useRef<Record<string, number>>({});

    const effectiveSlug = activeChatSlug ?? activeChat?.slug ?? null;
    const slowModeSeconds = activeChat?.is_group
        ? Math.max(0, activeChat.slow_mode_seconds ?? 0)
        : 0;

    const currentRole: ChatRoleValue | null = useMemo(() => {
        if (!activeChat?.is_group) return null;
        if (activeChat.my_role) return activeChat.my_role;
        const myUsername = myself?.username ?? null;
        if (!myUsername) return null;
        if (activeChat.owner_username === myUsername) return 'owner';
        return (
            activeChat.participants?.find((p) => p.user?.username === myUsername)?.role ??
            null
        );
    }, [activeChat, myself?.username]);

    const isSlowModeExempt =
        currentRole === 'owner' ||
        currentRole === 'admin' ||
        currentRole === 'moderator';

    useEffect(() => {
        isInitialMountRef.current = true;
    }, [activeChatSlug, editingMessage?.uuid, editorResetKey]);

    useEffect(() => {
        if (!effectiveSlug || slowModeSeconds <= 0) {
            if (effectiveSlug) {
                delete cooldownBySlugRef.current[effectiveSlug];
            }
            setCooldownEndsAt(null);
            return;
        }

        const now = Date.now();
        let nextEndsAt = cooldownBySlugRef.current[effectiveSlug] ?? 0;

        if (typeof slowModeEndsAt === 'number' && slowModeEndsAt > nextEndsAt) {
            nextEndsAt = slowModeEndsAt;
        }

        const lastUpdatedAt = activeChat?.updated_at ?? null;
        const isMyDirectLastMessage = Boolean(
            myself?.username &&
                activeChat?.last_message_sender_username === myself.username &&
                activeChat?.last_message_author_type !== 'group' &&
                lastUpdatedAt
        );

        const wasInitialized = initializedSlugsRef.current.has(effectiveSlug);

        if (isMyDirectLastMessage && lastUpdatedAt) {
            const parsedTimestamp = Date.parse(lastUpdatedAt);
            const isValidDate = !Number.isNaN(parsedTimestamp);
            const prevObserved = lastSentAtBySlugRef.current[effectiveSlug];

            if (!wasInitialized) {
                if (isValidDate) {
                    const serverEndsAt = parsedTimestamp + slowModeSeconds * 1000;
                    if (serverEndsAt > now && serverEndsAt > nextEndsAt) {
                        nextEndsAt = serverEndsAt;
                    }
                }
                lastSentAtBySlugRef.current[effectiveSlug] = lastUpdatedAt;
            } else if (prevObserved !== lastUpdatedAt) {
                const candidate =
                    isValidDate && Math.abs(parsedTimestamp - now) >= 30000
                        ? parsedTimestamp + slowModeSeconds * 1000
                        : now + slowModeSeconds * 1000;
                if (candidate > now) {
                    nextEndsAt = candidate;
                }
                lastSentAtBySlugRef.current[effectiveSlug] = lastUpdatedAt;
            }
        }

        initializedSlugsRef.current.add(effectiveSlug);

        const maxAllowedEndsAt = now + slowModeSeconds * 1000;
        if (nextEndsAt > maxAllowedEndsAt) {
            nextEndsAt = maxAllowedEndsAt;
        }

        if (nextEndsAt > now) {
            cooldownBySlugRef.current[effectiveSlug] = nextEndsAt;
            setCooldownEndsAt(nextEndsAt);
            setNowMs(now);
        } else {
            delete cooldownBySlugRef.current[effectiveSlug];
            setCooldownEndsAt(null);
        }
    }, [
        effectiveSlug,
        slowModeSeconds,
        slowModeEndsAt,
        activeChat?.updated_at,
        activeChat?.last_message_sender_username,
        activeChat?.last_message_author_type,
        myself?.username,
    ]);

    useEffect(() => {
        if (!cooldownEndsAt || slowModeSeconds <= 0) return;

        const tick = () => {
            const current = Date.now();
            setNowMs(current);
            if (current >= cooldownEndsAt) {
                if (effectiveSlug) {
                    delete cooldownBySlugRef.current[effectiveSlug];
                }
                setCooldownEndsAt(null);
            }
        };

        tick();
        const intervalId = window.setInterval(tick, 250);
        return () => window.clearInterval(intervalId);
    }, [cooldownEndsAt, slowModeSeconds, effectiveSlug]);

    const remainingSeconds = useMemo(() => {
        if (!cooldownEndsAt || slowModeSeconds <= 0) return 0;
        const diffMs = cooldownEndsAt - nowMs;
        if (diffMs <= 0) return 0;
        return Math.min(slowModeSeconds, Math.ceil(diffMs / 1000));
    }, [cooldownEndsAt, nowMs, slowModeSeconds]);

    const isCoolingDown = slowModeSeconds > 0 && !isSlowModeExempt && remainingSeconds > 0;
    const isSlowModeBlocked = isCoolingDown && !editingMessage;
    const progressPercent =
        slowModeSeconds > 0 && isCoolingDown
            ? Math.max(0, Math.min(100, (remainingSeconds / slowModeSeconds) * 100))
            : 0;

    const canSend =
        hasRichContent(text) ||
        (files?.length ?? 0) > 0 ||
        (pendingForward?.messageUuids?.length ?? 0) > 0;

    const handleGuardedSend = () => {
        if (isSlowModeBlocked) return;
        handleSend();
    };

    return (
        <div className="bg-header-bg">
            {slowModeSeconds > 0 && (
                <div
                    role="status"
                    aria-live="polite"
                    className={`border-b border-border transition-colors ${
                        isCoolingDown ? 'bg-bg-page text-theme-error' : 'bg-bg-box/70 text-text-muted'
                    }`}
                >
                    <div className="px-[12px] py-[5px] flex items-center justify-between gap-[8px] flex-wrap text-[10px]">
                        <span className="inline-flex items-center gap-[5px] font-bold">
                            <ClockSvg />
                            <span className="tabular-nums">
                                {isCoolingDown
                                    ? t('chat.composer.slow_mode_wait', {
                                          time: formatCountdown(remainingSeconds, t),
                                      })
                                    : t('chat.composer.slow_mode_active', {
                                          interval: formatSlowModeInterval(slowModeSeconds, t),
                                      })}
                            </span>
                        </span>

                        {isSlowModeExempt ? (
                            <span className="text-[9px] text-text-muted">
                                {t('chat.composer.slow_mode_exempt')}
                            </span>
                        ) : isCoolingDown && editingMessage ? (
                            <span className="text-[9px] text-theme-success font-bold">
                                {t('chat.composer.slow_mode_edit_allowed')}
                            </span>
                        ) : null}
                    </div>

                    {isCoolingDown && (
                        <div className="h-[2px] w-full bg-border overflow-hidden">
                            <div
                                className="h-full bg-theme-error transition-[width] duration-200 ease-linear"
                                style={{ width: `${progressPercent}%` }}
                            />
                        </div>
                    )}
                </div>
            )}

            <div className="p-[10px_12px]">
                <ComposerReplyEditBanner
                    editingMessage={editingMessage}
                    replyingTo={replyingTo}
                    replyingToName={replyingToName}
                    pendingForward={pendingForward}
                    onCancel={handleCancelReplyEdit}
                />

                <ComposerAttachmentsPreview
                    files={files}
                    onRemoveFile={handleRemoveFile}
                />

                <div className="flex items-start gap-[10px]">
                    <div
                        onClick={() => canSendAsGroup && setSendAsGroup?.((prev) => !prev)}
                        title={canSendAsGroup ? t('chat.composer.toggle_identity_hint') : ''}
                        className={`relative shrink-0 hidden sm:block ${canSendAsGroup ? 'cursor-pointer group' : ''}`}
                    >
                        {sendAsGroup && activeChat?.is_group ? (
                            <Avatar
                                type="conversation"
                                entity={{ avatar: activeChat.avatar }}
                                alt=""
                                className="w-[36px] h-[36px] object-cover border-[2px] border-theme-link block"
                            />
                        ) : (
                            <Avatar
                                user={myself}
                                className="w-[36px] h-[36px] object-cover border border-border block"
                            />
                        )}
                    </div>

                    <div className="flex-1 flex flex-col min-w-0">
                        {canSendAsGroup && (
                            <div className="flex items-center justify-between mb-[4px] text-[10px] text-text-muted gap-[8px]">
                                <span className="inline-flex items-center gap-[4px] min-w-0 truncate">
                                    {sendAsGroup ? (
                                        <>
                                            <span>{t('chat.composer.writing_as_group')}:</span>
                                            <RichText
                                                text={parseRichText(activeChat?.title)}
                                                className="post-text [&_p]:inline [&_p]:m-0"
                                                limit={100000}
                                            />
                                        </>
                                    ) : (
                                        `${t('chat.composer.writing_as_user')}: ${myself?.first_name || ''} (@${myself?.username || ''})`
                                    )}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setSendAsGroup?.((prev) => !prev)}
                                    className="bg-transparent border-none p-0 text-[10px] text-theme-link hover:underline cursor-pointer"
                                >
                                    {t('chat.composer.switch_identity')}
                                </button>
                            </div>
                        )}

                        <div className="w-full bg-bg-box text-text-main border border-border focus-within:border-theme-link">
                            <SmartEditor
                                key={`editor_${activeChatSlug}_${editingMessage?.uuid || 'draft'}_${editorResetKey}`}
                                value={text}
                                onChange={(val: TipTapDoc | null) => {
                                    setText(val);
                                    const currentPlain = getPlainText(val);
                                    const prevPlain = getPlainText(text);

                                    if (isInitialMountRef.current) {
                                        isInitialMountRef.current = false;
                                        if (currentPlain === prevPlain) {
                                            return;
                                        }
                                    }

                                    if (currentPlain !== prevPlain) {
                                        onTyping?.();
                                    }
                                }}
                                onEnter={handleGuardedSend}
                                onPasteFiles={(pastedFiles: FileList | File[]) => {
                                    if (handleFileChange) {
                                        handleFileChange({ target: { files: pastedFiles } });
                                    }
                                }}
                                placeholder={t('chat.composer.placeholder')}
                                className="min-h-[58px] text-[12px] outline-none"
                            />
                        </div>

                        <div className="flex items-center justify-between flex-wrap gap-[8px] mt-[8px]">
                            <Button
                                variant="primary"
                                onClick={handleGuardedSend}
                                disabled={!canSend || isSlowModeBlocked}
                            >
                                {isSlowModeBlocked
                                    ? `${t('chat.composer.send')} (${formatCountdown(remainingSeconds, t)})`
                                    : t('chat.composer.send')}
                            </Button>

                            <AttachMenuDropdown
                                onFileChange={handleFileChange}
                                onOpenGraffiti={() => setIsGraffitiOpen(true)}
                            />
                        </div>
                    </div>

                    {activeChat?.is_group ? (
                        <Avatar
                            type="conversation"
                            entity={{ avatar: targetAvatar ?? activeChat.avatar }}
                            alt=""
                            className="w-[36px] h-[36px] object-cover border border-border shrink-0 hidden sm:block"
                        />
                    ) : targetAvatar ? (
                        <img
                            src={targetAvatar}
                            alt=""
                            className="w-[36px] h-[36px] object-cover border border-border shrink-0 hidden sm:block"
                        />
                    ) : (
                        <Avatar
                            user={targetUser}
                            className="w-[36px] h-[36px] object-cover border border-border shrink-0 hidden sm:block"
                        />
                    )}
                </div>

                <GraffitiModal
                    isOpen={isGraffitiOpen}
                    onClose={() => setIsGraffitiOpen(false)}
                    onSave={handleAddGraffitiFile}
                />
            </div>
        </div>
    );
}