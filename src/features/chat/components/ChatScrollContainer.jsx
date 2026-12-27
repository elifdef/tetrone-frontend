import { useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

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
}) {
    const { t } = useTranslation();
    const scrollRef = useRef(null);
    const prevMessagesLength = useRef(0);
    const prevScrollHeight = useRef(0);
    const pendingPrependRef = useRef(false);
    const prevChatKeyRef = useRef(chatKey);

    useEffect(() => {
        if (prevChatKeyRef.current !== chatKey) {
            prevChatKeyRef.current = chatKey;
            prevMessagesLength.current = 0;
            prevScrollHeight.current = 0;
            pendingPrependRef.current = false;
        }
    }, [chatKey]);

    useEffect(() => {
        if (isLoadingMore && scrollRef.current) {
            prevScrollHeight.current = scrollRef.current.scrollHeight;
            pendingPrependRef.current = true;
        }
    }, [isLoadingMore]);

    useEffect(() => {
        const el = scrollRef.current;
        if (!el) return;

        if (messagesLength > prevMessagesLength.current) {
            if (pendingPrependRef.current && prevScrollHeight.current > 0) {
                el.scrollTop = el.scrollHeight - prevScrollHeight.current;
                prevScrollHeight.current = 0;
                pendingPrependRef.current = false;
            } else if (!disableAutoScroll) {
                if (prevMessagesLength.current === 0) {
                    el.scrollTop = el.scrollHeight;
                } else {
                    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
                }
            }
        }
        prevMessagesLength.current = messagesLength;
    }, [messagesLength, disableAutoScroll, chatKey]);

    useEffect(() => {
        if (!scrollToUuid || !scrollRef.current) return;

        const target = Array.from(scrollRef.current.querySelectorAll('[data-msg-id]')).find(
            (node) => node.getAttribute('data-msg-id') === scrollToUuid
        );

        if (target && typeof target.scrollIntoView === 'function') {
            target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }, [scrollToUuid, scrollRequestKey, messagesLength]);

    const handleScroll = (e) => {
        const el = e.currentTarget;

        if (el.scrollTop < 50 && hasMore && !isLoadingMore && !isLoadingInitial && onLoadMore) {
            prevScrollHeight.current = el.scrollHeight;
            pendingPrependRef.current = true;
            onLoadMore();
        }

        const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
        if (
            distanceFromBottom < 50 &&
            hasMoreNewer &&
            !isLoadingNewer &&
            !isLoadingInitial &&
            onLoadNewer
        ) {
            onLoadNewer();
        }
    };

    return (
        <div className={className} ref={scrollRef} onScroll={handleScroll}>
            {isLoadingMore && (
                <div className="tetrone-chat-loader-top">{t('common.loading')}</div>
            )}
            {children}
            {isLoadingNewer && (
                <div className="tetrone-chat-loader-bottom">{t('common.loading')}</div>
            )}
        </div>
    );
}