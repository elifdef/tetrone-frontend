import { useCallback, useState } from 'react';
import {
    useInfiniteQuery,
    useMutation,
    useQueryClient,
    type InfiniteData,
} from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { notifyError, notifySuccess } from '@common/Notify';
import { useModal } from '@context/ModalContext';
import PostService from '@features/post/services/post.service';
import type { PendingPostMeta } from '@features/post/components/content/ProcessingSkeleton';
import type { UpdatePostPayload } from '@features/post/types/post';

export type WallTabMode = 'all' | 'scheduled';

export interface WallProfileTarget {
    id?: number | string;
    username?: string;
}

export interface WallPostItem {
    id: number | string;
    is_published?: boolean;
    is_pinned?: boolean;
    published_at?: string | null;
    created_at?: string | null;
    updated_at?: string | null;
    view_token?: string | null;
    [key: string]: unknown;
}

export interface WallPaginationMeta {
    current_page: number;
    last_page: number;
    total?: number;
}

export interface WallPostsPageResponse {
    posts?: WallPostItem[];
    meta?: WallPaginationMeta;
    view_token?: string | null;
}

export interface CreateWallPostInput {
    _meta?: PendingPostMeta | null;
    [key: string]: unknown;
}

export interface WallPostMutationResponse {
    ok?: boolean;
    code?: string;
    post?: WallPostItem;
    data?: WallPostItem;
}

export interface UseUserWallReturn {
    posts: WallPostItem[];
    countPosts: number;
    isPageLoading: boolean;
    hasMore: boolean;
    isLoadingMore: boolean;
    isCreatingPost: boolean;
    pendingPostMeta: PendingPostMeta | null;
    loadMore: () => Promise<unknown>;
    createPost: (postData: CreateWallPostInput) => Promise<boolean>;
    handleDelete: (postId: number | string) => Promise<void>;
    editingPostId: number | string | null;
    handleRepostSuccess: (newPost?: WallPostItem) => void;
    startEditing: (post: WallPostItem) => void;
    cancelEditing: () => void;
    saveEdit: (postId: number | string, updateData: UpdatePostPayload) => Promise<WallPostMutationResponse>;
    handlePublishNow: (postId: number | string) => Promise<void>;
    handlePinToggle: (postId: number | string) => Promise<void>;
}

type WallQueryKey = readonly ['wall', string | undefined, WallTabMode];

