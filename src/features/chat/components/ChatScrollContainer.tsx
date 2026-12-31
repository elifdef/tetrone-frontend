import {
    useRef,
    useEffect,
    useState,
    useCallback,
    type ReactNode,
    type UIEvent,
} from 'react';
import { useTranslation } from 'react-i18next';

const BOTTOM_THRESHOLD_PX = 120;
const EDGE_LOAD_THRESHOLD_PX = 50;
const AUTO_SCROLL_LOCK_TIMEOUT_MS = 1200;

export interface ChatNewMessagePreview {
    uuid?: string;
    authorName?: string | null;
    text?: string | null;
}

export interface ChatScrollContainerProps {
    children: ReactNode;
    messagesLength: number;
    isLoadingMore: boolean;
    isLoadingInitial: boolean;
    hasMore: boolean;
    onLoadMore?: () => void;
    className?: string;
    chatKey?: string | null;
    scrollToUuid?: string | null;
    scrollRequestKey?: number;
    disableAutoScroll?: boolean;
    hasMoreNewer?: boolean;
    isLoadingNewer?: boolean;
    onLoadNewer?: () => void;
    firstMessageKey?: string | null;
    latestMessageKey?: string | null;
    latestMessageIsMine?: boolean;
    latestMessagePreview?: ChatNewMessagePreview | null;
    externalUnreadCount?: number;
    onJumpToBottom?: () => void;
    onNearBottomChange?: (isNearBottom: boolean) => void;
}

interface ScrollUiState {
    chatKey: string | null;
    isScrolledUp: boolean;
    newCount: number;
}

