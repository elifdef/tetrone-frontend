import { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Link } from 'react-router';
import Avatar from '@ui/Avatar';
import Button from '@ui/Button';
import { CloseIcon, GroupIcon } from '@ui/Icons';
import RichText from '@common/RichText';
import { useDateFormatter } from '@hooks/useDateFormatter';
import { useShareEntity } from '@features/sharing/hooks/useShareEntity';
import ShareTriggerButton from '@features/sharing/components/ShareTriggerButton';
import { SharedChatCard } from '@features/sharing/components/cards';
import { isValidHexColor } from '@components/editor/presets';
import { getPlainText, parseRichText } from '../../utils/messageParser';
import {
    getUserDisplayName,
    isFutureIsoDate,
    resolveParticipantCustomRole,
    sortGroupParticipants,
} from '../../utils/chatHelpers';
import MemberCandidatePicker from '../MemberCandidatePicker';
import type { ChatData, ChatRoleValue } from '@/types/chat';
import type { TipTapDoc, UserData } from '@/types/user';

export interface GroupInfoSectionProps {
    chat: ChatData;
    currentUser: UserData | null | undefined;
    friendsList?: UserData[];
    allChats?: ChatData[];
    onOpenSettings?: () => void;
    onDeleteGroup?: () => void;
    onInviteMember?: (username: string, invitedUser?: UserData) => void;
    onUpdateGroupInfo?: (title: TipTapDoc | string | null, description: TipTapDoc | string | null) => void;
    onUpdateMemberRole?: (username: string, role: ChatRoleValue) => void;
    onKickMember?: (username: string) => void;
    onClose?: () => void;
}

const formatSlowModeInterval = (seconds: number, t: TFunction): string => {
    if (seconds <= 0) return t('chat.settings.slow_mode_off');
    if (seconds % 3600 === 0) {
        return t('chat.settings.slow_mode_hours', { count: seconds / 3600 });
    }
    if (seconds % 60 === 0) {
        return t('chat.settings.slow_mode_minutes', { count: seconds / 60 });
    }
    return t('chat.settings.slow_mode_seconds', { count: seconds });
};

const GearSvg = () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
);

const UserPlusSvg = () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="8.5" cy="7" r="4" />
        <line x1="20" y1="8" x2="20" y2="14" />
        <line x1="23" y1="11" x2="17" y2="11" />
    </svg>
);

const TrashSvg = () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <polyline points="3 6 5 6 21 6" />
        <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
        <path d="M10 11v6" />
        <path d="M14 11v6" />
        <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </svg>
);

const WarningSvg = () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0" aria-hidden="true">
        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
        <line x1="12" y1="9" x2="12" y2="13" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
);

const SearchSvg = () => (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0" aria-hidden="true">
        <circle cx="11" cy="11" r="8" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
);

const LockSvg = () => (
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0" aria-hidden="true">
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
);

const ClockSvg = () => (
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0" aria-hidden="true">
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
    </svg>
);

