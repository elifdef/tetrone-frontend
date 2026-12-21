import type { ReactNode } from 'react';
import type { TipTapDoc, UserData } from '@/types/user';
import type { SpaceData, SpacePost } from '@/types/space';
import type { SharedEntityData, SharedEntityType } from '@/types/chat';

export interface ShareableEntityInput {
    type: SharedEntityType;
    id: string | number;
}

export interface PostAuthor {
    id?: number | string;
    username: string;
    name?: string;
    first_name?: string | null;
    last_name?: string | null;
    avatar?: string | null;
    gender?: number | null;
    personalization?: {
        username_color?: string | null;
        [key: string]: unknown;
    } | null;
}

export interface PostAttachment {
    id: number | string;
    post_id?: number | string;
    type?: 'image' | 'video' | 'audio' | 'document' | string;
    url: string;
    file_url?: string;
    cover_url?: string | null;
    sort_order?: number;
    file_name?: string;
    original_name?: string;
    file_size?: number;
    status?: 'processing' | 'ready' | 'failed' | string;
    is_spoiler?: boolean;
    is_nsfw?: boolean;
    width?: number;
    height?: number;
    meta?: {
        width?: number;
        height?: number;
        [key: string]: unknown;
    } | null;
    [key: string]: unknown;
}

export interface PostReactionItem {
    id: number | string;
    url?: string;
    count: number;
    me?: boolean;
}

export interface ReactionConfig {
    max_limit: number;
    allowed_packs?: number[] | null;
    blocked_packs?: number[] | null;
}

export interface PollOption {
    id: number | string;
    text: string;
    is_correct?: boolean;
}

export interface PollVoter {
    id: number | string;
    username: string;
    first_name?: string | null;
    last_name?: string | null;
    avatar?: string | null;
}

export interface PollData {
    question: string | null;
    type: 'regular' | 'quiz' | string;
    is_anonymous: boolean;
    can_change_vote: boolean;
    is_multiple_choice: boolean;
    is_closed: boolean;
    options: PollOption[];
    explanation: string | null;
    results: Record<string | number, number>;
    voters: Record<string | number, PollVoter[]>;
    voted_option_ids: Array<number | string>;
    total_voters_count: number;
}

export interface PollDraftOption {
    id?: number | string;
    text: string;
    is_correct?: boolean;
}

export interface PollDraftData {
    question: string;
    type?: 'regular' | 'quiz' | string;
    is_anonymous?: boolean;
    is_multiple_choice?: boolean;
    can_change_vote?: boolean;
    explanation?: string | null;
    options: PollDraftOption[];
}

export interface PostEntity extends SpacePost {
    content?: TipTapDoc | Record<string, unknown> | string | null;
    is_avatar_update?: boolean;
    youtube_settings?: {
        removed_previews?: string[];
        [key: string]: unknown;
    };
    poll?: PollData | null;
    original_post_id?: string | number | null;
    shareable_type?: SharedEntityType | null;
    shareable_id?: string | number | null;
    shareable?: SharedEntityData | null;
    attachments?: PostAttachment[];
    created_at?: string | null;
    updated_at?: string | null;
    author_type?: 'user' | 'space' | string;
    author?: PostAuthor | null;
    target_type?: 'user' | 'space' | string | null;
    target?: PostAuthor | null;
    creator?: PostAuthor | null;
    user?: PostAuthor | null;
    likes_count?: number;
    comments_count?: number;
    reposts_count?: number;
    is_liked?: boolean;
    views_count?: number;
    original_post?: PostEntity | null;
    is_repost?: boolean;
    reactions?: PostReactionItem[];
    reaction_config?: ReactionConfig | null;
    is_checked?: boolean | null;
    is_published?: boolean;
    published_at?: string | null;
    is_pinned?: boolean;
    can_comment?: boolean;
    recent_comments?: unknown[];
    view_token?: string | null;
    feed_debug?: PostFeedDebug | null;
    [key: string]: unknown;
}

export interface PostUploadFile extends File {
    is_spoiler?: boolean;
    is_nsfw?: boolean;
    custom_title?: string;
    custom_cover?: File | Blob | null;
}