export default function ChatScrollContainer({
    children,
    messagesLength,
    isLoadingMore,
    isLoadingInitial,
    hasMore,
    onLoadMore,
    className,
    chatKey = null,
    scrollToUuid = null,
    scrollRequestKey = 0,
    disableAutoScroll = false,
    hasMoreNewer = false,
    isLoadingNewer = false,
    onLoadNewer,
    firstMessageKey = null,
    latestMessageKey = null,
    latestMessageIsMine = false,
    latestMessagePreview = null,
    externalUnreadCount,
    onJumpToBottom,
    onNearBottomChange,
}: ChatScrollContainerProps) {
    const { t } = useTranslation();
    const scrollRef = useRef<HTMLDivElement | null>(null);
    const prevMessagesLength = useRef<number>(0);
    const prevScrollHeight = useRef<number>(0);
    const pendingPrependRef = useRef<boolean>(false);
    const wasLoadingMoreRef = useRef<boolean>(false);
    const prevChatKeyRef = useRef<string | null>(chatKey);
    const prevFirstMessageKeyRef = useRef<string | null>(null);
    const prevLatestMessageKeyRef = useRef<string | null>(null);
    const isNearBottomRef = useRef<boolean>(true);
    const isAutoScrollingDownRef = useRef<boolean>(false);
    const autoScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const lastScrollTopRef = useRef<number>(0);
    const onNearBottomChangeRef = useRef(onNearBottomChange);

    const [uiState, setUiState] = useState<ScrollUiState>({
        chatKey,
        isScrolledUp: false,
        newCount: 0,
    });

    const isScrolledUp = uiState.chatKey === chatKey ? uiState.isScrolledUp : false;
    const currentNewCount = uiState.chatKey === chatKey ? uiState.newCount : 0;

    useEffect(() => {
        onNearBottomChangeRef.current = onNearBottomChange;
    }, [onNearBottomChange]);

    const clearAutoScrollLock = useCallback(() => {
        isAutoScrollingDownRef.current = false;
        if (autoScrollTimerRef.current) {
            clearTimeout(autoScrollTimerRef.current);
            autoScrollTimerRef.current = null;
        }
    }, []);

    const startAutoScrollLock = useCallback(() => {
        clearAutoScrollLock();
        isAutoScrollingDownRef.current = true;
        autoScrollTimerRef.current = setTimeout(() => {
            isAutoScrollingDownRef.current = false;
            autoScrollTimerRef.current = null;
        }, AUTO_SCROLL_LOCK_TIMEOUT_MS);
    }, [clearAutoScrollLock]);

    useEffect(() => {
        return () => {
            clearAutoScrollLock();
        };
    }, [clearAutoScrollLock]);

    useEffect(() => {
        if (prevChatKeyRef.current !== chatKey) {
            prevChatKeyRef.current = chatKey;
            prevMessagesLength.current = 0;
            prevScrollHeight.current = 0;
            pendingPrependRef.current = false;
            wasLoadingMoreRef.current = false;
            prevFirstMessageKeyRef.current = null;
            prevLatestMessageKeyRef.current = null;
            isNearBottomRef.current = true;
            lastScrollTopRef.current = 0;
            clearAutoScrollLock();
        }
    }, [chatKey, clearAutoScrollLock]);

    useEffect(() => {
        if (isLoadingMore && scrollRef.current) {
            if (!wasLoadingMoreRef.current && !pendingPrependRef.current) {
                prevScrollHeight.current = scrollRef.current.scrollHeight;
                pendingPrependRef.current = true;
            }
            wasLoadingMoreRef.current = true;
            return;
        }

        if (!isLoadingMore && wasLoadingMoreRef.current) {
            wasLoadingMoreRef.current = false;
            if (pendingPrependRef.current && messagesLength <= prevMessagesLength.current) {
                pendingPrependRef.current = false;
                prevScrollHeight.current = 0;
            }
        }
    }, [isLoadingMore, messagesLength]);

    useEffect(() => {
        const el = scrollRef.current;
        if (!el) return;

        const prevLen = prevMessagesLength.current;
        const prevFirstKey = prevFirstMessageKeyRef.current;
        const prevKey = prevLatestMessageKeyRef.current;
        const hasLengthIncrease = messagesLength > prevLen;
        const hasFirstKeyChange = Boolean(
            firstMessageKey && prevFirstKey && firstMessageKey !== prevFirstKey
        );
        const hasLatestKeyChange = Boolean(
            latestMessageKey && prevKey && latestMessageKey !== prevKey
        );
        const isInitialPopulation = prevLen === 0 && messagesLength > 0;
        const isPrependPending = pendingPrependRef.current && prevScrollHeight.current > 0;
        const isPrepend =
            isPrependPending &&
            hasLengthIncrease &&
            (firstMessageKey !== null ? hasFirstKeyChange : !hasLatestKeyChange);
        const isNewMessageEvent =
            (hasLengthIncrease && !isPrepend) ||
            (hasLatestKeyChange && messagesLength >= prevLen);

        if (isPrepend) {
            el.scrollTop = el.scrollHeight - prevScrollHeight.current;
            prevScrollHeight.current = 0;
            pendingPrependRef.current = false;
            lastScrollTopRef.current = el.scrollTop;

            const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
            const nearBottom = distanceFromBottom <= BOTTOM_THRESHOLD_PX;
            isNearBottomRef.current = nearBottom;
            onNearBottomChangeRef.current?.(nearBottom);

            const concurrentNewCount =
                !disableAutoScroll &&
                !isLoadingInitial &&
                hasLatestKeyChange &&
                !latestMessageIsMine &&
                (!nearBottom || hasMoreNewer)
                    ? 1
                    : 0;

            setUiState((prev) => ({
                chatKey,
                isScrolledUp: !nearBottom,
                newCount: (prev.chatKey === chatKey ? prev.newCount : 0) + concurrentNewCount,
            }));
        } else if (isInitialPopulation) {
            if (!disableAutoScroll) {
                clearAutoScrollLock();
                el.scrollTop = el.scrollHeight;
                lastScrollTopRef.current = el.scrollTop;
                isNearBottomRef.current = true;
                onNearBottomChangeRef.current?.(true);
                setUiState({ chatKey, isScrolledUp: false, newCount: 0 });
            }
        } else if (isNewMessageEvent) {
            if (!disableAutoScroll && !isLoadingInitial) {
                const shouldScrollToBottom =
                    latestMessageIsMine || (isNearBottomRef.current && !hasMoreNewer);

                if (shouldScrollToBottom) {
                    const distanceNow = el.scrollHeight - el.scrollTop - el.clientHeight;
                    lastScrollTopRef.current = el.scrollTop;
                    if (distanceNow > BOTTOM_THRESHOLD_PX) {
                        startAutoScrollLock();
                    } else {
                        clearAutoScrollLock();
                    }
                    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
                    isNearBottomRef.current = true;
                    onNearBottomChangeRef.current?.(true);
                    setUiState({ chatKey, isScrolledUp: false, newCount: 0 });
                } else {
                    const addedCount = hasLengthIncrease ? messagesLength - prevLen : 1;
                    setUiState((prev) => ({
                        chatKey,
                        isScrolledUp: true,
                        newCount: (prev.chatKey === chatKey ? prev.newCount : 0) + addedCount,
                    }));
                }
            }

            if (isPrependPending) {
                prevScrollHeight.current = el.scrollHeight;
            }
        } else if (messagesLength === 0) {
            clearAutoScrollLock();
            isNearBottomRef.current = true;
            lastScrollTopRef.current = 0;
            onNearBottomChangeRef.current?.(true);
            setUiState({ chatKey, isScrolledUp: false, newCount: 0 });
        }

        prevMessagesLength.current = messagesLength;
        prevFirstMessageKeyRef.current = firstMessageKey;
        prevLatestMessageKeyRef.current = latestMessageKey;
    }, [
        messagesLength,
        firstMessageKey,
        latestMessageKey,
        latestMessageIsMine,
        disableAutoScroll,
        isLoadingInitial,
        hasMoreNewer,
        chatKey,
        clearAutoScrollLock,
        startAutoScrollLock,
    ]);

    useEffect(() => {
        if (!scrollToUuid || !scrollRef.current) return;

        const target = Array.from(
            scrollRef.current.querySelectorAll<HTMLElement>('[data-msg-id]')
        ).find((node) => node.getAttribute('data-msg-id') === scrollToUuid);

        if (target && typeof target.scrollIntoView === 'function') {
            clearAutoScrollLock();
            target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }, [scrollToUuid, scrollRequestKey, messagesLength, clearAutoScrollLock]);

    const handleScroll = useCallback(
        (e: UIEvent<HTMLDivElement>) => {
            const el = e.currentTarget;
            const currentTop = el.scrollTop;
            const distanceFromBottom = el.scrollHeight - currentTop - el.clientHeight;
            const isScrollingUpManually = currentTop < lastScrollTopRef.current;
            lastScrollTopRef.current = currentTop;

            if (isAutoScrollingDownRef.current) {
                if (distanceFromBottom <= BOTTOM_THRESHOLD_PX || isScrollingUpManually) {
                    clearAutoScrollLock();
                }
            }

            if (
                currentTop < EDGE_LOAD_THRESHOLD_PX &&
                hasMore &&
                !isLoadingMore &&
                !isLoadingInitial &&
                onLoadMore
            ) {
                prevScrollHeight.current = el.scrollHeight;
                pendingPrependRef.current = true;
                onLoadMore();
            }

            if (
                distanceFromBottom < EDGE_LOAD_THRESHOLD_PX &&
                hasMoreNewer &&
                !isLoadingNewer &&
                !isLoadingInitial &&
                onLoadNewer
            ) {
                onLoadNewer();
            }

            if (isAutoScrollingDownRef.current) {
                return;
            }

            const nearBottom = distanceFromBottom <= BOTTOM_THRESHOLD_PX;
            if (isNearBottomRef.current !== nearBottom) {
                isNearBottomRef.current = nearBottom;
                onNearBottomChangeRef.current?.(nearBottom);
            }

            setUiState((prev) => {
                const prevScrolledUp = prev.chatKey === chatKey ? prev.isScrolledUp : false;
                const prevCount = prev.chatKey === chatKey ? prev.newCount : 0;
                const nextScrolledUp = !nearBottom;
                const nextCount = nearBottom && !hasMoreNewer ? 0 : prevCount;

                if (
                    prev.chatKey === chatKey &&
                    prevScrolledUp === nextScrolledUp &&
                    prevCount === nextCount
                ) {
                    return prev;
                }

                return {
                    chatKey,
                    isScrolledUp: nextScrolledUp,
                    newCount: nextCount,
                };
            });
        },
        [
            chatKey,
            hasMore,
            isLoadingMore,
            isLoadingInitial,
            onLoadMore,
            hasMoreNewer,
            isLoadingNewer,
            onLoadNewer,
            clearAutoScrollLock,
        ]
    );

    const handleJumpToBottom = useCallback(() => {
        if (hasMoreNewer && onJumpToBottom) {
            clearAutoScrollLock();
            isNearBottomRef.current = true;
            onNearBottomChangeRef.current?.(true);
            setUiState({ chatKey, isScrolledUp: false, newCount: 0 });
            onJumpToBottom();
            return;
        }

        const el = scrollRef.current;
        if (!el) return;

        const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
        lastScrollTopRef.current = el.scrollTop;
        if (distanceFromBottom > BOTTOM_THRESHOLD_PX) {
            startAutoScrollLock();
        } else {
            clearAutoScrollLock();
        }
        isNearBottomRef.current = true;
        onNearBottomChangeRef.current?.(true);
        setUiState({ chatKey, isScrolledUp: false, newCount: 0 });
        el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }, [chatKey, hasMoreNewer, onJumpToBottom, clearAutoScrollLock, startAutoScrollLock]);

    const visibleNewCount =
        isScrolledUp || hasMoreNewer
            ? Math.max(currentNewCount, externalUnreadCount ?? 0)
            : currentNewCount;
    const shouldShowJumpButton = isScrolledUp || visibleNewCount > 0 || hasMoreNewer;

    const previewText = (() => {
        if (!latestMessagePreview || visibleNewCount <= 0) return '';
        const author = latestMessagePreview.authorName?.trim();
        const snippet = latestMessagePreview.text?.trim();
        if (author && snippet) return `${author}: ${snippet}`;
        return snippet || author || '';
    })();

    return (
        <div className="relative flex min-h-0 flex-1 flex-col">
            <div
                className={className}
                ref={scrollRef}
                onScroll={handleScroll}
                onWheel={clearAutoScrollLock}
                onTouchStart={clearAutoScrollLock}
                onPointerDown={clearAutoScrollLock}
            >
                {isLoadingMore && (
                    <div className="tetrone-chat-loader-top">{t('common.loading')}</div>
                )}
                {children}
                {isLoadingNewer && (
                    <div className="tetrone-chat-loader-bottom">{t('common.loading')}</div>
                )}
            </div>

            {shouldShowJumpButton && (
                <button
                    type="button"
                    onClick={handleJumpToBottom}
                    aria-label={t('chat.scroll.scroll_to_bottom')}
                    title={t('chat.scroll.scroll_to_bottom')}
                    className="absolute bottom-[12px] right-[14px] z-20 flex max-w-[min(320px,calc(100%-28px))] cursor-pointer items-center gap-[8px] border border-border bg-bg-box px-[10px] py-[6px] text-left text-[11px] text-theme-link shadow-md transition-colors hover:bg-bg-hover"
                >
                    {previewText && visibleNewCount > 0 && (
                        <span className="min-w-0 truncate text-text-main">{previewText}</span>
                    )}
                    {!previewText && visibleNewCount > 0 && (
                        <span className="whitespace-nowrap font-bold">
                            {t('chat.scroll.new_messages_count', { count: visibleNewCount })}
                        </span>
                    )}
                    {previewText && visibleNewCount > 0 && (
                        <span className="shrink-0 border border-theme-link/40 bg-theme-link/15 px-[5px] py-[1px] text-[10px] font-bold leading-tight text-theme-link">
                            {visibleNewCount}
                        </span>
                    )}
                    <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                        className="shrink-0"
                    >
                        <line x1="12" y1="4" x2="12" y2="15" />
                        <polyline points="6 10 12 16 18 10" />
                    </svg>
                </button>
            )}
        </div>
    );
}