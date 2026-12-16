import { Link, useSearchParams } from 'react-router';
import {
    useInfiniteQuery,
    useQueryClient,
    useMutation,
    type InfiniteData,
} from '@tanstack/react-query';
import { useContext, useState } from 'react';
import { useTranslation } from 'react-i18next';

import FeedService from '@services/feed.service';
import PostService, { type PostMutationResponse } from '@features/post/services/post.service';
import { notifyError } from '@components/common/Notify';

import { usePageTitle } from '@hooks/usePageTitle';
import PostItem from '@features/post/components/PostItem';
import InfiniteScrollList from '@components/common/InfiniteScrollList';
import { AuthContext } from '@context/AuthContext';
import Button from '@ui/Button';
import { SettingsIcon, EditIcon } from '@ui/Icons';
import FeedSettingsModal from '@components/modals/FeedSettingsModal';
import Tabs from '@ui/Tabs';
import CreatePostForm from '@features/post/components/CreatePostForm';
import ProcessingSkeleton, {
    type PendingPostMeta,
} from '@features/post/components/content/ProcessingSkeleton';
import type { ApiResponse } from '@/types/api';
import type { CreatePostPayload, PostAuthor, PostEntity } from '@features/post/types/post';
import { useTetroneDebug } from '@utils/debug';
import { FeedSkeleton, PostSkeleton } from '@ui/Skeleton'

export type FeedPostItem = PostEntity;

interface PaginationMeta {
    current_page: number;
    last_page: number;
}

interface FeedPageResponse {
    posts?: FeedPostItem[];
    meta?: PaginationMeta;
    view_token?: string | null;
}

interface FeedAuthUser extends PostAuthor {
    id?: number | string;
    username: string;
}

interface AuthContextValue {
    user?: FeedAuthUser | null;
}

interface FeedEmptyStateProps {
    activeTab: string;
    onViewGlobal: () => void;
}

function FeedEmptyState({ activeTab, onViewGlobal }: FeedEmptyStateProps) {
    const { t } = useTranslation();

    return (
        <div className="bg-bg-box border border-border p-[40px_20px] text-center text-[11px] text-text-main mt-[15px]">
            <h3 className="m-0 mb-[10px] text-[13px] font-bold text-theme-link">
                {t('common.welcome')}
            </h3>
            {activeTab === 'feed' ? (
                <>
                    <p className="m-0 mb-[20px] text-text-muted">{t('empty.feed')}</p>
                    <div className="flex items-center justify-center gap-[10px]">
                        <Button>
                            <Link
                                to="/friends?tab=all"
                                className="text-inherit no-underline hover:underline"
                            >
                                {t('feed.find_friends')}
                            </Link>
                        </Button>
                        <Button variant="secondary" onClick={onViewGlobal}>
                            {t('feed.view_global_feed')}
                        </Button>
                    </div>
                </>
            ) : (
                <p className="m-0 text-text-muted">{t('empty.feed')}</p>
            )}
        </div>
    );
}

export default function FeedPage() {
    const { t } = useTranslation();
    usePageTitle(t('common.posts'));

    const isDebug = useTetroneDebug();

    const [searchParams, setSearchParams] = useSearchParams();
    const activeTab = searchParams.get('tab') || 'feed';
    const hashtag = searchParams.get('hashtag') || null;
    const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);

    const authContext = useContext(AuthContext) as unknown as AuthContextValue | null;
    const authUser = authContext?.user ?? null;
    const queryClient = useQueryClient();

    const handleTabChange = (tab: string) => {
        if (activeTab === tab && !hashtag) return;
        setSearchParams({ tab });
    };

    const clearHashtag = () => {
        setSearchParams({ tab: activeTab });
    };

    const feedTabs = [
        { id: 'feed', label: t('feed.my_feed') },
        { id: 'global', label: t('feed.global_feed') },
    ];

    const settingsButton = (
        <button
            type="button"
            className="bg-transparent border-none cursor-pointer text-text-muted hover:text-theme-link p-[4px] outline-none flex items-center justify-center"
            onClick={() => setIsSettingsOpen(true)}
            title={t('settings.feed.title')}
        >
            <SettingsIcon width={16} height={16} />
        </button>
    );

const {
    data,
    isLoading,
    isError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    refetch,
} = useInfiniteQuery<
    FeedPageResponse,
    Error,
    InfiniteData<FeedPageResponse>,
    [string, string, string | null, boolean],
    number