export const useUserWall = (
    profileUser: WallProfileTarget | null | undefined,
    activeTab: WallTabMode = 'all'
): UseUserWallReturn => {
    const { t } = useTranslation();
    const { openConfirm } = useModal();
    const queryClient = useQueryClient();

    const queryKey: WallQueryKey = ['wall', profileUser?.username, activeTab];
    const [editingPostId, setEditingPostId] = useState<number | string | null>(null);

    const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery<
        WallPostsPageResponse,
        Error,
        InfiniteData<WallPostsPageResponse>,
        WallQueryKey,
        number
    >({
        queryKey,
        queryFn: async ({ pageParam = 1 }) => {
            const res = await PostService.getUserPosts(
                profileUser?.username ?? '',
                pageParam,
                activeTab
            );
            const viewToken = res?.view_token ?? null;
            return {
                ...res,
                posts: Array.isArray(res?.posts)
                    ? res.posts.map((post) => ({
                          ...post,
                          view_token: viewToken,
                      }))
                    : [],
            };
        },
        getNextPageParam: (lastPage) => {
            const meta = lastPage?.meta;
            return meta && meta.current_page < meta.last_page
                ? meta.current_page + 1
                : undefined;
        },
        initialPageParam: 1,
        enabled: Boolean(profileUser?.username),
    });

    const posts = data?.pages.flatMap((page) => page.posts || []) || [];
    const countPosts = data?.pages[0]?.meta?.total || 0;

    const createMutation = useMutation<WallPostMutationResponse, Error, CreateWallPostInput>({
        mutationFn: (postData) =>
            PostService.create({
                ...postData,
                target_username: profileUser?.username,
            }),
        onSuccess: (res) => {
            if (res && res.ok) {
                const createdPost = res.post;

                if (createdPost && createdPost.is_published === false && activeTab !== 'scheduled') {
                    queryClient.invalidateQueries({
                        queryKey: ['wall', profileUser?.username, 'scheduled'],
                    });
                    return;
                }

                queryClient.setQueryData<InfiniteData<WallPostsPageResponse>>(
                    queryKey,
                    (oldData) => {
                        if (!oldData) return oldData;
                        const newPages = [...oldData.pages];

                        if (newPages.length > 0 && createdPost) {
                            const currentPosts = newPages[0].posts || [];

                            if (currentPosts.length > 0 && currentPosts[0].is_pinned) {
                                newPages[0] = {
                                    ...newPages[0],
                                    posts: [currentPosts[0], createdPost, ...currentPosts.slice(1)],
                                };
                            } else {
                                newPages[0] = {
                                    ...newPages[0],
                                    posts: [createdPost, ...currentPosts],
                                };
                            }
                        }
                        return { ...oldData, pages: newPages };
                    }
                );
            } else {
                notifyError(t(`code.${res?.code || 'ERR_UNKNOWN'}`));
            }
        },
    });

    const pinMutation = useMutation<WallPostMutationResponse, Error, number | string>({
        mutationFn: (postId) => PostService.togglePin(postId),
        onSuccess: (res, pinnedId) => {
            if (res && res.ok) {
                queryClient.setQueryData<InfiniteData<WallPostsPageResponse>>(
                    queryKey,
                    (oldData) => {
                        if (!oldData) return oldData;

                        let allPosts = oldData.pages.flatMap((page) => page.posts || []);
                        const isPinning = res.code === 'POST_PINNED';

                        allPosts = allPosts.map((p) => ({
                            ...p,
                            is_pinned: p.id === pinnedId ? isPinning : false,
                        }));

                        allPosts.sort((a, b) => {
                            if (a.is_pinned) return -1;
                            if (b.is_pinned) return 1;
                            const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
                            const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
                            return timeB - timeA;
                        });

                        let offset = 0;
                        const newPages = oldData.pages.map((page) => {
                            const length = page.posts ? page.posts.length : 0;
                            const pagePosts = allPosts.slice(offset, offset + length);
                            offset += length;
                            return { ...page, posts: pagePosts };
                        });

                        return { ...oldData, pages: newPages };
                    }
                );
            } else {
                notifyError(t(`code.${res?.code || 'ERR_UNKNOWN'}`));
            }
        },
    });

    const editMutation = useMutation<
        WallPostMutationResponse,
        Error,
        { postId: number | string; updateData: UpdatePostPayload }
    >({
        mutationFn: ({ postId, updateData }) => PostService.update(postId, updateData),
        onSuccess: (res, variables) => {
            if (res && res.ok) {
                const updatedPost = res.post || res.data;
                if (updatedPost) {
                    queryClient.setQueryData<InfiniteData<WallPostsPageResponse>>(
                        queryKey,
                        (oldData) => {
                            if (!oldData) return oldData;

                            return {
                                ...oldData,
                                pages: oldData.pages.map((page) => ({
                                    ...page,
                                    posts: (page.posts || []).map((p) =>
                                        p.id === variables.postId ? updatedPost : p
                                    ),
                                })),
                            };
                        }
                    );
                }
                notifySuccess(t(`code.${res.code || 'SUCCESS'}`));
                setEditingPostId(null);
            } else {
                notifyError(t(`code.${res?.code || 'ERR_UNKNOWN'}`));
            }
        },
    });

    const deleteMutation = useMutation<WallPostMutationResponse, Error, number | string>({
        mutationFn: (postId) => PostService.delete(postId),
        onSuccess: (res, deletedId) => {
            if (res && res.ok) {
                queryClient.setQueryData<InfiniteData<WallPostsPageResponse>>(
                    queryKey,
                    (oldData) => {
                        if (!oldData) return oldData;
                        return {
                            ...oldData,
                            pages: oldData.pages.map((page) => ({
                                ...page,
                                posts: (page.posts || []).filter((p) => p.id !== deletedId),
                            })),
                        };
                    }
                );
            } else {
                notifyError(t(`code.${res?.code || 'ERR_UNKNOWN'}`));
            }
        },
    });

    const publishNowMutation = useMutation<WallPostMutationResponse, Error, number | string>({
        mutationFn: (postId) => PostService.publishNow(postId),
        onSuccess: (res, publishedId) => {
            if (res && res.ok) {
                queryClient.setQueryData<InfiniteData<WallPostsPageResponse>>(
                    queryKey,
                    (oldData) => {
                        if (!oldData) return oldData;
                        return {
                            ...oldData,
                            pages: oldData.pages.map((page) => ({
                                ...page,
                                posts:
                                    activeTab === 'scheduled'
                                        ? (page.posts || []).filter((p) => p.id !== publishedId)
                                        : (page.posts || []).map((p) =>
                                              p.id === publishedId
                                                  ? {
                                                        ...p,
                                                        is_published: true,
                                                        published_at: null,
                                                    }
                                                  : p
                                          ),
                            })),
                        };
                    }
                );
                notifySuccess(t('post.published_success'));
            } else {
                notifyError(t(`code.${res?.code || 'ERR_UNKNOWN'}`));
            }
        },
    });

    const createPost = async (postData: CreateWallPostInput): Promise<boolean> => {
        const res = await createMutation.mutateAsync(postData);
        return Boolean(res && res.ok);
    };

    const saveEdit = async (
        postId: number | string,
        updateData: UpdatePostPayload
    ): Promise<WallPostMutationResponse> => editMutation.mutateAsync({ postId, updateData });

    const handleDelete = useCallback(
        async (postId: number | string): Promise<void> => {
            const isConfirmed = await openConfirm(t('action.delete'));
            if (!isConfirmed) return;
            await deleteMutation.mutateAsync(postId);
        },
        [openConfirm, t, deleteMutation]
    );

    const handlePublishNow = useCallback(
        async (postId: number | string): Promise<void> => {
            const isConfirmed = await openConfirm(t('post.confirm_publish_now'));
            if (!isConfirmed) return;
            await publishNowMutation.mutateAsync(postId);
        },
        [openConfirm, t, publishNowMutation]
    );

    const handlePinToggle = useCallback(
        async (postId: number | string): Promise<void> => {
            await pinMutation.mutateAsync(postId);
        },
        [pinMutation]
    );

    const handleRepostSuccess = (newPost?: WallPostItem): void => {
        if (!newPost) return;
        queryClient.setQueryData<InfiniteData<WallPostsPageResponse>>(queryKey, (oldData) => {
            if (!oldData) return oldData;
            const newPages = [...oldData.pages];
            if (newPages.length > 0) {
                newPages[0] = { ...newPages[0], posts: [newPost, ...(newPages[0].posts || [])] };
            }
            return { ...oldData, pages: newPages };
        });
    };

    return {
        posts,
        countPosts,
        isPageLoading: isLoading,
        hasMore: Boolean(hasNextPage),
        isLoadingMore: isFetchingNextPage,
        isCreatingPost: createMutation.isPending,
        pendingPostMeta: createMutation.variables?._meta || null,
        loadMore: fetchNextPage,
        createPost,
        handleDelete,
        editingPostId,
        handleRepostSuccess,
        startEditing: (post: WallPostItem) => setEditingPostId(post.id),
        cancelEditing: () => setEditingPostId(null),
        saveEdit,
        handlePublishNow,
        handlePinToggle,
    };
};