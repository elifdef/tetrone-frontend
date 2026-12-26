import { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import Avatar from '@ui/Avatar';
import Button from '@ui/Button';
import { CloseIcon, GroupIcon } from '@ui/Icons';
import RichText from '@common/RichText';
import userService from '@/services/user.service';
import { useShareEntity } from '@features/sharing/hooks/useShareEntity';
import ShareTriggerButton from '@features/sharing/components/ShareTriggerButton';
import { SharedChatCard } from '@features/sharing/components/cards';
import { isValidHexColor } from '@components/editor/presets';
import { getPlainText, parseRichText } from '../../utils/messageParser';
import type { ChatData, ChatRoleValue } from '@/types/chat';
import type { TipTapDoc, UserData } from '@/types/user';

export interface GroupInfoSectionProps {
    chat: ChatData;
    currentUser: UserData | null | undefined;
    friendsList?: UserData[];
    onOpenSettings?: () => void;
    onInviteMember?: (username: string, invitedUser?: UserData) => void;
    onUpdateGroupInfo?: (title: TipTapDoc | string | null, description: TipTapDoc | string | null) => void;
    onUpdateMemberRole?: (username: string, role: ChatRoleValue) => void;
    onKickMember?: (username: string) => void;
    onClose?: () => void;
}

const GearSvg = () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
);

function isFutureIsoDate(value?: string | null): boolean {
    if (!value) return false;
    const timestamp = Date.parse(value);
    return !Number.isNaN(timestamp) && timestamp > Date.now();
}

