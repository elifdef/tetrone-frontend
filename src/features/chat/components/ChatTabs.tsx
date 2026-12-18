import type { KeyboardEvent, MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import RichText from '@common/RichText';
import { getChatPlainShortTitle } from './utils/chatHelpers';
import { hasRichContent, parseRichText } from './utils/messageParser';
import type { ChatAttachmentPreview, ChatData } from '@/types/chat';
import type { TipTapDoc } from '@/types/tiptap';

export interface ChatTabsProps {
    openedChats?: ChatData[];
    activeChat?: ChatData | null;
    draftsMap?: Record<string, TipTapDoc | string | null>;
    draftFilesMap?: Record<string, ChatAttachmentPreview[]>;
    onSelectChat: (slug: string) => void;
    onCloseChatTab: (e: MouseEvent<HTMLButtonElement>, slug: string) => void;
    onBackToInbox: () => void;
    onOpenInfo?: () => void;
}

export default function ChatTabs({
    openedChats = [],
    activeChat,
    draftsMap = {},
    draftFilesMap = {},
    onSelectChat,
    onCloseChatTab,
    onBackToInbox,
    onOpenInfo,
}: ChatTabsProps) {
    const { t } = useTranslation();

    const handleTabKeyDown = (e: KeyboardEvent<HTMLDivElement>, slug: string) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectChat(slug);
        }
    };

    return (
        <div className="flex justify-between items-end px-[12px] pt-[8px] border-b border-border bg-header-bg gap-[10px] flex-wrap">
            <div className="flex items-center gap-[4px] flex-wrap" role="tablist">
                <button
                    type="button"
                    role="tab"
                    aria-selected={!activeChat}
                    onClick={onBackToInbox}
                    className={`px-[12px] py-[6px] text-[11px] font-bold cursor-pointer border-b-[2px] transition-colors ${
                        !activeChat
                            ? 'text-theme-link border-theme-link bg-bg-box'
                            : 'text-theme-link border-border bg-bg-box hover:bg-bg-hover'
                    }`}
                >
                    {t('chat.tabs.conversations')}
                </button>

                {openedChats.map((chatTab) => {
                    const isSelected = activeChat?.slug === chatTab.slug;
                    const hasDraft =
                        hasRichContent(draftsMap[chatTab.slug]) ||
                        (draftFilesMap[chatTab.slug]?.length ?? 0) > 0;
                    const plainTitle = getChatPlainShortTitle(chatTab, t);

                    return (
                        <div
                            key={chatTab.slug}
                            role="tab"
                            tabIndex={0}
                            aria-selected={isSelected}
                            title={plainTitle}
                            onClick={() => onSelectChat(chatTab.slug)}
                            onKeyDown={(e) => handleTabKeyDown(e, chatTab.slug)}
                            className={`flex items-center gap-[6px] px-[10px] py-[5px] text-[11px] font-bold cursor-pointer border-b-[2px] transition-colors bg-bg-box text-theme-link ${
                                isSelected
                                    ? 'border-theme-link'
                                    : 'border-border hover:bg-bg-hover'
                            }`}
                        >
                            <span className="max-w-[130px] truncate inline-flex items-center">
                                {chatTab.is_group && !chatTab.is_saved ? (
                                    <RichText
                                        text={parseRichText(chatTab.title)}
                                        className="post-text [&_p]:inline [&_p]:m-0"
                                        limit={100000}
                                    />
                                ) : (
                                    plainTitle
                                )}
                            </span>

                            {hasDraft && (
                                <span className="text-[9px] italic text-theme-error">
                                    ({t('chat.draft_badge')})
                                </span>
                            )}

                            {chatTab.unread_count > 0 && (
                                <span className="text-[10px] text-theme-link">
                                    {t('chat.plus_count', { count: chatTab.unread_count })}
                                </span>
                            )}

                            <button
                                type="button"
                                title={t('chat.tabs.close_tab')}
                                aria-label={t('chat.tabs.close_tab')}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onCloseChatTab(e, chatTab.slug);
                                }}
                                className="ml-[2px] flex items-center justify-center cursor-pointer bg-transparent border-none p-0 text-text-muted hover:text-theme-error"
                            >
                                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                                    <line x1="18" y1="6" x2="6" y2="18" />
                                    <line x1="6" y1="6" x2="18" y2="18" />
                                </svg>
                            </button>
                        </div>
                    );
                })}
            </div>

            {activeChat && (
                <div className="flex items-center pb-[6px] text-[11px] shrink-0">
                    <button
                        type="button"
                        onClick={onOpenInfo}
                        className="bg-transparent border-none p-0 text-[11px] text-theme-link hover:underline cursor-pointer"
                    >
                        {t('chat.tabs.info')}
                    </button>
                </div>
            )}
        </div>
    );
}