export default function GroupInfoSection({
    chat,
    currentUser,
    friendsList = [],
    allChats = [],
    onOpenSettings,
    onDeleteGroup,
    onInviteMember,
    onClose,
}: GroupInfoSectionProps) {
    const { t } = useTranslation();
    const formatDate = useDateFormatter();
    const { openShareModal, shareModals } = useShareEntity();

    const [isInvitePanelOpen, setIsInvitePanelOpen] = useState<boolean>(false);
    const [participantSearch, setParticipantSearch] = useState<string>('');
    const [deleteStep, setDeleteStep] = useState<0 | 1 | 2>(0);

    const currentUsername = currentUser?.username ?? null;

    useEffect(() => {
        setIsInvitePanelOpen(false);
        setParticipantSearch('');
        setDeleteStep(0);
    }, [chat.slug]);

    const currentRole: ChatRoleValue | null = useMemo(() => {
        if (chat.my_role) return chat.my_role;
        if (!currentUsername) return null;
        if (chat.owner_username === currentUsername) return 'owner';
        const match = (chat.participants || []).find((p) => p.user?.username === currentUsername);
        return match?.role ?? null;
    }, [chat.my_role, chat.owner_username, chat.participants, currentUsername]);

    const isOwner = currentRole === 'owner';
    const isGroupAdmin = isOwner || currentRole === 'admin';
    const isStaff = isGroupAdmin || currentRole === 'moderator';
    const myPermissions = chat.my_permissions;

    const canOpenSettings = Boolean(
        onOpenSettings &&
            (isStaff ||
                myPermissions?.change_info ||
                myPermissions?.manage_roles ||
                myPermissions?.restrict_members ||
                myPermissions?.kick_members ||
                myPermissions?.ban_members ||
                myPermissions?.delete_messages)
    );
    const canInvite = Boolean(
        onInviteMember && (isGroupAdmin || chat.my_permissions?.add_members)
    );
    const canShareChat = Boolean(currentUser && !chat.is_saved);
    const canDeleteGroup = Boolean(
        onDeleteGroup && chat.is_group && (chat.can_delete_group ?? isOwner)
    );

    const plainGroupTitle = useMemo(() => getPlainText(chat.title), [chat.title]);
    const slowModeSeconds = Math.max(0, chat.slow_mode_seconds ?? 0);

    const participantUsernames = useMemo(() => {
        const set = new Set<string>();
        (chat.participants || []).forEach((p) => {
            if (p.user?.username) {
                set.add(p.user.username);
            }
        });
        return set;
    }, [chat.participants]);

    const sortedParticipants = useMemo(
        () =>
            sortGroupParticipants(
                (chat.participants || []).filter((p) => p.user),
                chat.owner_username,
                chat.roles ?? []
            ),
        [chat.participants, chat.owner_username, chat.roles]
    );

    const filteredParticipants = useMemo(() => {
        const query = participantSearch.trim().toLowerCase();
        if (!query) return sortedParticipants;
        return sortedParticipants.filter((p) => {
            if (!p.user) return false;
            const fullName = getUserDisplayName(p.user).toLowerCase();
            const username = p.user.username.toLowerCase();
            const customTitle = (p.custom_title || '').toLowerCase();
            const customRoleName = (
                resolveParticipantCustomRole(p, chat.roles ?? [])?.name_plain || ''
            ).toLowerCase();
            return (
                fullName.includes(query) ||
                username.includes(query) ||
                customTitle.includes(query) ||
                customRoleName.includes(query)
            );
        });
    }, [sortedParticipants, participantSearch, chat.roles]);

    const handleInviteUser = (targetUser: UserData) => {
        if (!targetUser.username) return;
        onInviteMember?.(targetUser.username, targetUser);
    };

    const handleToggleInvitePanel = () => {
        setDeleteStep(0);
        setIsInvitePanelOpen((prev) => !prev);
    };

    const handleFinalConfirmDelete = () => {
        setDeleteStep(0);
        onDeleteGroup?.();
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

    const hasActions = canOpenSettings || canInvite || canShareChat || canDeleteGroup;

    return (
        <div className="flex flex-col gap-[12px] font-tahoma">
            {/* Hero Header */}
            <div className="border border-border bg-bg-page">
                <div className="p-[14px] flex items-start gap-[14px] max-sm:flex-col max-sm:gap-[10px]">
                    <div className="p-[3px] bg-bg-box border border-border shrink-0">
                        <div className="w-[82px] h-[82px] max-sm:w-[68px] max-sm:h-[68px] bg-bg-page border border-border flex items-center justify-center text-text-muted overflow-hidden">
                            {chat.avatar ? (
                                <img
                                    src={chat.avatar}
                                    alt=""
                                    className="w-full h-full object-cover block"
                                />
                            ) : (
                                <GroupIcon size={38} />
                            )}
                        </div>
                    </div>

                    <div className="flex-1 min-w-0 flex flex-col gap-[6px]">
                        <div className="flex items-start justify-between gap-[8px] flex-wrap">
                            <div className="text-[16px] font-bold text-theme-link leading-[1.25] break-words min-w-0">
                                <RichText
                                    text={parseRichText(chat.title)}
                                    className="post-text [&_p]:inline [&_p]:m-0"
                                    limit={100000}
                                />
                            </div>
                        </div>

                        <div className="text-[11px] text-text-muted flex items-center gap-[6px] flex-wrap">
                            <span>
                                {t('chat.participants_count', { count: chat.participants_count })}
                            </span>
                            {chat.created_at && (
                                <>
                                    <span aria-hidden="true">·</span>
                                    <span>
                                        {t('chat.info_modal.created_at')}: {formatDate(chat.created_at)}
                                    </span>
                                </>
                            )}
                        </div>

                        <div className="flex items-center gap-[5px] flex-wrap pt-[2px]">
                            {currentRole && (
                                <span className="inline-flex items-center px-[7px] py-[2px] text-[10px] font-bold bg-bg-box border border-theme-link/45 text-theme-link">
                                    {getRoleLabel(currentRole)}
                                </span>
                            )}
                            <span
                                className={`inline-flex items-center gap-[4px] px-[7px] py-[2px] text-[10px] font-bold bg-bg-box border ${
                                    chat.is_locked
                                        ? 'border-theme-error/60 text-theme-error'
                                        : 'border-border text-theme-success'
                                }`}
                            >
                                {chat.is_locked && <LockSvg />}
                                <span>
                                    {chat.is_locked
                                        ? t('chat.settings.group_locked_badge')
                                        : t('chat.info_modal.access_open')}
                                </span>
                            </span>
                            {slowModeSeconds > 0 && (
                                <span className="inline-flex items-center gap-[4px] px-[7px] py-[2px] text-[10px] font-bold bg-bg-box border border-border text-text-main">
                                    <ClockSvg />
                                    <span>
                                        {t('chat.settings.slow_mode')}:{' '}
                                        {formatSlowModeInterval(slowModeSeconds, t)}
                                    </span>
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                {/* Description */}
                <div className="px-[14px] py-[10px] border-t border-border bg-bg-box">
                    {chat.description ? (
                        <div className="text-[11px] text-text-main leading-[1.5] break-words">
                            <RichText
                                text={parseRichText(chat.description)}
                                className="post-text [&_p]:inline [&_p]:m-0"
                                limit={100000}
                            />
                        </div>
                    ) : (
                        <div className="text-[11px] text-text-muted italic">
                            {t('chat.info_modal.no_description')}
                        </div>
                    )}
                </div>

                {/* Action Bar */}
                {hasActions && (
                    <div className="px-[12px] py-[9px] border-t border-border bg-bg-page flex items-center gap-[8px] flex-wrap">
                        {canOpenSettings && (
                            <Button
                                type="button"
                                variant="primary"
                                onClick={onOpenSettings}
                                className="inline-flex items-center justify-center gap-[6px]"
                            >
                                <GearSvg />
                                <span>{t('chat.settings.open')}</span>
                            </Button>
                        )}

                        {canInvite && (
                            <Button
                                type="button"
                                variant={isInvitePanelOpen ? 'primary' : 'secondary'}
                                onClick={handleToggleInvitePanel}
                                className="inline-flex items-center justify-center gap-[6px]"
                            >
                                <UserPlusSvg />
                                <span>
                                    {isInvitePanelOpen
                                        ? t('chat.actions.cancel')
                                        : t('chat.info_modal.add_member')}
                                </span>
                            </Button>
                        )}

                        {canShareChat && (
                            <div className="inline-flex items-center justify-center px-[10px] py-[4px] border border-border bg-bg-box hover:bg-nav-hover transition-colors">
                                <ShareTriggerButton
                                    variant="inline"
                                    onClick={() =>
                                        openShareModal({
                                            type: 'chat',
                                            id: chat.slug,
                                            titlePreview: plainGroupTitle,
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
                )}
            </div>

            {/* Double-Confirmation Delete Group Panel */}
            {canDeleteGroup && deleteStep === 1 && (
                <div
                    role="alertdialog"
                    aria-labelledby="group-delete-step1-title"
                    className="border border-theme-error/70 bg-bg-page p-[12px] flex flex-col gap-[10px]"
                >
                    <div className="flex items-start gap-[8px] text-theme-error">
                        <WarningSvg />
                        <div className="flex flex-col gap-[3px] min-w-0">
                            <span
                                id="group-delete-step1-title"
                                className="text-[11px] font-bold"
                            >
                                {t('chat.info_modal.delete_group_step1_title')}
                            </span>
                            <span className="text-[11px] text-text-main leading-[1.45] break-words">
                                {t('chat.info_modal.delete_group_step1_desc', {
                                    title: plainGroupTitle,
                                })}
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center justify-end gap-[8px] flex-wrap pt-[4px] border-t border-border">
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={() => setDeleteStep(0)}
                        >
                            {t('chat.actions.cancel')}
                        </Button>
                        <Button
                            type="button"
                            variant="danger"
                            onClick={() => setDeleteStep(2)}
                        >
                            {t('chat.info_modal.delete_group_step1_confirm')}
                        </Button>
                    </div>
                </div>
            )}

            {canDeleteGroup && deleteStep === 2 && (
                <div
                    role="alertdialog"
                    aria-labelledby="group-delete-step2-title"
                    className="border-[2px] border-theme-error bg-bg-box p-[12px] flex flex-col gap-[10px]"
                >
                    <div className="flex items-start gap-[8px] text-theme-error">
                        <WarningSvg />
                        <div className="flex flex-col gap-[3px] min-w-0">
                            <span
                                id="group-delete-step2-title"
                                className="text-[11px] font-bold"
                            >
                                {t('chat.info_modal.delete_group_step2_title')}
                            </span>
                            <span className="text-[11px] text-text-main leading-[1.45] break-words">
                                {t('chat.info_modal.delete_group_step2_desc', {
                                    title: plainGroupTitle,
                                })}
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center justify-between gap-[8px] flex-wrap pt-[4px] border-t border-border">
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={() => setDeleteStep(1)}
                        >
                            {t('chat.info_modal.delete_group_back')}
                        </Button>
                        <div className="flex items-center gap-[8px] flex-wrap">
                            <Button
                                type="button"
                                variant="secondary"
                                onClick={() => setDeleteStep(0)}
                            >
                                {t('chat.actions.cancel')}
                            </Button>
                            <Button
                                type="button"
                                variant="danger"
                                onClick={handleFinalConfirmDelete}
                            >
                                {t('chat.info_modal.delete_group_step2_confirm')}
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {/* Inline Invite Panel */}
            {canInvite && isInvitePanelOpen && (
                <div className="border border-theme-link/50 bg-bg-page flex flex-col">
                    <div className="flex items-center justify-between gap-[8px] px-[12px] py-[7px] bg-section-bg text-section-text border-b border-border">
                        <div className="flex items-center gap-[6px]">
                            <UserPlusSvg />
                            <span className="text-[11px] font-bold">
                                {t('chat.info_modal.invite_section_title')}
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={() => setIsInvitePanelOpen(false)}
                            title={t('action.close')}
                            aria-label={t('action.close')}
                            className="bg-transparent border-none p-0 text-section-text/80 hover:text-section-text flex items-center justify-center cursor-pointer"
                        >
                            <CloseIcon width={12} height={12} />
                        </button>
                    </div>
                    <div className="p-[10px] bg-bg-box">
                        <MemberCandidatePicker
                            mode="invite"
                            allChats={allChats}
                            friendsList={friendsList}
                            currentUsername={currentUsername}
                            excludeUsernames={participantUsernames}
                            onInviteUser={handleInviteUser}
                            maxHeightClass="max-h-[240px]"
                            autoFocusSearch={true}
                        />
                    </div>
                </div>
            )}

            {/* Compact Overview Stats Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 border border-border bg-bg-box divide-y sm:divide-y-0 sm:divide-x divide-border">
                <div className="px-[10px] py-[8px] flex flex-col gap-[2px] bg-bg-page/60">
                    <span className="text-[10px] text-text-muted">
                        {t('chat.info_modal.participants')}
                    </span>
                    <span className="text-[13px] font-bold text-text-main tabular-nums">
                        {chat.participants_count}
                    </span>
                </div>
                <div className="px-[10px] py-[8px] flex flex-col gap-[2px]">
                    <span className="text-[10px] text-text-muted">
                        {t('chat.info_modal.your_role')}
                    </span>
                    <span className="text-[11px] font-bold text-theme-link truncate">
                        {currentRole ? getRoleLabel(currentRole) : '—'}
                    </span>
                </div>
                <div className="px-[10px] py-[8px] flex flex-col gap-[2px] bg-bg-page/60">
                    <span className="text-[10px] text-text-muted">
                        {t('chat.info_modal.access_label')}
                    </span>
                    <span
                        className={`text-[11px] font-bold ${
                            chat.is_locked ? 'text-theme-error' : 'text-theme-success'
                        }`}
                    >
                        {chat.is_locked
                            ? t('chat.info_modal.access_locked')
                            : t('chat.info_modal.access_open')}
                    </span>
                </div>
                <div className="px-[10px] py-[8px] flex flex-col gap-[2px]">
                    <span className="text-[10px] text-text-muted">
                        {t('chat.settings.slow_mode')}
                    </span>
                    <span className="text-[11px] font-bold text-text-main tabular-nums">
                        {formatSlowModeInterval(slowModeSeconds, t)}
                    </span>
                </div>
            </div>

            {/* Participants Directory */}
            <div className="border border-border bg-bg-box flex flex-col">
                <div className="bg-section-bg text-section-text px-[12px] py-[7px] border-b border-border flex items-center justify-between gap-[10px] flex-wrap">
                    <div className="flex items-center gap-[6px]">
                        <span className="font-bold text-[11px]">
                            {t('chat.info_modal.participants')}
                        </span>
                        <span className="px-[6px] py-[1px] text-[10px] font-bold bg-bg-box/80 text-text-main border border-border tabular-nums">
                            {participantSearch.trim()
                                ? `${filteredParticipants.length} / ${sortedParticipants.length}`
                                : chat.participants_count}
                        </span>
                    </div>

                    <div className="relative flex items-center border border-input-border bg-input-bg focus-within:border-theme-link px-[7px] gap-[5px] w-[210px] max-sm:w-full">
                        <span className="text-text-muted flex items-center">
                            <SearchSvg />
                        </span>
                        <input
                            type="text"
                            value={participantSearch}
                            onChange={(e) => setParticipantSearch(e.target.value)}
                            placeholder={t('chat.info_modal.search_participants_placeholder')}
                            className="w-full py-[4px] pr-[18px] bg-transparent border-none text-[10px] text-text-main outline-none"
                        />
                        {participantSearch && (
                            <button
                                type="button"
                                onClick={() => setParticipantSearch('')}
                                title={t('action.close')}
                                aria-label={t('action.close')}
                                className="absolute right-[6px] bg-transparent border-none p-0 text-text-muted hover:text-theme-link flex items-center justify-center cursor-pointer"
                            >
                                <CloseIcon width={10} height={10} />
                            </button>
                        )}
                    </div>
                </div>

                <div className="flex flex-col max-h-[320px] overflow-y-auto divide-y divide-border bg-bg-box">
                    {filteredParticipants.length === 0 ? (
                        <div className="p-[20px] text-center text-[11px] text-text-muted">
                            {t('chat.info_modal.no_participants_found')}
                        </div>
                    ) : (
                        filteredParticipants.map((p) => {
                            if (!p.user) return null;
                            const participantUsername = p.user.username;
                            const displayName = getUserDisplayName(p.user);
                            const isRestricted = isFutureIsoDate(p.restricted_until);
                            const showParticipantBadges =
                                !p.user.is_deleted &&
                                !p.user.is_banned &&
                                !p.is_banned &&
                                !p.banned_at;
                            const customRole = showParticipantBadges
                                ? resolveParticipantCustomRole(p, chat.roles ?? [])
                                : null;
                            const customRoleColor = isValidHexColor(customRole?.color)
                                ? customRole.color
                                : null;
                            const trimmedCustomTitle = showParticipantBadges
                                ? p.custom_title?.trim() ?? ''
                                : '';

                            return (
                                <div
                                    key={participantUsername}
                                    className="flex items-center justify-between gap-[10px] px-[12px] py-[8px] hover:bg-bg-page transition-colors"
                                >
                                    <div className="flex items-center gap-[10px] min-w-0">
                                        <Avatar
                                            user={p.user}
                                            className="w-[38px] h-[38px] object-cover border border-border shrink-0"
                                        />
                                        <div className="flex flex-col min-w-0 gap-[3px]">
                                            <div className="flex items-center gap-[6px] flex-wrap">
                                                <Link
                                                    to={`/${participantUsername}`}
                                                    onClick={() => onClose?.()}
                                                    className="font-bold text-[12px] text-theme-link hover:underline leading-tight truncate"
                                                >
                                                    {displayName}
                                                </Link>
                                                <span className="text-[10px] text-text-muted truncate">
                                                    @{participantUsername}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-[4px] flex-wrap">
                                                {showParticipantBadges && p.role !== 'member' ? (
                                                    <span className="text-[9px] px-[5px] py-[1px] bg-bg-page border border-theme-link/45 text-theme-link font-bold">
                                                        {getRoleLabel(p.role)}
                                                    </span>
                                                ) : (
                                                    <span className="text-[10px] text-text-muted">
                                                        {getRoleLabel(p.role)}
                                                    </span>
                                                )}
                                                {customRole && (
                                                    <span
                                                        className="text-[9px] px-[5px] py-[1px] bg-bg-page border border-border text-text-muted inline-flex items-center font-bold"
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
                                                                customRole.name ??
                                                                    customRole.name_plain
                                                            )}
                                                            className="post-text [&_p]:inline [&_p]:m-0"
                                                            limit={100000}
                                                        />
                                                    </span>
                                                )}
                                                {trimmedCustomTitle.length > 0 && (
                                                    <span className="text-[9px] px-[5px] py-[1px] bg-bg-page border border-border text-text-main">
                                                        {trimmedCustomTitle}
                                                    </span>
                                                )}
                                                {isRestricted && (
                                                    <span className="text-[9px] px-[5px] py-[1px] bg-bg-page border border-theme-error/60 text-theme-error font-bold">
                                                        {t('chat.settings.restricted_badge')}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {p.joined_at && (
                                        <span className="text-[10px] text-text-muted shrink-0 max-sm:hidden">
                                            {formatDate(p.joined_at)}
                                        </span>
                                    )}
                                </div>
                            );
                        })
                    )}
                </div>
            </div>

            {shareModals}
        </div>
    );
}