export default function GroupInfoSection({
    chat,
    currentUser,
    friendsList = [],
    onOpenSettings,
    onInviteMember,
    onClose,
}: GroupInfoSectionProps) {
    const { t } = useTranslation();
    const { openShareModal, shareModals } = useShareEntity();
    const [inviteUsername, setInviteUsername] = useState<string>('');
    const [memberSearch, setMemberSearch] = useState<string>('');
    const [remoteUsers, setRemoteUsers] = useState<UserData[]>([]);
    const [isSearchingUsers, setIsSearchingUsers] = useState<boolean>(false);
    const [isInvitePanelOpen, setIsInvitePanelOpen] = useState<boolean>(false);

    const currentUsername = currentUser?.username ?? null;

    useEffect(() => {
        setInviteUsername('');
        setMemberSearch('');
        setRemoteUsers([]);
        setIsSearchingUsers(false);
        setIsInvitePanelOpen(false);
    }, [chat.slug]);

    const currentRole: ChatRoleValue | null = useMemo(() => {
        if (chat.my_role) return chat.my_role;
        if (!currentUsername) return null;
        if (chat.owner_username === currentUsername) return 'owner';
        const match = (chat.participants || []).find((p) => p.user?.username === currentUsername);
        return match?.role ?? null;
    }, [chat.my_role, chat.owner_username, chat.participants, currentUsername]);

    const isGroupAdmin = currentRole === 'owner' || currentRole === 'admin';
    const isStaff = isGroupAdmin || currentRole === 'moderator';
    const canOpenSettings = Boolean(
        onOpenSettings && (isStaff || chat.my_permissions?.change_info)
    );
    const canInvite = Boolean(
        onInviteMember && (isGroupAdmin || chat.my_permissions?.add_members)
    );
    const canShareChat = Boolean(currentUser && !chat.is_saved);

    const participantUsernames = useMemo(() => {
        const set = new Set<string>();
        (chat.participants || []).forEach((p) => {
            if (p.user?.username) {
                set.add(p.user.username);
            }
        });
        return set;
    }, [chat.participants]);

    useEffect(() => {
        if (!isInvitePanelOpen || !canInvite) return undefined;
        const query = memberSearch.trim();
        if (query.length < 2) {
            setRemoteUsers([]);
            setIsSearchingUsers(false);
            return undefined;
        }

        let isCancelled = false;
        setIsSearchingUsers(true);

        const timer = setTimeout(() => {
            userService
                .searchUsers(query)
                .onSuccess((res) => {
                    if (isCancelled) return;
                    const list = Array.isArray(res?.users) ? res.users : [];
                    setRemoteUsers(list);
                })
                .onError(() => {
                    if (!isCancelled) setRemoteUsers([]);
                })
                .onFinally(() => {
                    if (!isCancelled) setIsSearchingUsers(false);
                });
        }, 280);

        return () => {
            isCancelled = true;
            clearTimeout(timer);
        };
    }, [memberSearch, isInvitePanelOpen, canInvite]);

    const availableFriendsToInvite = useMemo(
        () =>
            friendsList.filter(
                (f) => Boolean(f.username) && !participantUsernames.has(f.username)
            ),
        [friendsList, participantUsernames]
    );

    const searchableCandidates = useMemo(() => {
        const query = memberSearch.trim().toLowerCase();
        const combinedMap = new Map<string, UserData>();

        availableFriendsToInvite.forEach((u) => {
            combinedMap.set(u.username, u);
        });

        remoteUsers.forEach((u) => {
            if (u.username && !participantUsernames.has(u.username) && !combinedMap.has(u.username)) {
                combinedMap.set(u.username, u);
            }
        });

        const list = Array.from(combinedMap.values());
        if (!query) return list;

        return list.filter((u) => {
            const fullName = `${u.first_name || ''} ${u.last_name || ''}`.toLowerCase();
            const username = u.username.toLowerCase();
            return fullName.includes(query) || username.includes(query);
        });
    }, [availableFriendsToInvite, remoteUsers, participantUsernames, memberSearch]);

    const handleInviteSelectedFriend = () => {
        if (!inviteUsername) return;
        const targetUser = availableFriendsToInvite.find((f) => f.username === inviteUsername);
        onInviteMember?.(inviteUsername, targetUser);
        setInviteUsername('');
    };

    const handleInviteUser = (targetUser: UserData) => {
        if (!targetUser.username) return;
        onInviteMember?.(targetUser.username, targetUser);
    };

    const getRoleLabel = (role: ChatRoleValue): string => {
        switch (role) {
            case 'owner':
                return t('chat.roles.owner');
            case 'admin':
                return t('chat.roles.admin');
            case 'moderator':
                return t('chat.roles.moderator');
            default:
                return t('chat.roles.member');
        }
    };

    return (
        <div className="flex flex-col gap-[15px]">
            <div className="relative flex flex-col items-center p-[15px] bg-bg-page border border-border">
                {canOpenSettings && (
                    <button
                        type="button"
                        onClick={onOpenSettings}
                        title={t('chat.settings.open')}
                        aria-label={t('chat.settings.open')}
                        className="absolute top-[10px] right-[10px] p-[5px] bg-bg-box border border-border text-text-muted hover:text-theme-link hover:border-theme-link cursor-pointer flex items-center justify-center transition-colors"
                    >
                        <GearSvg />
                    </button>
                )}

                <div className="w-[60px] h-[60px] bg-input-bg border border-border mb-[10px] flex items-center justify-center text-text-muted overflow-hidden">
                    {chat.avatar ? (
                        <img src={chat.avatar} alt="" className="w-full h-full object-cover" />
                    ) : (
                        <GroupIcon size={24} />
                    )}
                </div>

                <div className="text-center max-w-full">
                    <div className="font-bold text-[14px] text-theme-link mb-[5px]">
                        <RichText
                            text={parseRichText(chat.title)}
                            className="post-text [&_p]:inline [&_p]:m-0"
                            limit={100000}
                        />
                    </div>
                    {chat.description && (
                        <div className="text-[11px] text-text-main">
                            <RichText
                                text={parseRichText(chat.description)}
                                className="post-text [&_p]:inline [&_p]:m-0"
                                limit={100000}
                            />
                        </div>
                    )}
                    {(chat.is_locked || (chat.slow_mode_seconds ?? 0) > 0) && (
                        <div className="flex items-center justify-center gap-[6px] mt-[8px] flex-wrap">
                            {chat.is_locked && (
                                <span className="px-[6px] py-[1px] text-[9px] bg-bg-box border border-border text-theme-error">
                                    {t('chat.settings.group_locked_badge')}
                                </span>
                            )}
                            {(chat.slow_mode_seconds ?? 0) > 0 && (
                                <span className="px-[6px] py-[1px] text-[9px] bg-bg-box border border-border text-text-muted">
                                    {t('chat.settings.slow_mode_badge', { seconds: chat.slow_mode_seconds })}
                                </span>
                            )}
                        </div>
                    )}
                    {canShareChat && (
                        <div className="flex items-center justify-center mt-[10px]">
                            <ShareTriggerButton
                                variant="inline"
                                onClick={() =>
                                    openShareModal({
                                        type: 'chat',
                                        id: chat.slug,
                                        titlePreview: getPlainText(chat.title),
                                        wallPreview: (
                                            <SharedChatCard
                                                chat={{
                                                    slug: chat.slug,
                                                    is_group: chat.is_group,
                                                    title: chat.title,
                                                    description: chat.description,
                                                    avatar: chat.avatar,
                                                    participants_count: chat.participants_count,
                                                }}
                                                interactive={false}
                                            />
                                        ),
                                    })
                                }
                            />
                        </div>
                    )}
                </div>
            </div>

            <div className="border border-border">
                <div className="bg-header-bg p-[8px_15px] border-b border-border font-bold flex justify-between items-center gap-[8px] flex-wrap">
                    <span>
                        {t('chat.info_modal.participants')} ({chat.participants_count})
                    </span>

                    {canInvite && (
                        <div className="flex items-center gap-[6px] flex-wrap">
                            {availableFriendsToInvite.length > 0 && (
                                <>
                                    <select
                                        value={inviteUsername}
                                        onChange={(e) => setInviteUsername(e.target.value)}
                                        aria-label={t('chat.modals.select_friend')}
                                        className="px-[6px] py-[3px] text-[11px] bg-bg-box border border-border text-text-main font-normal"
                                    >
                                        <option value="">{t('chat.modals.select_friend')}</option>
                                        {availableFriendsToInvite.map((f) => (
                                            <option key={f.username} value={f.username}>
                                                {f.first_name || f.username} {f.last_name || ''} (@{f.username})
                                            </option>
                                        ))}
                                    </select>
                                    <Button
                                        variant="primary"
                                        disabled={!inviteUsername}
                                        onClick={handleInviteSelectedFriend}
                                    >
                                        {t('chat.info_modal.invite')}
                                    </Button>
                                </>
                            )}
                            <Button
                                type="button"
                                variant="secondary"
                                onClick={() => setIsInvitePanelOpen((prev) => !prev)}
                            >
                                {isInvitePanelOpen ? t('chat.actions.cancel') : t('chat.info_modal.add_member')}
                            </Button>
                        </div>
                    )}
                </div>

                {canInvite && isInvitePanelOpen && (
                    <div className="p-[10px_15px] border-b border-border bg-bg-page flex flex-col gap-[8px]">
                        <div className="relative flex items-center border border-border bg-input-bg focus-within:border-theme-link">
                            <input
                                type="text"
                                value={memberSearch}
                                onChange={(e) => setMemberSearch(e.target.value)}
                                placeholder={t('chat.modals.search_users_placeholder')}
                                className="w-full px-[8px] py-[5px] pr-[24px] bg-transparent border-none text-[11px] text-text-main outline-none"
                            />
                            {memberSearch && (
                                <button
                                    type="button"
                                    onClick={() => setMemberSearch('')}
                                    title={t('action.close')}
                                    aria-label={t('action.close')}
                                    className="absolute right-[6px] bg-transparent border-none p-0 text-text-muted hover:text-theme-link flex items-center justify-center cursor-pointer"
                                >
                                    <CloseIcon width={11} height={11} />
                                </button>
                            )}
                        </div>

                        <div className="border border-border bg-bg-box max-h-[150px] overflow-y-auto divide-y divide-border">
                            {isSearchingUsers && searchableCandidates.length === 0 ? (
                                <div className="p-[10px] text-center text-[11px] text-text-muted">
                                    {t('chat.modals.loading_users')}
                                </div>
                            ) : searchableCandidates.length === 0 ? (
                                <div className="p-[10px] text-center text-[11px] text-text-muted">
                                    {t('chat.modals.no_users_found')}
                                </div>
                            ) : (
                                searchableCandidates.map((candidate) => (
                                    <div
                                        key={candidate.username}
                                        className="flex items-center justify-between gap-[8px] px-[8px] py-[6px] hover:bg-bg-hover"
                                    >
                                        <div className="flex items-center gap-[8px] min-w-0">
                                            <Avatar
                                                user={candidate}
                                                className="w-[26px] h-[26px] object-cover border border-border shrink-0"
                                            />
                                            <div className="flex flex-col min-w-0">
                                                <span className="font-bold text-[11px] text-theme-link truncate">
                                                    {candidate.first_name || candidate.username} {candidate.last_name || ''}
                                                </span>
                                                <span className="text-[10px] text-text-muted truncate">
                                                    @{candidate.username}
                                                </span>
                                            </div>
                                        </div>
                                        <Button
                                            type="button"
                                            variant="primary"
                                            onClick={() => handleInviteUser(candidate)}
                                            className="px-[8px] py-[2px] text-[10px] shrink-0"
                                        >
                                            {t('chat.info_modal.invite')}
                                        </Button>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                )}

                <div className="flex flex-col max-h-[240px] overflow-y-auto custom-scrollbar bg-bg-box">
                    {(chat.participants || []).map((p) => {
                        if (!p.user) return null;
                        const participantUsername = p.user.username;
                        const isRestricted = isFutureIsoDate(p.restricted_until);
                        const customRole = p.custom_role ?? null;
                        const customRoleColor = isValidHexColor(customRole?.color)
                            ? customRole.color
                            : null;

                        return (
                            <div
                                key={participantUsername}
                                className="flex justify-between items-center gap-[8px] p-[8px_15px] border-b border-border last:border-b-0 hover:bg-bg-page"
                            >
                                <div className="flex items-center gap-[10px] min-w-0">
                                    <Avatar
                                        user={p.user}
                                        className="w-[30px] h-[30px] object-cover border border-border shrink-0"
                                    />
                                    <div className="flex flex-col min-w-0">
                                        <div className="flex items-center gap-[5px] flex-wrap">
                                            <Link
                                                to={`/${participantUsername}`}
                                                onClick={() => onClose?.()}
                                                className="font-bold text-theme-link hover:underline leading-tight truncate"
                                            >
                                                {p.user.first_name || participantUsername} {p.user.last_name || ''}
                                            </Link>
                                            {customRole ? (
                                                <span
                                                    className="text-[9px] px-[4px] py-[0.5px] bg-bg-page border border-border text-text-muted inline-flex items-center"
                                                    style={
                                                        customRoleColor
                                                            ? {
                                                                  borderColor: customRoleColor,
                                                                  color: customRoleColor,
                                                              }
                                                            : undefined
                                                    }
                                                >
                                                    <RichText
                                                        text={parseRichText(
                                                            customRole.badge ??
                                                                customRole.name ??
                                                                customRole.name_plain
                                                        )}
                                                        className="post-text [&_p]:inline [&_p]:m-0"
                                                        limit={100000}
                                                    />
                                                </span>
                                            ) : p.custom_title && (
                                                <span className="text-[9px] px-[4px] py-[0.5px] bg-bg-page border border-border text-text-muted">
                                                    {p.custom_title}
                                                </span>
                                            )}
                                            {isRestricted && (
                                                <span className="text-[9px] px-[4px] py-[0.5px] bg-bg-page border border-border text-theme-error">
                                                    {t('chat.settings.restricted_badge')}
                                                </span>
                                            )}
                                        </div>
                                        <span className="text-[10px] text-text-muted leading-tight mt-[2px]">
                                            {getRoleLabel(p.role)}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
            {shareModals}
        </div>
    );
}