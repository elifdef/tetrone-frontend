import {
    useContext,
    useState,
    useMemo,
    type Dispatch,
    type SetStateAction,
} from 'react';
import { useTranslation } from 'react-i18next';
import { AuthContext } from '@context/AuthContext';
import { useUserWall } from '../hooks/useUserWall';
import WallHeader from './WallHeader';
import CreatePostForm from './CreatePostForm';
import WallPostList from './WallPostList';
import InfiniteScrollList from '@common/InfiniteScrollList';
import EditPostModal from './modals/EditPostModal';
import ProcessingSkeleton, { type PendingPostMeta } from './content/ProcessingSkeleton';
import type { PostAuthor } from '@features/post/types/post';
import { FeedSkeleton, PostSkeleton } from '@ui/Skeleton'

export interface ProfileUserPermissions {
    can_post_on_wall?: boolean;
    [key: string]: unknown;
}

export interface WallProfileUser {
    id: number | string;
    username: string;
    first_name?: string;
    last_name?: string;
    avatar_url?: string | null;
    is_private?: boolean;
    permissions?: ProfileUserPermissions | null;
    [key: string]: unknown;
}

export interface WallPostRecord {
    id: number | string;
    is_published?: boolean;
    is_pinned?: boolean;
    created_at?: string | null;
    updated_at?: string | null;
    [key: string]: unknown;
}

export type WallFilterMode = 'all' | 'scheduled';

export interface UseUserWallResult {
    posts: WallPostRecord[];
    countPosts: number;
    isPageLoading: boolean;
    isLoadingMore: boolean;
    hasMore: boolean;
    loadMore: () => void;
    isCreatingPost: boolean;
    pendingPostMeta: PendingPostMeta | null;
    createPost: (data: unknown) => Promise<unknown> | void;
    editingPostId: number | string | null;
    startEditing: (post: WallPostRecord) => void;
    cancelEditing: () => void;
    saveEdit: (postId: number | string, data: unknown) => Promise<void> | void;
    handleDelete: (postId: number | string) => Promise<void> | void;
    handleRepostSuccess: (post?: WallPostRecord) => void;
    handlePublishNow: (postId: number | string) => Promise<void> | void;
    handlePinToggle: (postId: number | string) => Promise<void> | void;
}

export interface UserWallProps {
    profileUser: WallProfileUser;
    isOwnProfile?: boolean;
}

interface WallAuthUser extends PostAuthor {
    id?: number | string;
    username: string;
}

interface AuthContextValue {
    user?: WallAuthUser | null;
}

interface WallHeaderExtendedProps {
    postsCount: number;
    showScheduled?: boolean;
    onToggleScheduled?: (() => void) | null;
    hasScheduledPosts?: boolean;
}

interface CreatePostFormExtendedProps {
    onSubmitSuccess: (data: unknown) => Promise<unknown> | void;
    onToggleScheduled?: (() => void) | null;
    showScheduled?: boolean;
    setShowScheduled?: Dispatch<SetStateAction<boolean>>;
    currentUser?: WallAuthUser | null;
    hasScheduledPosts?: boolean;
}

const TypedWallHeader = WallHeader as React.ComponentType<WallHeaderExtendedProps>;
const TypedCreatePostForm = CreatePostForm as React.ComponentType<CreatePostFormExtendedProps>;

export default function UserWall({ profileUser, isOwnProfile = false }: UserWallProps) {
    const authContext = useContext(AuthContext) as unknown as AuthContextValue | null;
    const authUser = authContext?.user ?? null;
    const { t } = useTranslation();

    const [showScheduled, setShowScheduled] = useState<boolean>(false);

    const wallMode: WallFilterMode = showScheduled ? 'scheduled' : 'all';
    const wallData = useUserWall(profileUser, wallMode) as unknown as UseUserWallResult;

    const hasScheduledPosts = useMemo<boolean>(
        () => wallData.posts.some((p) => p.is_published === false),
        [wallData.posts]
    );

    if (profileUser.is_private && !isOwnProfile) {
        return null;
    }

    const canWriteOnWall = Boolean(profileUser.permissions?.can_post_on_wall);
    const toggleScheduledHandler = isOwnProfile
        ? () => setShowScheduled((prev) => !prev)
        : null;

    const editingPost = wallData.editingPostId
        ? wallData.posts.find((p) => p.id === wallData.editingPostId) ?? null
        : null;

    return (
        <div className="bg-bg-box border border-border p-[15px] mt-[15px] max-md:mx-[-10px] max-md:border-x-0">
            <TypedWallHeader
                postsCount={wallData.countPosts}
                showScheduled={showScheduled}
                onToggleScheduled={toggleScheduledHandler}
                hasScheduledPosts={hasScheduledPosts}
            />

            {canWriteOnWall ? (
                <TypedCreatePostForm
                    onSubmitSuccess={wallData.createPost}
                    onToggleScheduled={toggleScheduledHandler}
                    showScheduled={showScheduled}
                    setShowScheduled={setShowScheduled}
                    currentUser={authUser}
                    hasScheduledPosts={hasScheduledPosts}
                />
            ) : (
                authUser &&
                !isOwnProfile &&
                !showScheduled && (
                    <div className="text-center text-text-muted p-[30px_20px] text-[13px] w-full box-border bg-bg-box my-[20px] mx-auto max-w-[500px]">
                        <span className="text-text-muted">{t('privacy.wall_posting_disabled')}</span>
                    </div>
                )
            )}

            {wallData.isCreatingPost && (
                <ProcessingSkeleton
                    type="post"
                    author={authUser}
                    pendingMeta={wallData.pendingPostMeta}
                    label={t('post.uploading_media')}
                />
            )}

            <InfiniteScrollList
                itemsCount={wallData.posts.length}
                isLoadingInitial={wallData.isPageLoading}
                isLoadingMore={wallData.isLoadingMore}
                hasMore={wallData.hasMore}
                onLoadMore={wallData.loadMore}
                loadingSkeleton={<FeedSkeleton count={3} />}
                loadMoreSkeleton={<PostSkeleton />}
                emptyState={
                    !wallData.isCreatingPost && (
                        <div className="text-center text-text-muted p-[30px_20px] text-[13px] w-full box-border bg-bg-box my-[20px] mx-auto max-w-[500px]">
                            {showScheduled ? t('empty.no_scheduled_posts') : t('empty.wall')}
                        </div>
                    )
                }
            >
                <WallPostList
                    posts={wallData.posts}
                    authUser={authUser}
                    profileUser={profileUser}
                    editingPostId={wallData.editingPostId}
                    saveEdit={wallData.saveEdit}
                    cancelEditing={wallData.cancelEditing}
                    startEditing={wallData.startEditing}
                    handleDelete={wallData.handleDelete}
                    handleRepostSuccess={wallData.handleRepostSuccess}
                    handlePublishNow={wallData.handlePublishNow}
                    handlePinToggle={wallData.handlePinToggle}
                />
            </InfiniteScrollList>

            {editingPost && (
                <EditPostModal
                    isOpen={true}
                    onClose={wallData.cancelEditing}
                    post={editingPost}
                    onSaveSuccess={(postId, editData) => {
                        if (postId !== undefined && editData !== undefined) {
                            return wallData.saveEdit(postId, editData);
                        }
                    }}
                />
            )}
        </div>
    );
}