import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, renderHook, act } from '@testing-library/react';
import {
    useLocalMessageSearch,
    type UseLocalMessageSearchOptions,
} from '../components/hooks/useLocalMessageSearch';
import ChatSearchBar from '../components/window/ChatSearchBar';
import type { ChatMessageItem } from '@/types/chat';

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string) => key,
    }),
}));

vi.mock('../components/utils/messageParser', () => ({
    getPlainText: (value: unknown): string => (typeof value === 'string' ? value : ''),
}));

vi.mock('@ui/Button', () => ({
    default: ({
        children,
        ...rest
    }: ButtonHTMLAttributes<HTMLButtonElement> & {
        variant?: string;
        children: ReactNode;
    }) => <button {...rest}>{children}</button>,
}));

vi.mock('@ui/Icons.jsx', () => ({
    CloseSvg: () => <span data-testid="close-svg" />,
}));

const makeMessage = (uuid: string, text: string, minute: number): ChatMessageItem => ({
    uuid,
    text,
    created_at: `2026-12-31T10:${String(minute).padStart(2, '0')}:00.000Z`,
    files: [],
});

interface HookTestProps {
    messages: ChatMessageItem[];
    options?: UseLocalMessageSearchOptions;
}

describe('useLocalMessageSearch', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('counts matches without auto-scrolling on typing and steps through them after Find', () => {
        const onScrollToMessage = vi.fn();
        const messages = [
            makeMessage('m1', 'hello first', 1),
            makeMessage('m2', 'other', 2),
            makeMessage('m3', 'hello second', 3),
            makeMessage('m4', 'hello third', 4),
            makeMessage('m5', 'hello fourth', 5),
        ];

        const { result } = renderHook(
            ({ messages: list, options }: HookTestProps) =>
                useLocalMessageSearch(list, options),
            {
                initialProps: {
                    messages,
                    options: { onScrollToMessage },
                },
            }
        );

        act(() => {
            result.current.toggleSearch();
            result.current.setMessageSearchQuery('hello');
        });

        expect(result.current.matchCount).toBe(4);
        expect(result.current.activeMatchIndex).toBe(0);
        expect(result.current.hasJumpedToActive).toBe(false);
        expect(onScrollToMessage).not.toHaveBeenCalled();

        act(() => {
            result.current.jumpToActiveMatch();
        });
        expect(result.current.hasJumpedToActive).toBe(true);
        expect(result.current.activeMatchUuid).toBe('m5');
        expect(onScrollToMessage).toHaveBeenLastCalledWith('m5');

        act(() => {
            result.current.goToPrevMatch();
        });
        expect(result.current.activeMatchIndex).toBe(1);
        expect(onScrollToMessage).toHaveBeenLastCalledWith('m4');

        act(() => {
            result.current.goToPrevMatch();
        });
        expect(result.current.activeMatchIndex).toBe(2);
        expect(onScrollToMessage).toHaveBeenLastCalledWith('m3');

        act(() => {
            result.current.goToPrevMatch();
        });
        expect(result.current.activeMatchIndex).toBe(3);
        expect(onScrollToMessage).toHaveBeenLastCalledWith('m1');

        act(() => {
            result.current.goToPrevMatch();
        });
        expect(result.current.activeMatchIndex).toBe(0);
        expect(onScrollToMessage).toHaveBeenLastCalledWith('m5');

        act(() => {
            result.current.goToNextMatch();
        });
        expect(result.current.activeMatchIndex).toBe(3);
        expect(onScrollToMessage).toHaveBeenLastCalledWith('m1');
    });

    it('auto-scans older pages across empty chunks and stops on first found match', () => {
        const onLoadMore = vi.fn();
        const onScrollToMessage = vi.fn();
        const page1 = [makeMessage('m5', 'nope', 5), makeMessage('m6', 'nope', 6)];
        const page2 = [makeMessage('m3', 'still nope', 3), makeMessage('m4', 'nope', 4)];
        const page3 = [makeMessage('m1', 'target hit', 1), makeMessage('m2', 'nope', 2)];

        const { result, rerender } = renderHook(
            ({ messages: list, options }: HookTestProps) =>
                useLocalMessageSearch(list, options),
            {
                initialProps: {
                    messages: page1,
                    options: {
                        hasMoreMessages: true,
                        isLoadingMore: false,
                        maxAutoScanPages: 5,
                        onLoadMore,
                        onScrollToMessage,
                    },
                },
            }
        );

        act(() => {
            result.current.toggleSearch();
            result.current.setMessageSearchQuery('target');
        });

        expect(result.current.matchCount).toBe(0);

        act(() => {
            result.current.jumpToActiveMatch();
        });
        expect(onLoadMore).toHaveBeenCalledTimes(1);
        expect(result.current.isScanningHistory).toBe(true);

        rerender({
            messages: page1,
            options: {
                hasMoreMessages: true,
                isLoadingMore: true,
                maxAutoScanPages: 5,
                onLoadMore,
                onScrollToMessage,
            },
        });
        rerender({
            messages: [...page2, ...page1],
            options: {
                hasMoreMessages: true,
                isLoadingMore: false,
                maxAutoScanPages: 5,
                onLoadMore,
                onScrollToMessage,
            },
        });

        expect(onLoadMore).toHaveBeenCalledTimes(2);
        expect(result.current.isScanningHistory).toBe(true);

        rerender({
            messages: [...page2, ...page1],
            options: {
                hasMoreMessages: true,
                isLoadingMore: true,
                maxAutoScanPages: 5,
                onLoadMore,
                onScrollToMessage,
            },
        });
        rerender({
            messages: [...page3, ...page2, ...page1],
            options: {
                hasMoreMessages: true,
                isLoadingMore: false,
                maxAutoScanPages: 5,
                onLoadMore,
                onScrollToMessage,
            },
        });

        expect(onLoadMore).toHaveBeenCalledTimes(2);
        expect(result.current.isScanningHistory).toBe(false);
        expect(result.current.activeMatchUuid).toBe('m1');
        expect(onScrollToMessage).toHaveBeenCalledWith('m1');
    });

    it('stops auto-scanning at maxAutoScanPages or when loading fails without new messages', () => {
        const onLoadMore = vi.fn();
        const page1 = [makeMessage('m2', 'alpha', 2)];
        const page2 = [makeMessage('m1', 'beta', 1)];

        const { result, rerender } = renderHook(
            ({ messages: list, options }: HookTestProps) =>
                useLocalMessageSearch(list, options),
            {
                initialProps: {
                    messages: page1,
                    options: {
                        hasMoreMessages: true,
                        isLoadingMore: false,
                        maxAutoScanPages: 1,
                        onLoadMore,
                    },
                },
            }
        );

        act(() => {
            result.current.toggleSearch();
            result.current.setMessageSearchQuery('missing');
        });
        act(() => {
            result.current.jumpToActiveMatch();
        });
        expect(onLoadMore).toHaveBeenCalledTimes(1);

        rerender({
            messages: page1,
            options: {
                hasMoreMessages: true,
                isLoadingMore: true,
                maxAutoScanPages: 1,
                onLoadMore,
            },
        });
        rerender({
            messages: [...page2, ...page1],
            options: {
                hasMoreMessages: true,
                isLoadingMore: false,
                maxAutoScanPages: 1,
                onLoadMore,
            },
        });

        expect(onLoadMore).toHaveBeenCalledTimes(1);
        expect(result.current.isScanningHistory).toBe(false);

        act(() => {
            result.current.jumpToActiveMatch();
        });
        expect(onLoadMore).toHaveBeenCalledTimes(2);

        rerender({
            messages: [...page2, ...page1],
            options: {
                hasMoreMessages: true,
                isLoadingMore: true,
                maxAutoScanPages: 1,
                onLoadMore,
            },
        });
        rerender({
            messages: [...page2, ...page1],
            options: {
                hasMoreMessages: true,
                isLoadingMore: false,
                maxAutoScanPages: 1,
                onLoadMore,
            },
        });

        expect(onLoadMore).toHaveBeenCalledTimes(2);
        expect(result.current.isScanningHistory).toBe(false);
    });

    it('jumps to newly discovered older match when pressing up at the oldest loaded boundary', () => {
        const onLoadMore = vi.fn();
        const onScrollToMessage = vi.fn();
        const page1 = [makeMessage('m2', 'needle one', 2), makeMessage('m3', 'needle two', 3)];
        const page2 = [makeMessage('m0', 'needle zero', 0), makeMessage('m1', 'needle prev', 1)];

        const { result, rerender } = renderHook(
            ({ messages: list, options }: HookTestProps) =>
                useLocalMessageSearch(list, options),
            {
                initialProps: {
                    messages: page1,
                    options: {
                        hasMoreMessages: true,
                        isLoadingMore: false,
                        onLoadMore,
                        onScrollToMessage,
                    },
                },
            }
        );

        act(() => {
            result.current.toggleSearch();
            result.current.setMessageSearchQuery('needle');
        });
        act(() => {
            result.current.jumpToActiveMatch();
        });
        act(() => {
            result.current.goToPrevMatch();
        });
        expect(result.current.activeMatchUuid).toBe('m2');

        act(() => {
            result.current.goToPrevMatch();
        });
        expect(onLoadMore).toHaveBeenCalledTimes(1);

        rerender({
            messages: page1,
            options: {
                hasMoreMessages: true,
                isLoadingMore: true,
                onLoadMore,
                onScrollToMessage,
            },
        });
        rerender({
            messages: [...page2, ...page1],
            options: {
                hasMoreMessages: false,
                isLoadingMore: false,
                onLoadMore,
                onScrollToMessage,
            },
        });

        expect(result.current.activeMatchUuid).toBe('m1');
        expect(result.current.activeMatchIndex).toBe(2);
        expect(onScrollToMessage).toHaveBeenLastCalledWith('m1');
    });

    it('keeps active match anchored on incoming messages and resets state on chat switch', () => {
        const initial = [makeMessage('m1', 'ping 1', 1), makeMessage('m2', 'ping 2', 2)];

        const { result, rerender } = renderHook(
            ({ messages: list, options }: HookTestProps) =>
                useLocalMessageSearch(list, options),
            {
                initialProps: {
                    messages: initial,
                    options: { resetKey: 'dm-1' },
                },
            }
        );

        act(() => {
            result.current.toggleSearch();
            result.current.setMessageSearchQuery('ping');
        });
        act(() => {
            result.current.jumpToActiveMatch();
        });
        act(() => {
            result.current.goToPrevMatch();
        });
        expect(result.current.activeMatchUuid).toBe('m1');
        expect(result.current.activeMatchIndex).toBe(1);

        rerender({
            messages: [...initial, makeMessage('m3', 'ping 3', 3)],
            options: { resetKey: 'dm-1' },
        });
        expect(result.current.activeMatchUuid).toBe('m1');
        expect(result.current.activeMatchIndex).toBe(2);

        rerender({
            messages: [],
            options: { resetKey: 'dm-2' },
        });
        expect(result.current.isSearchOpen).toBe(false);
        expect(result.current.messageSearchQuery).toBe('');
        expect(result.current.hasJumpedToActive).toBe(false);
    });
});

