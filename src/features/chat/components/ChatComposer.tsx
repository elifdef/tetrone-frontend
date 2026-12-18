import { useState, useRef, useEffect } from 'react';
import type { ChangeEvent, Dispatch, SetStateAction } from 'react';
import { useTranslation } from 'react-i18next';
import Avatar from '@ui/Avatar';
import Button from '@ui/Button';
import SmartEditor from '@components/editor/SmartEditor';
import RichText from '@common/RichText';
import { getPlainText, hasRichContent, parseRichText } from './utils/messageParser';
import { GroupIcon } from '@ui/Icons.jsx';
import ComposerReplyEditBanner from './composer/ComposerReplyEditBanner';
import type { PendingForwardState } from './composer/ComposerReplyEditBanner';
import ComposerAttachmentsPreview from './composer/ComposerAttachmentsPreview';
import AttachMenuDropdown from './composer/AttachMenuDropdown';
import GraffitiModal from './composer/GraffitiModal';
import type { ChatAttachmentPreview, ChatData, ChatMessageItem } from '@/types/chat';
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
    text: TipTapDoc | null;
    setText: (val: TipTapDoc | null) => void;
    files?: ChatAttachmentPreview[];
    editingMessage?: ChatMessageItem | null;
    replyingTo?: ChatMessageItem | null;
    replyingToName?: string;
    pendingForward?: PendingForwardState | null;
    handleSend: () => void;
    handleCancelReplyEdit?: () => void;
    handleFileChange?: (e: ChangeEvent<HTMLInputElement> | { target: { files: FileList | File[] | null } }) => void;
    handleAddGraffitiFile?: (dataUrl: string) => void;
    handleRemoveFile?: (index: number) => void;
    onTyping?: () => void;
}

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
    const isInitialMountRef = useRef(true);

    useEffect(() => {
        isInitialMountRef.current = true;
    }, [activeChatSlug, editingMessage?.uuid, editorResetKey]);

    const canSend =
        hasRichContent(text) ||
        (files?.length ?? 0) > 0 ||
        (pendingForward?.messageUuids?.length ?? 0) > 0;

    return (
        <div className="p-[10px_12px] bg-header-bg">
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
                        activeChat.avatar ? (
                            <img
                                src={activeChat.avatar}
                                alt=""
                                className="w-[36px] h-[36px] object-cover border-[2px] border-theme-link block"
                            />
                        ) : (
                            <div className="w-[36px] h-[36px] bg-bg-page border-[2px] border-theme-link flex items-center justify-center text-theme-link">
                                <GroupIcon size={18} />
                            </div>
                        )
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
                            onEnter={handleSend}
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
                        <Button variant="primary" onClick={handleSend} disabled={!canSend}>
                            {t('chat.composer.send')}
                        </Button>

                        <AttachMenuDropdown
                            onFileChange={handleFileChange}
                            onOpenGraffiti={() => setIsGraffitiOpen(true)}
                        />
                    </div>
                </div>

                {targetAvatar ? (
                    <img
                        src={targetAvatar}
                        alt=""
                        className="w-[36px] h-[36px] object-cover border border-border shrink-0 hidden sm:block"
                    />
                ) : activeChat?.is_group ? (
                    <div className="w-[36px] h-[36px] bg-bg-page border border-border hidden sm:flex items-center justify-center text-text-muted shrink-0">
                        <GroupIcon size={18} />
                    </div>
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
    );
}