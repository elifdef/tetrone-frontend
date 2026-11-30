import { useState } from 'react';
import { usePostMedia } from '@features/post/hooks/usePostMedia';
import { isOnlyStickers } from '@utils/editorHelpers';
import RichText from '@common/RichText';
import PostGallery from './PostGallery';
import PostVideos, { type YouTubeVideoItem } from './PostVideos';
import PostAudios from './PostAudios';
import PostDocuments, { type PostDocumentItem } from './PostDocuments';
import PostPoll from './PostPoll';
import PhotoModal from '@components/modals/PhotoModal';
import type { AudioDocument } from '@ui/AudioTrack';
import type { PostAttachment, PostEntity } from '@features/post/types/post';
import type { TipTapDoc } from '@/types/user';

export interface PostContentProps {
    content?: TipTapDoc | Record<string, unknown> | string | null;
    post?: PostEntity | null;
    onUpdate?: (updatedPost?: Partial<PostEntity>) => void;
    isOwner?: boolean;
    className?: string;
}

interface PostMediaParsed {
    content: TipTapDoc | Record<string, unknown> | string | null | undefined;
    local: {
        videos: PostAttachment[];
        images: PostAttachment[];
        audios: AudioDocument[];
        documents: PostDocumentItem[];
    };
    external: {
        youtube: YouTubeVideoItem[];
    };
}

export default function PostContent({
    content: originalContent,
    post,
    onUpdate,
    isOwner,
    className,
}: PostContentProps) {
    const { content, local, external } = usePostMedia(
        originalContent,
        post?.attachments,
        { removed_previews: post?.youtube_settings?.removed_previews }
    ) as PostMediaParsed;

    const [selectedImageId, setSelectedImageId] = useState<number | string | null>(null);
    const bigStickersClass = isOnlyStickers(content) ? 'post-only-stickers' : '';

    return (
        <div className={`text-[11px] leading-[1.4] ${bigStickersClass} ${className || ''}`}>
            <RichText text={content} />

            {post?.poll && post.id !== undefined && (
                <PostPoll poll={post.poll} postId={post.id} isOwner={isOwner} />
            )}

            <PostVideos localVideos={local.videos} youtubeVideos={external.youtube} />
            <PostGallery images={local.images} onMediaClick={setSelectedImageId} />
            <PostAudios audios={local.audios} postId={post?.id} />
            <PostDocuments documents={local.documents} />

            {selectedImageId !== null && (
                <PhotoModal
                    isOpen={selectedImageId !== null}
                    mediaId={selectedImageId}
                    post={post}
                    onClose={() => setSelectedImageId(null)}
                    onUpdate={onUpdate}
                />
            )}
        </div>
    );
}