>({
    queryKey: ['feed', activeTab, hashtag, isDebug],
    initialPageParam: 1,
    queryFn: async ({ pageParam = 1, signal }) => {
        const res = await FeedService.getFeed(activeTab, pageParam, signal, hashtag);
        const viewToken = res?.view_token ?? null;
        return {
            ...res,
            posts: Array.isArray(res?.posts)
                ? res.posts.map((post) => ({ ...post, view_token: viewToken }))
                : [],
        };
    },
    getNextPageParam: (lastPage) => {
        const meta = lastPage?.meta;
        return meta && meta.current_page < meta.last_page
            ? meta.current_page + 1
            : undefined;
    },
});

    const posts = data?.pages.flatMap((page) => page.posts ?? []) || [];

    const prependPostToFeed = (newPost?: FeedPostItem) => {
        if (!newPost || !newPost.id) return;
        queryClient.setQueryData<InfiniteData<FeedPageResponse>>(
            ['feed', activeTab, hashtag, isDebug],
            (oldData) => {
                if (!oldData) return oldData;
                const newPages = [...oldData.pages];
                if (newPages.length > 0) {
                    newPages[0] = {
                        ...newPages[0],
                        posts: [newPost, ...(newPages[0].posts || [])],
                    };
                }
                return { ...oldData, pages: newPages };
            }
        );
    };

    const createPostMutation = useMutation<ApiResponse<PostMutationResponse>, Error, CreatePostPayload>({
        mutationFn: (payload) => PostService.create(payload),
        onSuccess: (res) => {
            if (res && res.ok && res.post) {
                prependPostToFeed(res.post);
            } else {
                notifyError(t(`code.${res?.code || 'ERR_UNKNOWN'}`));
            }
        },
        onError: () => notifyError(t('code.ERR_NETWORK')),
    });

    return (
        <div className="flex flex-col font-tahoma">
            <Tabs
                tabs={feedTabs}
                activeTab={activeTab}
                onChange={handleTabChange}
                rightElement={settingsButton}
            />

            {hashtag && (
                <div className="bg-[rgba(91,155,213,0.05)] border border-theme-link p-[10px_15px] flex items-center justify-between text-[11px] text-text-main mb-[15px] mt-[10px]">
                    <span>
                        {t('feed.results_for_hashtag')}{' '}
                        <strong className="text-theme-link">#{hashtag}</strong>
                    </span>
                    <button
                        type="button"
                        className="bg-transparent border-none text-theme-link font-bold cursor-pointer hover:underline p-0 outline-none"
                        onClick={clearHashtag}
                    >
                        {t('action.clear')}
                    </button>
                </div>
            )}

            {authUser && !hashtag && activeTab === 'feed' && (
                <div className="mt-[15px] mb-[5px] bg-bg-box border border-border p-[15px]">
                    <div className="flex items-center gap-[8px] text-[11px] text-text-muted font-bold uppercase tracking-wider mb-[12px] pb-[8px] border-b border-border">
                        <EditIcon width={14} height={14} /> {t('feed.create_post_title')}
                    </div>

                    <CreatePostForm
                        currentUser={authUser}
                        onSubmitSuccess={async (formData: CreatePostPayload) => {
                            const res = await createPostMutation.mutateAsync(formData);
                            return Boolean(res?.ok);
                        }}
                        placeholder={t('feed.whats_new')}
                    />
                </div>
            )}

            {createPostMutation.isPending && (
                <ProcessingSkeleton
                    type="post"
                    author={authUser}
                    pendingMeta={(createPostMutation.variables?._meta as PendingPostMeta | null) ?? null}
                    label={t('post.uploading_media')}
                />
            )}

            <InfiniteScrollList
                itemsCount={posts.length}
                isLoadingInitial={isLoading}
                isLoadingMore={isFetchingNextPage}
                hasMore={Boolean(hasNextPage)}
                onLoadMore={fetchNextPage}
                error={isError}
                onRetry={refetch}
                loadingSkeleton={<FeedSkeleton count={3} />}
                loadMoreSkeleton={<PostSkeleton />}
                emptyState={
                    <FeedEmptyState
                        activeTab={activeTab}
                        onViewGlobal={() => handleTabChange('global')}
                    />
                }
                className={`flex flex-col w-full ${activeTab === 'global' ? 'mt-[15px]' : ''}`}
            >
                {posts.map((post) => {
                    const postOwner = post.user?.username ?? post.author?.username;
                    const isOwner = Boolean(
                        authUser?.username !== undefined &&
                            authUser?.username !== null &&
                            postOwner === authUser.username
                    );

                    return (
                        <PostItem
                            key={post.id}
                            post={post}
                            currentUserId={authUser?.id}
                            currentUsername={authUser?.username}
                            isOwner={isOwner}
                            onRepostSuccess={prependPostToFeed}
                            isFeed={true}
                        />
                    );
                })}
            </InfiniteScrollList>

            <FeedSettingsModal
                isOpen={isSettingsOpen}
                onClose={() => setIsSettingsOpen(false)}
            />
        </div>
    );
}