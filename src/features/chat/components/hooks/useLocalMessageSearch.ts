import { useState, useMemo, useCallback, useEffect, type Dispatch, type SetStateAction } from 'react';
import { getPlainText } from '../utils/messageParser';
import type { ChatMessageItem } from '@/types/chat';

export interface UseLocalMessageSearchOptions {
    hasMoreMessages?: boolean;
    isLoadingMore?: boolean;
    onLoadMore?: () => void;
    onScrollToMessage?: (uuid: string) => void;
}

export interface UseLocalMessageSearchResult {
    isSearchOpen: boolean;
    toggleSearch: () => void;
    messageSearchQuery: string;
    setMessageSearchQuery: Dispatch<SetStateAction<string>>;
    matchedMessageUuids: string[];
    matchCount: number;
    activeMatchIndex: number;
    activeMatchUuid: string | null;
    goToPrevMatch: () => void;
    goToNextMatch: () => void;
}

export function useLocalMessageSearch(
    messages: ChatMessageItem[] = [],
    options: UseLocalMessageSearchOptions = {}
): UseLocalMessageSearchResult {
    const {
        hasMoreMessages = false,
        isLoadingMore = false,
        onLoadMore,
        onScrollToMessage,
    } = options;

    const [messageSearchQuery, setMessageSearchQuery] = useState<string>('');
    const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
    const [activeMatchIndex, setActiveMatchIndex] = useState<number>(0);

    // Збіги від найновішого (index 0) до найстарішого
    const matchedMessageUuids = useMemo(() => {
        const q = messageSearchQuery.trim().toLowerCase();
        if (!q) return [];

        const matches: string[] = [];
        for (let i = messages.length - 1; i >= 0; i -= 1) {
            const msg = messages[i];
            const plain = getPlainText(msg.text || '').toLowerCase();
            const authorName = `${msg.author?.first_name || ''} ${msg.author?.last_name || ''}`.toLowerCase();
            const replyPlain = getPlainText(msg.reply_to?.text || '').toLowerCase();
            const replyAuthor = (msg.reply_to?.sender_name || '').toLowerCase();
            const hasMatchingFile = (msg.files || []).some((f) =>
                (f.name || '').toLowerCase().includes(q)
            );
            const hasMatchingReplyFile = (msg.reply_to?.files || []).some((f) =>
                (f.name || '').toLowerCase().includes(q)
            );

            if (
                plain.includes(q) ||
                authorName.includes(q) ||
                replyPlain.includes(q) ||
                replyAuthor.includes(q) ||
                hasMatchingFile ||
                hasMatchingReplyFile
            ) {
                matches.push(msg.uuid);
            }
        }
        return matches;
    }, [messages, messageSearchQuery]);

    const matchCount = matchedMessageUuids.length;

    useEffect(() => {
        setActiveMatchIndex(0);
    }, [messageSearchQuery]);

    useEffect(() => {
        if (matchCount === 0) {
            setActiveMatchIndex(0);
            return;
        }
        setActiveMatchIndex((prev) => (prev >= matchCount ? matchCount - 1 : prev));
    }, [matchCount]);

    const activeMatchUuid =
        matchCount > 0 ? matchedMessageUuids[activeMatchIndex] ?? null : null;

    useEffect(() => {
        if (isSearchOpen && activeMatchUuid) {
            onScrollToMessage?.(activeMatchUuid);
        }
    }, [isSearchOpen, activeMatchUuid, onScrollToMessage]);

    // Перехід до старішого збігу (↑) + підвантаження старішої історії на межі
    const goToPrevMatch = useCallback(() => {
        if (matchCount === 0) {
            if (hasMoreMessages && !isLoadingMore) onLoadMore?.();
            return;
        }
        if (activeMatchIndex < matchCount - 1) {
            setActiveMatchIndex((prev) => prev + 1);
            return;
        }
        if (hasMoreMessages && !isLoadingMore) {
            onLoadMore?.();
            return;
        }
        setActiveMatchIndex(0);
    }, [matchCount, activeMatchIndex, hasMoreMessages, isLoadingMore, onLoadMore]);

    // Перехід до новішого збігу (↓)
    const goToNextMatch = useCallback(() => {
        if (matchCount === 0) return;
        setActiveMatchIndex((prev) => (prev <= 0 ? matchCount - 1 : prev - 1));
    }, [matchCount]);

    const toggleSearch = useCallback(() => {
        setIsSearchOpen((prev) => {
            if (prev) {
                setMessageSearchQuery('');
                setActiveMatchIndex(0);
            }
            return !prev;
        });
    }, []);

    return {
        isSearchOpen,
        toggleSearch,
        messageSearchQuery,
        setMessageSearchQuery,
        matchedMessageUuids,
        matchCount,
        activeMatchIndex,
        activeMatchUuid,
        goToPrevMatch,
        goToNextMatch,
    };
}