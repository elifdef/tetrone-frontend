import {
    useState,
    useEffect,
    useMemo,
    useRef,
    type KeyboardEvent,
    type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/app/providers/auth-context';
import { isSpaceStaffRole } from '@/context/space-context';
import PostService from '@features/post/services/post.service';
import StickerService from '@/features/stickers/service/sticker.service';
import SpaceService from '@/services/space.service';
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
import type {
    CreatePostPayload,
    PostEntity,
    ShareableEntityInput,
} from '@features/post/types/post';

export interface ShareToWallPanelProps {
    shareable: ShareableEntityInput;
    post?: PostEntity | null;
    titlePreview?: string;
    wallPreview?: ReactNode;
    onRepostSuccess?: (createdPost?: SpacePost) => void;
    onClose: () => void;
    onBusyChange?: (busy: boolean) => void;
}

function getErrorCode(err: unknown): string | null {
    if (typeof err === 'object' && err !== null && 'code' in err) {
        const value = err.code;
        if (typeof value === 'string' && value.length > 0) {
            return value;
        }
    }
    return null;
}

export default function ShareToWallPanel({
    shareable,
    post = null,
    titlePreview = '',
    wallPreview = null,
    onRepostSuccess,
    onClose,
    onBusyChange,
}: ShareToWallPanelProps) {
    const { t } = useTranslation();
    const { user } = useAuth();
    const isMountedRef = useRef<boolean>(true);

    const [content, setContent] = useState<TipTapDoc | null>(null);
    const [authorUsername, setAuthorUsername] = useState<string>(user?.username ?? '');
    const [targetSpaceUsername, setTargetSpaceUsername] = useState<string | null>(null);
    const [canComment, setCanComment] = useState<boolean>(true);
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
        };
    }, []);

    useEffect(() => {
        onBusyChange?.(isSubmitting);
    }, [isSubmitting, onBusyChange]);

    useEffect(() => () => {
        onBusyChange?.(false);
    }, [onBusyChange]);

    useEffect(() => {
        setContent(null);
        setAuthorUsername(user?.username ?? '');
        setTargetSpaceUsername(null);
        setCanComment(true);
        setIsSubmitting(false);
    }, [shareable.type, shareable.id, post?.id, user?.username]);

    const { data: stickerPacks = [], isLoading: isStickersLoading } = useQuery<
        PickerStickerPack[]
    >({
        queryKey: ['my_sticker_packs'],
        queryFn: () =>
            new Promise<PickerStickerPack[]>((resolve) => {
                StickerService.getMyPacks()
                    .onSuccess((res) => {
                        const rawPacks = res.packs ?? [];
                        if (rawPacks.length > 0) {
                            resolve(
                                rawPacks.map((pack) => ({
                                    ...pack,
                                    stickers: pack.stickers?.map((s) => ({
                                        ...s,
                                        keywords: s.keywords ?? undefined,
                                    })),
                                }))
                            );
                            return;
                        }
                        resolve(res.data ?? []);
                    })
                    .onError(() => resolve([]));
            }),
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
                            : res.spaces.data;
                        resolve(list);
                    })
                    .onError(() => resolve([]));
            }),
        enabled: Boolean(user?.username),
        staleTime: 5 * 60 * 1000,
    });

    const { data: memberSpaces = [] } = useQuery<SpaceData[]>({
        queryKey: ['my_member_spaces', user?.username],
        queryFn: () =>
            new Promise<SpaceData[]>((resolve) => {
                SpaceService.getSpacesList({ tab: 'my', per_page: 50 })
                    .onSuccess((res) => {
                        const list = Array.isArray(res.spaces)
                            ? res.spaces
                            : res.spaces.data;
                        resolve(list);
                    })
                    .onError(() => resolve([]));
            }),
        enabled: Boolean(user?.username),
        staleTime: 5 * 60 * 1000,
    });

    const ownedSpaces = useMemo<SpaceData[]>(() => {
        const map = new Map<string, SpaceData>();
        managedSpaces.forEach((space) => {
            if (space.username && !map.has(space.username)) {
                map.set(space.username, space);
            }
        });
        return Array.from(map.values());
    }, [managedSpaces]);

    const eligibleTargetSpaces = useMemo<SpaceData[]>(() => {
        const managedUsernames = new Set(ownedSpaces.map((space) => space.username));
        const map = new Map<string, SpaceData>();

        [...ownedSpaces, ...memberSpaces].forEach((space) => {
            if (!space.username || map.has(space.username)) return;

            const isStaff =
                isSpaceStaffRole(space.member_role) || managedUsernames.has(space.username);
            if (space.is_member === false && !managedUsernames.has(space.username)) return;
            if (space.posting_rule === 'admins' && !isStaff) return;

            map.set(space.username, space);
        });

        return Array.from(map.values());
    }, [ownedSpaces, memberSpaces]);

    const selectedSpace = useMemo<SpaceData | null>(
        () => ownedSpaces.find((s) => s.username === authorUsername) ?? null,
        [ownedSpaces, authorUsername]
    );

    const selectedTargetSpace = useMemo<SpaceData | null>(
        () => eligibleTargetSpaces.find((s) => s.username === targetSpaceUsername) ?? null,
        [eligibleTargetSpaces, targetSpaceUsername]
    );

    const handleIdentityChange = (username: string): void => {
        setAuthorUsername(username);
        const identitySpace = ownedSpaces.find((s) => s.username === username);
        if (identitySpace) {
            const canTargetOwnSpace = eligibleTargetSpaces.some(
                (s) => s.username === identitySpace.username
            );
            setTargetSpaceUsername(canTargetOwnSpace ? identitySpace.username : null);
        } else if (username === user?.username) {
            setTargetSpaceUsername(null);
        }
    };

    const handleTargetChange = (value: string): void => {
        setTargetSpaceUsername(value || null);

        if (!value) {
            if (ownedSpaces.some((s) => s.username === authorUsername)) {
                setAuthorUsername(user?.username ?? '');
            }
            return;
        }

        const identitySpace = ownedSpaces.find((s) => s.username === authorUsername);
        if (identitySpace && identitySpace.username !== value) {
            setAuthorUsername(user?.username ?? '');
        }
    };

    const isNonPostShare = shareable.type !== 'post';

    const handleSubmit = async (): Promise<void> => {
        if (isSubmitting) return;
        setIsSubmitting(true);

        const emptyEditor = isEditorEmpty(content);
        const spaceTargetUsername = selectedTargetSpace?.username ?? null;
        const isSpaceTarget = spaceTargetUsername !== null;

        const requestPayload: CreatePostPayload = {
            payload: !emptyEditor && content ? { text: content } : null,
            author_username: authorUsername || user?.username || null,
            target_username: spaceTargetUsername,
            can_comment: canComment,
        };

        if (isNonPostShare) {
            requestPayload.shareable_type = shareable.type;
            requestPayload.shareable_id = shareable.id;
        } else if (post) {
            requestPayload.original_post_id = post.id;
        } else {
            requestPayload.original_post_id = shareable.id;
        }

        try {
            const res = await PostService.create(requestPayload);
            if (res && res.ok !== false && (!res.code || !res.code.startsWith('ERR_'))) {
                const successKey = isNonPostShare
                    ? isSpaceTarget
                        ? 'post.share_to_wall_as_space_success'
                        : 'post.share_to_wall_success'
                    : isSpaceTarget
                      ? 'post.repost_as_space_success'
                      : 'post.repost_success';

                notifySuccess(t(successKey));
                onRepostSuccess?.(res.post);
                onClose();
            } else {
                const errCode = res?.code;
                notifyError(
                    errCode
                        ? t(`code.${errCode}`, { defaultValue: t('error.save_failed') })
                        : t('error.save_failed')
                );
            }
        } catch (err) {
            const errCode = getErrorCode(err);
            notifyError(
                errCode
                    ? t(`code.${errCode}`, { defaultValue: t('error.save_failed') })
                    : t('error.save_failed')
            );
        } finally {
            if (isMountedRef.current) {
                setIsSubmitting(false);
            }
        }
    };

    const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            void handleSubmit();
        }
    };

    const originalAuthorColor =
        post?.author?.personalization?.username_color ??
        post?.user?.personalization?.username_color ??
        undefined;

    const previewNode =
        post && !isNonPostShare ? (
            <PostItem post={post} isInner={true} readonly={true} depth={2} />
        ) : wallPreview ? (
            wallPreview
        ) : titlePreview ? (
            <div className="text-[11px] font-bold text-text-main truncate">
                {titlePreview}
            </div>
        ) : null;

    return (
        <div className="flex flex-col">
            <div onKeyDown={handleKeyDown} className="p-[15px] flex flex-col gap-[12px]">
                {user && (
                    <div className="flex items-center gap-[10px]">
                        {ownedSpaces.length > 0 ? (
                            <IdentitySwitcher
                                currentUser={user}
                                ownedSpaces={ownedSpaces}
                                selectedUsername={authorUsername || user.username}
                                onChangeIdentity={handleIdentityChange}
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

                {eligibleTargetSpaces.length > 0 && (
                    <label className="flex items-center gap-[8px] text-[11px] text-text-muted">
                        <span className="shrink-0">{t('post.share_target_label')}</span>
                        <select
                            value={selectedTargetSpace?.username ?? ''}
                            onChange={(e) => handleTargetChange(e.target.value)}
                            disabled={isSubmitting}
                            aria-label={t('post.share_target_label')}
                            className="min-w-0 flex-1 px-[6px] py-[3px] text-[11px] bg-bg-box border border-border text-text-main"
                        >
                            <option value="">{t('post.share_target_own_wall')}</option>
                            {eligibleTargetSpaces.map((space) => (
                                <option key={space.username} value={space.username}>
                                    {space.name} (@{space.username})
                                </option>
                            ))}
                        </select>
                    </label>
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

                {previewNode &&
                    (isNonPostShare && wallPreview ? (
                        <div className="max-h-[280px] overflow-y-auto">
                            {wallPreview}
                        </div>
                    ) : (
                        <div
                            className="bg-bg-page border border-border border-l-[2px] p-[10px] max-h-[280px] overflow-y-auto"
                            style={
                                originalAuthorColor
                                    ? { borderLeftColor: originalAuthorColor }
                                    : undefined
                            }
                        >
                            {previewNode}
                        </div>
                    ))}
            </div>

            <div className="shrink-0 bg-bg-page border-t border-border py-[10px] px-[15px] flex items-center justify-between gap-[10px]">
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
                        {isSubmitting
                            ? t('common.processing')
                            : isNonPostShare
                              ? t('post.share_to_wall_submit')
                              : t('post.repost_submit')}
                    </Button>
                </div>
            </div>
        </div>
    );
}