export interface CreatePostPayload {
    payload?: TipTapDoc | Record<string, unknown> | object | null;
    space_username?: string | null;
    is_posted_as_space?: boolean;
    target_username?: string | null;
    author_username?: string | null;
    original_post_id?: number | string | null;
    shareable_type?: SharedEntityType | null;
    shareable_id?: string | number | null;
    published_at?: string | Date | null;
    can_comment?: boolean;
    images?: PostUploadFile[];
    _meta?: Record<string, unknown> | object | null;
    [key: string]: unknown;
}

export interface UpdatePostPayload {
    payload?: TipTapDoc | Record<string, unknown> | object | null;
    images?: PostUploadFile[];
    deletedMedia?: Array<string | number>;
    published_at?: string | null;
}

export interface PostItemProps {
    post: PostEntity;
    onEdit?: (post: PostEntity) => void;
    onDelete?: (postId: number | string) => void;
    isOwner?: boolean;
    currentUserId?: number | string | null;
    currentUsername?: string | null;
    onLikeToggle?: (postId: number | string, isLiked?: boolean) => void;
    onRepostSuccess?: (createdPost?: SpacePost) => void;
    isInner?: boolean;
    readonly?: boolean;
    depth?: number;
    isAdmin?: boolean;
    onPublishNow?: (postId: number | string) => void;
    onPinToggle?: (postId: number | string) => void;
    isFeed?: boolean;
    viewToken?: string | null;
}

export interface CreatePostFormProps {
    onSubmitSuccess: (finalData: CreatePostPayload) => Promise<boolean> | boolean;
    space?: SpaceData | null;
    isSpaceAdmin?: boolean;
    targetUsername?: string | null;
    currentUser?: PostAuthor | UserData | null;
    onToggleScheduled?: (() => void) | null;
    showScheduled?: boolean;
    setShowScheduled?: (value: boolean) => void;
    hasScheduledPosts?: boolean;
    placeholder?: string;
}

export interface EditPostModalProps {
    isOpen: boolean;
    onClose: () => void;
    post: PostEntity | null;
    onSaveSuccess?: (postId?: number | string, editData?: UpdatePostPayload) => Promise<unknown> | unknown;
}

export interface PollCreatorProps {
    initialData?: PollDraftData | null;
    onSave: (pollData: PollDraftData) => void;
    onCancel: () => void;
}

export interface PollCreatorModalProps {
    isOpen: boolean;
    onClose: () => void;
    pollData?: PollDraftData | null;
    onSave: (pollData: PollDraftData) => void;
}

export interface PollVotersModalProps {
    isOpen: boolean;
    onClose: () => void;
    pollData: Record<string | number, PollVoter[]> | null;
    optionsToRender: PollOption[];
    results: Record<string | number, number>;
    pollQuestion?: string | null;
    totalVoters: number;
    scrollToOptionId?: number | string | null;
    isLoadingInitial?: boolean;
    isLoadingMore?: boolean;
    hasMore?: boolean;
    onLoadMore?: () => void;
    error?: unknown;
    onRetry?: () => void;
}

export interface RepostModalProps {
    isOpen: boolean;
    onClose: () => void;
    post?: PostEntity | null;
    shareable?: ShareableEntityInput | null;
    preview?: ReactNode;
    onRepostSuccess?: (createdPost?: SpacePost) => void;
}

export interface PostInteractionUser {
    id?: number | string;
    username: string;
    first_name?: string | null;
    last_name?: string | null;
    avatar?: string | null;
    is_friend?: boolean;
    is_me?: boolean;
    personalization?: {
        username_color?: string | null;
        [key: string]: unknown;
    } | null;
}
export interface FeedDebugRank {
    es_position: number | null;
    final_position: number;
    diversified_shift: number;
}

export interface FeedDebugBreakdown {
    query_boost?: number;
    base_score?: number;
    engagement_contribution?: number;
    text_quality_contribution?: number;
    tag_and_word_bonuses?: Record<string, number>;
    multipliers?: Record<string, number>;
    time_decay?: number;
    [key: string]: unknown;
}

export interface PostFeedDebug {
    feed_type: 'personal' | 'global' | string;
    feed_mode: 'smart' | 'strict_chrono' | string;
    final_score: number | null;
    rank: FeedDebugRank;
    reasons: string[];
    breakdown: FeedDebugBreakdown | null;
    raw_explanation?: Record<string, unknown> | null;
    [key: string]: unknown;
}