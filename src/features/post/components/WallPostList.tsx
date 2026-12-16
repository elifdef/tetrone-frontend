import PostItem from './PostItem';

export interface WallUserIdentity {
    id?: number | string;
    username?: string;
}

export interface WallPostEntity {
    id: number | string;
    [key: string]: unknown;
}

export interface WallPostListProps {
    posts?: WallPostEntity[] | null;
    authUser?: WallUserIdentity | null;
    profileUser?: WallUserIdentity | null;
    editingPostId?: number | string | null;
    saveEdit?: (postId: number | string, data: unknown) => void | Promise<void>;
    cancelEditing?: () => void;
    startEditing?: (post: WallPostEntity) => void;
    handleDelete?: (postId: number | string) => void | Promise<void>;
    handleRepostSuccess?: (post?: WallPostEntity) => void;
    handlePublishNow?: (postId: number | string) => void | Promise<void>;
    handlePinToggle?: (postId: number | string) => void | Promise<void>;
}

export default function WallPostList({
    posts,
    authUser,
    profileUser,
    startEditing,
    handleDelete,
    handleRepostSuccess,
    handlePublishNow,
    handlePinToggle,
}: WallPostListProps) {
    if (!posts || posts.length === 0) return null;

    const isOwner = Boolean(
        authUser?.username !== undefined &&
            authUser?.username !== null &&
            profileUser?.username !== undefined &&
            profileUser?.username !== null &&
            authUser.username === profileUser.username
    );

    return (
        <div className="flex flex-col gap-[15px]">
            {posts.map((post) => (
                <PostItem
                    key={post.id}
                    post={post}
                    currentUsername={authUser?.username}
                    isOwner={isOwner}
                    onEdit={startEditing}
                    onDelete={handleDelete}
                    onRepostSuccess={handleRepostSuccess}
                    onPublishNow={handlePublishNow}
                    onPinToggle={handlePinToggle}
                />
            ))}
        </div>
    );
}