import {
    useState,
    useMemo,
    useCallback,
    useEffect,
    useRef,
    type Dispatch,
    type SetStateAction,
} from 'react';
import { getPlainText } from '../utils/messageParser';
import type { ChatMessageItem } from '@/types/chat';

const DEFAULT_MAX_AUTO_SCAN_PAGES = 5;

type PendingScanMode = 'first' | 'older';

interface PendingScanState {
    mode: PendingScanMode;
    remainingPages: number;
    baselineMatchedUuids: Set<string>;
    lastMessagesLength: number;
    sawLoadingStart: boolean;
}

export interface UseLocalMessageSearchOptions {
    resetKey?: string | null;
    hasMoreMessages?: boolean;
    isLoadingMore?: boolean;
    maxAutoScanPages?: number;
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
    hasJumpedToActive: boolean;
    isScanningHistory: boolean;
    jumpToActiveMatch: () => void;
    handleSearchSubmit: () => void;
    loadOlderAndFindMatch: () => void;
    stopScanning: () => void;
    goToPrevMatch: () => void;
    goToNextMatch: () => void;
}

export function useLocalMessageSearch(
    messages: ChatMessageItem[] = [],
    options: UseLocalMessageSearchOptions = {}
): UseLocalMessageSearchResult {
    const {
        resetKey = null,
        hasMoreMessages = false,
        isLoadingMore = false,
        maxAutoScanPages = DEFAULT_MAX_AUTO_SCAN_PAGES,
        onLoadMore,
        onScrollToMessage,
    } = options;

    const [messageSearchQuery, setMessageSearchQuery] = useState<string>('');
    const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
    const [selectedMatchUuid, setSelectedMatchUuid] = useState<string | null>(null);
    const [hasJumpedToActive, setHasJumpedToActive] = useState<boolean>(false);
    const [isScanningHistory, setIsScanningHistory] = useState<boolean>(false);

    const pendingScanRef = useRef<PendingScanState | null>(null);
    const prevQueryRef = useRef<string>('');
    const prevResetKeyRef = useRef<string | null>(resetKey);

    const trimmedQuery = messageSearchQuery.trim();

    const cancelScan = useCallback(() => {
        pendingScanRef.current = null;
        setIsScanningHistory(false);
    }, []);

    // Збіги від найновішого (index 0) до найстарішого
    const matchedMessageUuids = useMemo(() => {
        const q = trimmedQuery.toLowerCase();
        if (!q) return [];

        const matches: string[] = [];
        for (let i = messages.length - 1; i >= 0; i -= 1) {
            const msg = messages[i];
            const plain = getPlainText(msg.text || '').toLowerCase();
            const authorName =
                `${msg.author?.first_name || ''} ${msg.author?.last_name || ''}`.toLowerCase();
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
    }, [messages, trimmedQuery]);

    const matchCount = matchedMessageUuids.length;

    const activeMatchIndex = useMemo(() => {
        if (matchCount === 0 || !selectedMatchUuid) return 0;
        const foundIndex = matchedMessageUuids.indexOf(selectedMatchUuid);
        return foundIndex >= 0 ? foundIndex : 0;
    }, [matchCount, matchedMessageUuids, selectedMatchUuid]);

    const activeMatchUuid =
        matchCount > 0 ? (matchedMessageUuids[activeMatchIndex] ?? null) : null;

    useEffect(() => {
        if (prevResetKeyRef.current === resetKey) return;
        prevResetKeyRef.current = resetKey;
        cancelScan();
        setIsSearchOpen(false);
        setMessageSearchQuery('');
        setSelectedMatchUuid(null);
        setHasJumpedToActive(false);
        prevQueryRef.current = '';
    }, [resetKey, cancelScan]);

    useEffect(() => {
        if (prevQueryRef.current === trimmedQuery) return;
        prevQueryRef.current = trimmedQuery;
        cancelScan();
        setSelectedMatchUuid(null);
        setHasJumpedToActive(false);
    }, [trimmedQuery, cancelScan]);

    useEffect(() => {
        const scan = pendingScanRef.current;
        if (!scan) return;

        if (isLoadingMore) {
            scan.sawLoadingStart = true;
            return;
        }

        const messagesChanged = messages.length > scan.lastMessagesLength;
        if (!scan.sawLoadingStart && !messagesChanged) {
            return;
        }

        if (!messagesChanged) {
            cancelScan();
            return;
        }

        const newlyFoundOlderUuids = matchedMessageUuids.filter(
            (uuid) => !scan.baselineMatchedUuids.has(uuid)
        );

        if (newlyFoundOlderUuids.length > 0) {
            const targetUuid =
                scan.mode === 'first' ? matchedMessageUuids[0] : newlyFoundOlderUuids[0];
            cancelScan();
            setSelectedMatchUuid(targetUuid);
            setHasJumpedToActive(true);
            onScrollToMessage?.(targetUuid);
            return;
        }

        if (hasMoreMessages && scan.remainingPages > 0 && onLoadMore) {
            scan.remainingPages -= 1;
            scan.lastMessagesLength = messages.length;
            scan.sawLoadingStart = false;
            onLoadMore();
            return;
        }

        cancelScan();
    }, [
        isLoadingMore,
        messages.length,
        matchedMessageUuids,
        hasMoreMessages,
        onLoadMore,
        onScrollToMessage,
        cancelScan,
    ]);

    const startOlderScan = useCallback(
        (mode: PendingScanMode) => {
            if (!hasMoreMessages || !onLoadMore || maxAutoScanPages <= 0) return;
            if (isLoadingMore || pendingScanRef.current !== null) return;

            pendingScanRef.current = {
                mode,
                remainingPages: maxAutoScanPages - 1,
                baselineMatchedUuids: new Set(matchedMessageUuids),
                lastMessagesLength: messages.length,
                sawLoadingStart: false,
            };
            setIsScanningHistory(true);
            onLoadMore();
        },
        [
            hasMoreMessages,
            onLoadMore,
            maxAutoScanPages,
            isLoadingMore,
            matchedMessageUuids,
            messages.length,
        ]
    );

    const jumpToActiveMatch = useCallback(() => {
        if (!trimmedQuery) return;
        if (matchCount === 0) {
            if (hasMoreMessages) {
                startOlderScan('first');
            }
            return;
        }
        const targetUuid = matchedMessageUuids[activeMatchIndex] ?? matchedMessageUuids[0];
        setSelectedMatchUuid(targetUuid);
        setHasJumpedToActive(true);
        onScrollToMessage?.(targetUuid);
    }, [
        trimmedQuery,
        matchCount,
        hasMoreMessages,
        startOlderScan,
        matchedMessageUuids,
        activeMatchIndex,
        onScrollToMessage,
    ]);

    // Перехід до старішого збігу (↑) + батч-сканування старішої історії на межі
    const goToPrevMatch = useCallback(() => {
        if (!trimmedQuery) return;
        if (matchCount === 0) {
            if (hasMoreMessages) {
                startOlderScan('first');
            }
            return;
        }
        if (!hasJumpedToActive) {
            jumpToActiveMatch();
            return;
        }
        if (activeMatchIndex < matchCount - 1) {
            const targetUuid = matchedMessageUuids[activeMatchIndex + 1];
            setSelectedMatchUuid(targetUuid);
            onScrollToMessage?.(targetUuid);
            return;
        }
        if (hasMoreMessages && onLoadMore) {
            startOlderScan('older');
            return;
        }
        const wrappedUuid = matchedMessageUuids[0];
        setSelectedMatchUuid(wrappedUuid);
        onScrollToMessage?.(wrappedUuid);
    }, [
        trimmedQuery,
        matchCount,
        hasMoreMessages,
        startOlderScan,
        hasJumpedToActive,
        jumpToActiveMatch,
        activeMatchIndex,
        matchedMessageUuids,
        onScrollToMessage,
        onLoadMore,
    ]);

    // Перехід до новішого збігу (↓)
    const goToNextMatch = useCallback(() => {
        if (!trimmedQuery || matchCount === 0) return;
        if (!hasJumpedToActive) {
            jumpToActiveMatch();
            return;
        }
        const nextIndex = activeMatchIndex <= 0 ? matchCount - 1 : activeMatchIndex - 1;
        const targetUuid = matchedMessageUuids[nextIndex];
        setSelectedMatchUuid(targetUuid);
        onScrollToMessage?.(targetUuid);
    }, [
        trimmedQuery,
        matchCount,
        hasJumpedToActive,
        jumpToActiveMatch,
        activeMatchIndex,
        matchedMessageUuids,
        onScrollToMessage,
    ]);

    const handleSearchSubmit = useCallback(() => {
        if (!trimmedQuery) return;
        if (!hasJumpedToActive || matchCount === 0) {
            jumpToActiveMatch();
            return;
        }
        goToPrevMatch();
    }, [trimmedQuery, hasJumpedToActive, matchCount, jumpToActiveMatch, goToPrevMatch]);

    const loadOlderAndFindMatch = useCallback(() => {
        if (!trimmedQuery || !hasMoreMessages) return;
        startOlderScan(matchCount === 0 ? 'first' : 'older');
    }, [trimmedQuery, hasMoreMessages, matchCount, startOlderScan]);

    const toggleSearch = useCallback(() => {
        setIsSearchOpen((prev) => {
            if (prev) {
                cancelScan();
                setMessageSearchQuery('');
                setSelectedMatchUuid(null);
                setHasJumpedToActive(false);
                prevQueryRef.current = '';
            }
            return !prev;
        });
    }, [cancelScan]);

    return {
        isSearchOpen,
        toggleSearch,
        messageSearchQuery,
        setMessageSearchQuery,
        matchedMessageUuids,
        matchCount,
        activeMatchIndex,
        activeMatchUuid,
        hasJumpedToActive,
        isScanningHistory,
        jumpToActiveMatch,
        handleSearchSubmit,
        loadOlderAndFindMatch,
        stopScanning: cancelScan,
        goToPrevMatch,
        goToNextMatch,
    };
}