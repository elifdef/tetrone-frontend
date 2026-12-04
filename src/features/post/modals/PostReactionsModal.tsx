import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import Button from '@ui/Button';
import Avatar from '@ui/Avatar';
import InfiniteScrollList from '@common/InfiniteScrollList';
import Modal from '@components/modals/Modal';
import PostService from '@features/post/services/post.service';
import type { PostInteractionUser, PostReactionItem } from '@features/post/types/post';

export interface PostReactionsModalProps {
    isOpen: boolean;
    onClose: () => void;
    postId: number | string;
    mode: 'likes' | 'reactions';
    totalLikes?: number;
    reactions?: PostReactionItem[];
    initialStickerId?: number | string | null;
}

interface LikesFetchState {
    key: string;
    users: PostInteractionUser[];
    page: number;
    hasMore: boolean;
    total: number;
}

interface ReactionsFetchState {
    key: string;
    map: Record<string | number, PostInteractionUser[]>;
}

export default function PostReactionsModal({
    isOpen,
    onClose,
    postId,
    mode,
    totalLikes = 0,
    reactions = [],
    initialStickerId = null,
}: PostReactionsModalProps) {
    const { t } = useTranslation();

    const fetchKey = isOpen ? `${postId}:${mode}` : '';

    const [likesState, setLikesState] = useState<LikesFetchState>({
        key: '',
        users: [],
        page: 1,
        hasMore: false,
        total: totalLikes,
    });
    const [likesLoadingMore, setLikesLoadingMore] = useState(false);

    const [reactionsState, setReactionsState] = useState<ReactionsFetchState>({
        key: '',
        map: {},
    });
    const [tabSelection, setTabSelection] = useState<{ key: string; value: string }>({
        key: '',
        value: 'all',
    });

    const selectedStickerId =
        tabSelection.key === fetchKey
            ? tabSelection.value
            : initialStickerId !== null
              ? String(initialStickerId)
              : 'all';

    useEffect(() => {
        if (!isOpen) return;

        let cancelled = false;
        const currentKey = `${postId}:${mode}`;

        if (mode === 'likes') {
            PostService.getPostLikers(postId, 1, 30).then((res) => {
                if (cancelled) return;
                setLikesState({
                    key: currentKey,
                    users: res?.users || [],
                    page: 1,
                    hasMore: res?.meta ? res.meta.current_page < res.meta.last_page : false,
                    total: res?.meta ? res.meta.total : totalLikes,
                });
            });
        } else {
            PostService.getPostReactors(postId).then((res) => {
                if (cancelled) return;
                setReactionsState({
                    key: currentKey,
                    map: res?.reactors || {},
                });
            });
        }

        return () => {
            cancelled = true;
        };
    }, [isOpen, postId, mode, totalLikes]);

    const likesLoading = isOpen && mode === 'likes' && likesState.key !== fetchKey;
    const reactionsLoading = isOpen && mode === 'reactions' && reactionsState.key !== fetchKey;

    const likers = likesState.key === fetchKey ? likesState.users : [];
    const likesPage = likesState.key === fetchKey ? likesState.page : 1;
    const likesHasMore = likesState.key === fetchKey ? likesState.hasMore : false;
    const likesTotal = likesState.key === fetchKey ? likesState.total : totalLikes;
    const reactorsMap = reactionsState.key === fetchKey ? reactionsState.map : {};

    const handleLoadMoreLikes = () => {
        if (likesLoadingMore || !likesHasMore) return;
        const nextPage = likesPage + 1;
        setLikesLoadingMore(true);
        PostService.getPostLikers(postId, nextPage, 30)
            .then((res) => {
                setLikesState((prev) => ({
                    ...prev,
                    users: [...prev.users, ...(res?.users || [])],
                    page: nextPage,
                    hasMore: res?.meta ? res.meta.current_page < res.meta.last_page : false,
                }));
            })
            .finally(() => setLikesLoadingMore(false));
    };

    if (!isOpen) return null;

    const totalReactionsCount = reactions.reduce((sum, r) => sum + r.count, 0);
    const modalTitle =
        mode === 'likes'
            ? `${t('post.liked_by_title')} (${likesTotal})`
            : `${t('post.reactions_title')} (${totalReactionsCount})`;

    const visibleReactions =
        selectedStickerId === 'all'
            ? reactions
            : reactions.filter((r) => String(r.id) === selectedStickerId);

    const renderUserRow = (user: PostInteractionUser, keySuffix = '') => {
        const usernameColor = user.personalization?.username_color;
        return (
            <Link
                to={`/${user.username}`}
                key={`${user.username}${keySuffix}`}
                onClick={onClose}
                className="flex items-center justify-between gap-[10px] py-[6px] px-[12px] border-b border-border last:border-b-0 transition-colors hover:bg-[#EDF1F5] dark:hover:bg-bg-page no-underline"
            >
                <div className="flex items-center gap-[10px] min-w-0">
                    <Avatar
                        user={user}
                        className="w-[30px] h-[30px] border border-border object-cover shrink-0"
                    />
                    <div className="flex flex-col min-w-0">
                        <span
                            className="font-bold text-[11px] text-theme-link hover:underline truncate"
                            style={usernameColor ? { color: usernameColor } : undefined}
                        >
                            {user.first_name || user.username} {user.last_name || ''}
                        </span>
                        <span className="text-[10px] text-text-muted truncate">@{user.username}</span>
                    </div>
                </div>

                {user.is_friend && (
                    <span className="text-[10px] px-[6px] py-[1px] bg-bg-page border border-border text-text-muted shrink-0">
                        {t('common.friend')}
                    </span>
                )}
            </Link>
        );
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={modalTitle}
            sizeClass="modal-md"
            footer={<Button onClick={onClose}>{t('action.close')}</Button>}
            bodyClassName="!p-0 h-[400px] flex flex-col overflow-hidden"
        >
            {mode === 'likes' ? (
                <div className="flex-1 overflow-y-auto font-tahoma text-[11px]">
                    <InfiniteScrollList
                        itemsCount={likers.length}
                        isLoadingInitial={likesLoading}
                        isLoadingMore={likesLoadingMore}
                        hasMore={likesHasMore}
                        onLoadMore={handleLoadMoreLikes}
                        className="flex flex-col bg-bg-box"
                    >
                        {likers.length > 0 ? (
                            likers.map((u) => renderUserRow(u))
                        ) : (
                            !likesLoading && (
                                <div className="p-[20px] text-center text-text-muted italic">
                                    {t('post.no_likes_yet')}
                                </div>
                            )
                        )}
                    </InfiniteScrollList>
                </div>
            ) : (
                <div className="flex flex-col h-full font-tahoma text-[11px]">
                    <div className="shrink-0 flex items-center gap-[4px] p-[6px] bg-bg-page border-b border-border overflow-x-auto custom-scrollbar">
                        <button
                            type="button"
                            onClick={() => setTabSelection({ key: fetchKey, value: 'all' })}
                            className={`px-[8px] h-[26px] border text-[11px] font-bold cursor-pointer transition-colors shrink-0 ${
                                selectedStickerId === 'all'
                                    ? 'bg-[var(--theme-btn-primary-bg)] border-[var(--theme-btn-primary-border)] text-[var(--theme-btn-primary-text)]'
                                    : 'bg-[var(--theme-btn-secondary-bg)] border-[var(--theme-btn-secondary-border)] text-[var(--theme-btn-secondary-text)]'
                            }`}
                        >
                            {t('common.all')} ({totalReactionsCount})
                        </button>

                        {reactions.map((r) => {
                            const active = selectedStickerId === String(r.id);
                            return (
                                <button
                                    key={r.id}
                                    type="button"
                                    onClick={() => setTabSelection({ key: fetchKey, value: String(r.id) })}
                                    className={`inline-flex items-center gap-[5px] px-[8px] h-[26px] border text-[11px] font-bold cursor-pointer transition-colors shrink-0 ${
                                        active
                                            ? 'bg-[var(--theme-btn-primary-bg)] border-[var(--theme-btn-primary-border)] text-[var(--theme-btn-primary-text)]'
                                            : 'bg-[var(--theme-btn-secondary-bg)] border-[var(--theme-btn-secondary-border)] text-[var(--theme-btn-secondary-text)]'
                                    }`}
                                >
                                    <img src={r.url} alt="" className="w-[15px] h-[15px] object-contain" />
                                    <span>{r.count}</span>
                                </button>
                            );
                        })}
                    </div>

                    <div className="flex-1 overflow-y-auto bg-bg-box">
                        {reactionsLoading ? (
                            <div className="p-[20px] text-center text-text-muted italic">
                                {t('common.loading')}
                            </div>
                        ) : (
                            visibleReactions.map((r) => {
                                const users = reactorsMap[r.id] || reactorsMap[String(r.id)] || [];
                                return (
                                    <div key={r.id} className="border-b border-border last:border-b-0">
                                        {selectedStickerId === 'all' && (
                                            <div className="sticky top-0 bg-[#DAE2E8] dark:bg-bg-page border-b border-border py-[4px] px-[12px] flex items-center justify-between z-[5]">
                                                <div className="flex items-center gap-[6px]">
                                                    <img
                                                        src={r.url}
                                                        alt=""
                                                        className="w-[16px] h-[16px] object-contain"
                                                    />
                                                </div>
                                                <span className="bg-[#597DA3] dark:bg-theme-brand text-white text-[10px] px-[6px] py-[1px] font-bold tabular-nums">
                                                    {r.count}
                                                </span>
                                            </div>
                                        )}

                                        {users.length > 0 ? (
                                            users.map((u) => renderUserRow(u, `-${r.id}`))
                                        ) : (
                                            <div className="py-[10px] px-[12px] text-text-muted italic">
                                                {t('common.nothing_found')}
                                            </div>
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>
            )}
        </Modal>
    );
}