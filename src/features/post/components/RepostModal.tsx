import { useState, useEffect, useMemo, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import PostService from '@features/post/services/post.service';
import StickerService from '@/features/stickers/service/sticker.service';
import SpaceService from '@/services/space.service';
import Modal from '@/components/modals/Modal';
import SmartEditor from '@/components/editor/SmartEditor';
import IdentitySwitcher from '@/components/editor/IdentitySwitcher';
import Avatar from '@/components/ui/Avatar';
import Button from '@/components/ui/Button';
import UserDisplayName from '@/components/ui/UserDisplayName';
import PostItem from '@features/post/components/PostItem';
import { isEditorEmpty } from '@/utils/editorHelpers';
import { notifySuccess, notifyError } from '@/components/common/Notify';
import type { TipTapDoc } from '@/types/tiptap';
import type { SpaceData, SpacePost } from '@/types/space';
import type { PickerStickerPack } from '@components/editor/StickerPicker';

export interface RepostablePost extends SpacePost {
    author?: {
        username: string;
        name?: string;
        first_name?: string | null;
        last_name?: string | null;
        avatar?: string | null;
        personalization?: {
            username_color?: string | null;
        } | null;
    } | null;
    user?: {
        username: string;
        personalization?: {
            username_color?: string | null;
        } | null;
    } | null;
}

export interface RepostModalProps {
    isOpen: boolean;
    onClose: () => void;
    post: RepostablePost | null;
    onRepostSuccess?: (createdPost?: SpacePost) => void;
}

export default function RepostModal({
    isOpen,
    onClose,
    post,
    onRepostSuccess,
}: RepostModalProps) {
    const { t } = useTranslation();
    const { user } = useAuth();

    const [content, setContent] = useState<TipTapDoc | null>(null);
    const [authorUsername, setAuthorUsername] = useState<string>(user?.username || '');
    const [canComment, setCanComment] = useState<boolean>(true);
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

    useEffect(() => {
        if (isOpen) {
            setContent(null);
            setAuthorUsername(user?.username || '');
            setCanComment(true);
            setIsSubmitting(false);
        }
    }, [isOpen, post?.id, user?.username]);

    const { data: stickerPacks = [], isLoading: isStickersLoading } = useQuery<PickerStickerPack[]>({
        queryKey: ['my_sticker_packs'],
        queryFn: () =>
            new Promise<PickerStickerPack[]>((resolve) => {
                StickerService.getMyPacks()
                    .onSuccess((res) => {
                        const raw = res as { packs?: PickerStickerPack[]; data?: PickerStickerPack[] };
                        resolve(raw.packs || raw.data || []);
                    })
                    .onError(() => resolve([]));
            }),
        enabled: isOpen,
        staleTime: 5 * 60 * 1000,
    });

    const { data: managedSpaces = [] } = useQuery<SpaceData[]>({
        queryKey: ['my_managed_spaces', user?.username],
        queryFn: () =>
            new Promise<SpaceData[]>((resolve) => {
                SpaceService.getSpacesList({ tab: 'managed', per_page: 50 })
                    .onSuccess((res) => {
                        const list = Array.isArray(res.spaces)
                            ? res.spaces
                            : res.spaces?.data || [];
                        resolve(list);
                    })
                    .onError(() => resolve([]));
            }),
        enabled: isOpen && Boolean(user?.username),
        staleTime: 5 * 60 * 1000,
    });

    const ownedSpaces = useMemo(() => {
        const map = new Map<string, SpaceData>();
        managedSpaces.forEach((space) => {
            if (space?.username && !map.has(space.username)) {
                map.set(space.username, space);
            }
        });
        return Array.from(map.values());
    }, [managedSpaces]);

    const selectedSpace = useMemo(
        () => ownedSpaces.find((s) => s.username === authorUsername) || null,
        [ownedSpaces, authorUsername]
    );

    if (!post) return null;

    const handleSubmit = async () => {
        if (isSubmitting) return;
        setIsSubmitting(true);

        const emptyEditor = isEditorEmpty(content);
        const isSpaceRepost = Boolean(selectedSpace && user?.username && selectedSpace.username !== user.username);

        try {
            const res = await PostService.create({
                payload: !emptyEditor && content ? { text: content } : null,
                original_post_id: post.id,
                author_username: isSpaceRepost ? selectedSpace!.username : (user?.username || null),
                target_username: isSpaceRepost ? selectedSpace!.username : null,
                can_comment: canComment,
            });

            if (res && res.ok !== false && (!res.code || !res.code.startsWith('ERR_'))) {
                notifySuccess(
                    isSpaceRepost
                        ? t('post.repost_as_space_success')
                        : t('post.repost_success')
                );
                onRepostSuccess?.(res.post as SpacePost | undefined);
                onClose();
            } else {
                const errCode = res?.code || 'ERR_UNKNOWN';
                notifyError(t(`code.${errCode}`, { defaultValue: t('error.save_failed') }));
            }
        } catch {
            notifyError(t('code.ERR_NETWORK'));
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            void handleSubmit();
        }
    };

    const originalAuthorColor =
        post.author?.personalization?.username_color ||
        post.user?.personalization?.username_color ||
        undefined;

    const modalFooter = (
        <div className="w-full flex items-center justify-between gap-[10px]">
            <label className="inline-flex items-center gap-[6px] text-[11px] text-text-muted cursor-pointer select-none">
                <input
                    type="checkbox"
                    checked={canComment}
                    onChange={(e) => setCanComment(e.target.checked)}
                    disabled={isSubmitting}
                    className="cursor-pointer accent-theme-link"
                />
                <span>{t('post.allow_comments')}</span>
            </label>

            <div className="flex items-center gap-[8px]">
                <Button
                    type="button"
                    variant="secondary"
                    onClick={onClose}
                    disabled={isSubmitting}
                >
                    {t('action.cancel')}
                </Button>
                <Button
                    type="button"
                    variant="primary"
                    onClick={() => void handleSubmit()}
                    disabled={isSubmitting}
                >
                    {isSubmitting ? t('common.processing') : t('post.repost_submit')}
                </Button>
            </div>
        </div>
    );

    return (
        <Modal
            isOpen={isOpen}
            onClose={isSubmitting ? undefined : onClose}
            title={t('post.repost_modal_title')}
            sizeClass="modal-md"
            bodyClassName="!overflow-visible flex flex-col gap-[12px]"
            footer={modalFooter}
        >
            <div onKeyDown={handleKeyDown} className="flex flex-col gap-[12px]">
                {user && (
                    <div className="flex items-center gap-[10px]">
                        {ownedSpaces.length > 0 ? (
                            <IdentitySwitcher
                                currentUser={user}
                                ownedSpaces={ownedSpaces}
                                selectedUsername={authorUsername || user.username}
                                onChangeIdentity={setAuthorUsername}
                            />
                        ) : (
                            <div className="w-[38px] h-[38px] border border-border overflow-hidden shrink-0">
                                <Avatar user={user} className="w-full h-full object-cover" />
                            </div>
                        )}

                        <div className="flex flex-col min-w-0">
                            {selectedSpace ? (
                                <>
                                    <span className="text-[12px] font-bold text-theme-link truncate">
                                        {selectedSpace.name}
                                    </span>
                                    <span className="text-[10px] text-text-muted truncate">
                                        @{selectedSpace.username}
                                    </span>
                                </>
                            ) : (
                                <>
                                    <UserDisplayName
                                        user={user}
                                        showUsername={false}
                                        className="text-[12px]"
                                    />
                                    <span className="text-[10px] text-text-muted truncate">
                                        @{user.username}
                                    </span>
                                </>
                            )}
                        </div>
                    </div>
                )}

                <div
                    className={`bg-input-bg border border-border focus-within:border-theme-link transition-colors min-h-[76px] flex items-end ${
                        isSubmitting ? 'pointer-events-none opacity-70' : ''
                    }`}
                >
                    <SmartEditor
                        preset="post"
                        placeholder={t('post.add_repost_comment')}
                        value={content}
                        onChange={setContent}
                        stickerPacks={stickerPacks}
                        isStickersLoading={isStickersLoading}
                    />
                </div>

                <div
                    className="bg-bg-page border border-border border-l-[2px] p-[10px] max-h-[280px] overflow-y-auto"
                    style={originalAuthorColor ? { borderLeftColor: originalAuthorColor } : undefined}
                >
                    <PostItem
                        post={post}
                        isInner={true}
                        readonly={true}
                        depth={2}
                    />
                </div>
            </div>
        </Modal>
    );
}