describe('ChatSearchBar', () => {
    it('renders Find button, + suffix for unloaded history, and handles keyboard controls', () => {
        const onFind = vi.fn();
        const onSubmit = vi.fn();
        const onPrevMatch = vi.fn();
        const onNextMatch = vi.fn();
        const onLoadMoreHistory = vi.fn();
        const onClose = vi.fn();

        render(
            <ChatSearchBar
                isOpen={true}
                query="test"
                matchCount={4}
                activeMatchIndex={0}
                hasMoreHistory={true}
                onChange={vi.fn()}
                onFind={onFind}
                onSubmit={onSubmit}
                onPrevMatch={onPrevMatch}
                onNextMatch={onNextMatch}
                onLoadMoreHistory={onLoadMoreHistory}
                onClose={onClose}
            />
        );

        expect(screen.getByText('1/4+')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'action.find' }));
        expect(onFind).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByRole('button', { name: 'chat.search.load_older' }));
        expect(onLoadMoreHistory).toHaveBeenCalledTimes(1);

        const input = screen.getByPlaceholderText('chat.actions.search_placeholder');
        fireEvent.keyDown(input, { key: 'Enter' });
        expect(onSubmit).toHaveBeenCalledTimes(1);

        fireEvent.keyDown(input, { key: 'Enter', shiftKey: true });
        expect(onNextMatch).toHaveBeenCalledTimes(1);

        fireEvent.keyDown(input, { key: 'ArrowUp' });
        expect(onPrevMatch).toHaveBeenCalledTimes(1);

        fireEvent.keyDown(input, { key: 'ArrowDown' });
        expect(onNextMatch).toHaveBeenCalledTimes(2);

        fireEvent.keyDown(input, { key: 'Escape' });
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('shows 0/0+ when no local matches exist yet and allows triggering older history search', () => {
        const onFind = vi.fn();

        render(
            <ChatSearchBar
                isOpen={true}
                query="rareword"
                matchCount={0}
                activeMatchIndex={0}
                hasMoreHistory={true}
                onChange={vi.fn()}
                onFind={onFind}
                onPrevMatch={vi.fn()}
                onNextMatch={vi.fn()}
                onClose={vi.fn()}
            />
        );

        expect(screen.getByText('0/0+')).toBeInTheDocument();
        const findBtn = screen.getByRole('button', { name: 'action.find' });
        expect(findBtn).toBeEnabled();
        fireEvent.click(findBtn);
        expect(onFind).toHaveBeenCalledTimes(1);

        expect(screen.getByRole('button', { name: 'chat.search.next_match' })).toBeDisabled();
    });
});