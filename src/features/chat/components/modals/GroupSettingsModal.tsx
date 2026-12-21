import { useState, useEffect, useMemo, useRef } from 'react';
import type { ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from '@components/modals/Modal.jsx';
import Button from '@ui/Button';
import Avatar from '@ui/Avatar';
import CustomSelect from '@ui/CustomSelect';
import type { CustomSelectOption } from '@ui/CustomSelect';
import SmartEditor from '@components/editor/SmartEditor';
import { CloseIcon, GroupIcon } from '@ui/Icons';
import { useDateFormatter } from '@hooks/useDateFormatter';
import { hasRichContent, parseRichText } from '../utils/messageParser';
import type {
    ChatData,
    ChatParticipantData,
    ChatPermissionKey,
    ChatPermissionsData,
    ChatPermissionsOverride,
    ChatRoleValue,
} from '@/types/chat';
import type { TipTapDoc, UserData } from '@/types/user';

type SettingsTab = 'general' | 'permissions' | 'members';
type MembersSubTab = 'active' | 'banned';
type RestrictionDuration = 'clear' | '1h' | '1d' | '1w' | 'forever';

export interface GroupSettingsModalProps {
    isOpen: boolean;
    onClose: () => void;
    chat: ChatData;
    currentUser: UserData | null | undefined;
    bannedMembers?: ChatParticipantData[];
    isLoadingBanned?: boolean;
    onLoadBannedMembers?: () => void;
    onUpdateGroupInfo?: (title: TipTapDoc | string | null, description: TipTapDoc | string | null) => void;
    onUpdateGroupAvatar?: (file: File) => void;
    onDeleteGroupAvatar?: () => void;
    onUpdatePermissions?: (permissions: ChatPermissionsData) => void;
    onUpdateLock?: (isLocked: boolean) => void;
    onUpdateSlowMode?: (seconds: number) => void;
    onUpdateMemberRole?: (username: string, role: ChatRoleValue) => void;
    onTransferOwnership?: (username: string) => void;
    onUpdateCustomTitle?: (username: string, customTitle: string | null) => void;
    onRestrictMember?: (
        username: string,
        duration: string | null,
        permissionsOverride: ChatPermissionsOverride | null
    ) => void;
    onKickMember?: (username: string) => void;
    onBanMember?: (username: string, reason: string | null) => void;
    onUnbanMember?: (username: string) => void;
}

const DEFAULT_PERMISSIONS: ChatPermissionsData = {
    send_messages: true,
    send_photos: true,
    send_videos: true,
    send_documents: true,
    send_stickers: true,
    send_links: true,
    send_share_users: true,
    send_share_posts: true,
    send_share_comments: true,
    send_share_spaces: true,
    send_share_sticker_packs: true,
    send_share_chats: true,
    add_members: true,
    pin_messages: false,
    edit_own_tags: false,
    change_info: false,
};

const PERMISSION_KEYS: readonly ChatPermissionKey[] = [
    'send_messages',
    'send_photos',
    'send_videos',
    'send_documents',
    'send_stickers',
    'send_links',
    'send_share_users',
    'send_share_posts',
    'send_share_comments',
    'send_share_spaces',
    'send_share_sticker_packs',
    'send_share_chats',
    'add_members',
    'pin_messages',
    'edit_own_tags',
    'change_info',
];

const ROLE_RANK: Record<ChatRoleValue, number> = {
    owner: 4,
    admin: 3,
    moderator: 2,
    member: 1,
};

function isFutureIsoDate(value?: string | null): boolean {
    if (!value) return false;
    const timestamp = Date.parse(value);
    return !Number.isNaN(timestamp) && timestamp > Date.now();
}

export default function GroupSettingsModal({
    isOpen,
    onClose,
    chat,
    currentUser,
    bannedMembers = [],
    isLoadingBanned = false,
    onLoadBannedMembers,
    onUpdateGroupInfo,
    onUpdateGroupAvatar,
    onDeleteGroupAvatar,
    onUpdatePermissions,
    onUpdateLock,
    onUpdateSlowMode,
    onUpdateMemberRole,
    onTransferOwnership,
    onUpdateCustomTitle,
    onRestrictMember,
    onKickMember,
    onBanMember,
    onUnbanMember,
}: GroupSettingsModalProps) {
    const { t } = useTranslation();
    const formatDate = useDateFormatter();
    const avatarInputRef = useRef<HTMLInputElement | null>(null);

    const currentUsername = currentUser?.username ?? null;

    const currentRole: ChatRoleValue | null = useMemo(() => {
        if (chat.my_role) return chat.my_role;
        if (!currentUsername) return null;
        if (chat.owner_username === currentUsername) return 'owner';
        const match = (chat.participants || []).find((p) => p.user?.username === currentUsername);
        return match?.role ?? null;
    }, [chat.my_role, chat.owner_username, chat.participants, currentUsername]);

    const isOwner = currentRole === 'owner';
    const isAdmin = currentRole === 'owner' || currentRole === 'admin';
    const isStaff = isAdmin || currentRole === 'moderator';
    const canEditGeneral = isAdmin || Boolean(chat.my_permissions?.change_info);

    const availableTabs = useMemo<SettingsTab[]>(() => {
        const tabs: SettingsTab[] = [];
        if (canEditGeneral) tabs.push('general');
        if (isAdmin) tabs.push('permissions');
        if (isStaff) tabs.push('members');
        return tabs;
    }, [canEditGeneral, isAdmin, isStaff]);

    const [activeTab, setActiveTab] = useState<SettingsTab>(availableTabs[0] ?? 'general');
    const [membersSubTab, setMembersSubTab] = useState<MembersSubTab>('active');

    const [groupTitle, setGroupTitle] = useState<TipTapDoc | null>(() => parseRichText(chat.title));
    const [groupDesc, setGroupDesc] = useState<TipTapDoc | null>(() => parseRichText(chat.description));
    const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
    const [permissionsDraft, setPermissionsDraft] = useState<ChatPermissionsData>(() => ({
        ...DEFAULT_PERMISSIONS,
        ...(chat.permissions ?? {}),
    }));
    const [slowModeValue, setSlowModeValue] = useState<number>(chat.slow_mode_seconds ?? 0);

    const [editingTitleFor, setEditingTitleFor] = useState<string | null>(null);
    const [customTitleDraft, setCustomTitleDraft] = useState<string>('');

    const [restrictingUser, setRestrictingUser] = useState<string | null>(null);
    const [restrictionDuration, setRestrictionDuration] = useState<RestrictionDuration>('1h');
    const [overrideDraft, setOverrideDraft] = useState<ChatPermissionsOverride>({
        send_messages: false,
    });

    const [banningUser, setBanningUser] = useState<string | null>(null);
    const [banReasonDraft, setBanReasonDraft] = useState<string>('');
    const [confirmTransferUser, setConfirmTransferUser] = useState<string | null>(null);
    const [confirmKickUser, setConfirmKickUser] = useState<string | null>(null);

    useEffect(() => {
        if (!availableTabs.includes(activeTab) && availableTabs.length > 0) {
            setActiveTab(availableTabs[0]);
        }
    }, [availableTabs, activeTab]);

    useEffect(() => {
        setGroupTitle(parseRichText(chat.title));
        setGroupDesc(parseRichText(chat.description));
        setPermissionsDraft({
            ...DEFAULT_PERMISSIONS,
            ...(chat.permissions ?? {}),
        });
        setSlowModeValue(chat.slow_mode_seconds ?? 0);
    }, [chat.slug, chat.title, chat.description, chat.permissions, chat.slow_mode_seconds]);

    useEffect(() => {
        setEditingTitleFor(null);
        setRestrictingUser(null);
        setBanningUser(null);
        setConfirmTransferUser(null);
        setConfirmKickUser(null);
        setMembersSubTab('active');
    }, [chat.slug, isOpen]);

    useEffect(() => {
        return () => {
            if (avatarPreview) {
                URL.revokeObjectURL(avatarPreview);
            }
        };
    }, [avatarPreview]);

    useEffect(() => {
        if (isOpen && activeTab === 'members' && membersSubTab === 'banned' && isStaff) {
            onLoadBannedMembers?.();
        }
    }, [isOpen, activeTab, membersSubTab, isStaff, onLoadBannedMembers]);

    const slowModeOptions = useMemo<CustomSelectOption<number>[]>(
        () => [
            { value: 0, label: t('chat.settings.slow_mode_off') },
            { value: 5, label: t('chat.settings.slow_mode_seconds', { count: 5 }) },
            { value: 10, label: t('chat.settings.slow_mode_seconds', { count: 10 }) },
            { value: 30, label: t('chat.settings.slow_mode_seconds', { count: 30 }) },
            { value: 60, label: t('chat.settings.slow_mode_minutes', { count: 1 }) },
            { value: 300, label: t('chat.settings.slow_mode_minutes', { count: 5 }) },
            { value: 900, label: t('chat.settings.slow_mode_minutes', { count: 15 }) },
            { value: 3600, label: t('chat.settings.slow_mode_hours', { count: 1 }) },
        ],
        [t]
    );

    const durationOptions = useMemo<CustomSelectOption<RestrictionDuration>[]>(
        () => [
            { value: '1h', label: t('chat.settings.duration_1h') },
            { value: '1d', label: t('chat.settings.duration_1d') },
            { value: '1w', label: t('chat.settings.duration_1w') },
            { value: 'forever', label: t('chat.settings.duration_forever') },
            { value: 'clear', label: t('chat.settings.duration_clear') },
        ],
        [t]
    );

    const roleSelectOptions = useMemo<CustomSelectOption<ChatRoleValue>[]>(() => {
        const list: CustomSelectOption<ChatRoleValue>[] = [
            { value: 'member', label: t('chat.roles.member') },
            { value: 'moderator', label: t('chat.roles.moderator') },
        ];
        if (isOwner) {
            list.push({ value: 'admin', label: t('chat.roles.admin') });
        }
        return list;
    }, [isOwner, t]);

    if (!isOpen || availableTabs.length === 0) return null;

    const canModerateTarget = (targetUsername: string, targetRole: ChatRoleValue): boolean => {
        if (!currentRole || !isStaff) return false;
        if (targetUsername === currentUsername || targetUsername === chat.owner_username) {
            return false;
        }
        return ROLE_RANK[currentRole] > ROLE_RANK[targetRole];
    };

    const handleAvatarChange = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (avatarPreview) {
            URL.revokeObjectURL(avatarPreview);
        }
        setAvatarPreview(URL.createObjectURL(file));
        onUpdateGroupAvatar?.(file);
        e.target.value = '';
    };

    const handleRemoveAvatar = () => {
        if (avatarPreview) {
            URL.revokeObjectURL(avatarPreview);
            setAvatarPreview(null);
        }
        onDeleteGroupAvatar?.();
    };

    const handleSaveGeneralInfo = () => {
        if (!hasRichContent(groupTitle)) return;
        onUpdateGroupInfo?.(groupTitle, hasRichContent(groupDesc) ? groupDesc : null);
    };

    const handleTogglePermission = (key: ChatPermissionKey) => {
        setPermissionsDraft((prev) => ({
            ...prev,
            [key]: !prev[key],
        }));
    };

    const handleToggleOverride = (key: ChatPermissionKey) => {
        setOverrideDraft((prev) => {
            const currentVal = prev[key];
            if (currentVal === undefined) {
                return { ...prev, [key]: false };
            }
            const next = { ...prev };
            delete next[key];
            return next;
        });
    };

    const handleOpenRestrictPanel = (participant: ChatParticipantData) => {
        const username = participant.user?.username;
        if (!username) return;
        if (restrictingUser === username) {
            setRestrictingUser(null);
            return;
        }
        setBanningUser(null);
        setEditingTitleFor(null);
        setRestrictingUser(username);
        setRestrictionDuration('1h');
        setOverrideDraft(
            participant.permissions_override ? { ...participant.permissions_override } : { send_messages: false }
        );
    };

    const handleApplyRestriction = (username: string) => {
        if (restrictionDuration === 'clear') {
            onRestrictMember?.(username, 'clear', null);
        } else {
            onRestrictMember?.(username, restrictionDuration, overrideDraft);
        }
        setRestrictingUser(null);
    };

    const handleSaveCustomTitle = (username: string) => {
        const trimmed = customTitleDraft.trim();
        onUpdateCustomTitle?.(username, trimmed ? trimmed : null);
        setEditingTitleFor(null);
        setCustomTitleDraft('');
    };

    const handleConfirmBan = (username: string) => {
        const trimmed = banReasonDraft.trim();
        onBanMember?.(username, trimmed ? trimmed : null);
        setBanningUser(null);
        setBanReasonDraft('');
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

    const getTabLabel = (tab: SettingsTab): string => {
        switch (tab) {
            case 'general':
                return t('chat.settings.tab_general');
            case 'permissions':
                return t('chat.settings.tab_permissions');
            case 'members':
                return t('chat.settings.tab_members');
        }
    };

    const displayedAvatar = avatarPreview ?? chat.avatar;

    return (
        <Modal
            isOpen={true}
            onClose={onClose}
            title={t('chat.settings.title')}
            sizeClass="modal-md"
            bodyClassName="!p-0 flex flex-col max-h-[78vh]"
            footer={
                <Button type="button" variant="secondary" onClick={onClose}>
                    {t('action.close')}
                </Button>
            }
        >
            <div className="flex border-b border-border bg-header-bg px-[12px] pt-[6px] gap-[4px]">
                {availableTabs.map((tab) => (
                    <button
                        key={tab}
                        type="button"
                        onClick={() => setActiveTab(tab)}
                        className={`px-[12px] py-[6px] text-[11px] font-bold border border-b-0 cursor-pointer transition-colors ${
                            activeTab === tab
                                ? 'bg-bg-box border-border text-theme-link'
                                : 'bg-transparent border-transparent text-text-muted hover:text-text-main'
                        }`}
                    >
                        {getTabLabel(tab)}
                    </button>
                ))}
            </div>

            <div className="p-[14px] overflow-y-auto custom-scrollbar flex flex-col gap-[12px] text-[11px] text-text-main">
                {activeTab === 'general' && canEditGeneral && (
                    <div className="flex flex-col gap-[12px]">
                        <div className="flex items-start gap-[12px] bg-bg-page border border-border p-[12px] max-sm:flex-col max-sm:items-center">
                            <div className="flex flex-col items-center gap-[6px] shrink-0">
                                <div className="relative w-[76px] h-[76px] border border-border bg-bg-box flex items-center justify-center overflow-hidden text-text-muted">
                                    {displayedAvatar ? (
                                        <img
                                            src={displayedAvatar}
                                            alt=""
                                            className="w-full h-full object-cover block"
                                        />
                                    ) : (
                                        <GroupIcon size={24} />
                                    )}
                                </div>
                                <input
                                    ref={avatarInputRef}
                                    type="file"
                                    accept="image/*"
                                    onChange={handleAvatarChange}
                                    className="hidden"
                                />
                                <div className="flex items-center gap-[4px]">
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        onClick={() => avatarInputRef.current?.click()}
                                        className="px-[6px] py-[2px] text-[10px]"
                                    >
                                        {t('chat.settings.change_avatar')}
                                    </Button>
                                    {displayedAvatar && (
                                        <Button
                                            type="button"
                                            variant="danger"
                                            onClick={handleRemoveAvatar}
                                            className="px-[6px] py-[2px] text-[10px]"
                                        >
                                            {t('action.delete')}
                                        </Button>
                                    )}
                                </div>
                            </div>

                            <div className="flex-1 flex flex-col gap-[8px] w-full min-w-0">
                                <div className="flex flex-col gap-[4px]">
                                    <label className="text-[10px] font-bold text-text-muted uppercase">
                                        {t('chat.info_modal.group_title')}
                                    </label>
                                    <div className="border border-input-border bg-input-bg focus-within:border-theme-link">
                                        <SmartEditor
                                            key={`settings_title_${chat.slug}`}
                                            className="min-h-[36px] p-[6px] text-[12px] outline-none"
                                            value={groupTitle}
                                            onChange={setGroupTitle}
                                        />
                                    </div>
                                </div>

                                <div className="flex flex-col gap-[4px]">
                                    <label className="text-[10px] font-bold text-text-muted uppercase">
                                        {t('chat.info_modal.group_desc')}
                                    </label>
                                    <div className="border border-input-border bg-input-bg focus-within:border-theme-link">
                                        <SmartEditor
                                            key={`settings_desc_${chat.slug}`}
                                            preset="bio"
                                            className="min-h-[54px] p-[6px] text-[11px] outline-none"
                                            value={groupDesc}
                                            onChange={setGroupDesc}
                                        />
                                    </div>
                                </div>

                                <div className="flex justify-end">
                                    <Button
                                        type="button"
                                        variant="primary"
                                        disabled={!hasRichContent(groupTitle)}
                                        onClick={handleSaveGeneralInfo}
                                    >
                                        {t('chat.actions.save')}
                                    </Button>
                                </div>
                            </div>
                        </div>

                        {isAdmin && (
                            <div className="flex flex-col gap-[10px] bg-bg-page border border-border p-[12px]">
                                <label className="flex items-center justify-between gap-[10px] cursor-pointer">
                                    <div className="flex flex-col">
                                        <span className="font-bold">{t('chat.settings.lock_group')}</span>
                                        <span className="text-[10px] text-text-muted">
                                            {t('chat.settings.lock_group_hint')}
                                        </span>
                                    </div>
                                    <input
                                        type="checkbox"
                                        checked={Boolean(chat.is_locked)}
                                        onChange={(e) => onUpdateLock?.(e.target.checked)}
                                    />
                                </label>

                                <div className="flex items-center justify-between gap-[10px] pt-[8px] border-t border-border">
                                    <div className="flex flex-col">
                                        <span className="font-bold">{t('chat.settings.slow_mode')}</span>
                                        <span className="text-[10px] text-text-muted">
                                            {t('chat.settings.slow_mode_hint')}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-[6px]">
                                        <CustomSelect<number>
                                            options={slowModeOptions}
                                            value={slowModeValue}
                                            onChange={setSlowModeValue}
                                            className="w-[140px]"
                                        />
                                        <Button
                                            type="button"
                                            variant="primary"
                                            onClick={() => onUpdateSlowMode?.(slowModeValue)}
                                        >
                                            {t('chat.actions.save')}
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'permissions' && isAdmin && (
                    <div className="flex flex-col gap-[10px]">
                        {chat.is_locked && (
                            <div className="px-[10px] py-[6px] bg-bg-page border border-border text-[10px] text-theme-error">
                                {t('chat.settings.locked_overrides_permissions')}
                            </div>
                        )}
                        <div className="border border-border bg-bg-box divide-y divide-border">
                            {PERMISSION_KEYS.map((key) => (
                                <label
                                    key={key}
                                    className="flex items-center justify-between px-[12px] py-[7px] hover:bg-bg-hover cursor-pointer"
                                >
                                    <span>{t(`chat.permissions.${key}`)}</span>
                                    <input
                                        type="checkbox"
                                        checked={permissionsDraft[key]}
                                        onChange={() => handleTogglePermission(key)}
                                    />
                                </label>
                            ))}
                        </div>
                        <div className="flex justify-end">
                            <Button
                                type="button"
                                variant="primary"
                                onClick={() => onUpdatePermissions?.(permissionsDraft)}
                            >
                                {t('chat.actions.save')}
                            </Button>
                        </div>
                    </div>
                )}

                {activeTab === 'members' && isStaff && (
                    <div className="flex flex-col gap-[10px]">
                        <div className="flex items-center gap-[6px]">
                            <Button
                                type="button"
                                variant={membersSubTab === 'active' ? 'primary' : 'secondary'}
                                onClick={() => setMembersSubTab('active')}
                            >
                                {t('chat.info_modal.participants')} ({chat.participants_count})
                            </Button>
                            <Button
                                type="button"
                                variant={membersSubTab === 'banned' ? 'primary' : 'secondary'}
                                onClick={() => setMembersSubTab('banned')}
                            >
                                {t('chat.settings.banned_members')} ({bannedMembers.length})
                            </Button>
                        </div>

                        {membersSubTab === 'active' ? (
                            <div className="border border-border bg-bg-box divide-y divide-border">
                                {(chat.participants || []).map((p) => {
                                    if (!p.user) return null;
                                    const username = p.user.username;
                                    const canModerate = canModerateTarget(username, p.role);
                                    const canEditTitle =
                                        canModerate ||
                                        (username === currentUsername &&
                                            (isAdmin || Boolean(chat.my_permissions?.edit_own_tags)));
                                    const canChangeRole = isAdmin && canModerate;
                                    const canTransfer = isOwner && username !== currentUsername;
                                    const isRestricted = isFutureIsoDate(p.restricted_until);

                                    return (
                                        <div key={username} className="p-[10px_12px] flex flex-col gap-[8px]">
                                            <div className="flex items-center justify-between gap-[8px] flex-wrap">
                                                <div className="flex items-center gap-[8px] min-w-0">
                                                    <Avatar
                                                        user={p.user}
                                                        className="w-[30px] h-[30px] object-cover border border-border shrink-0"
                                                    />
                                                    <div className="flex flex-col min-w-0">
                                                        <div className="flex items-center gap-[5px] flex-wrap">
                                                            <span className="font-bold text-theme-link truncate">
                                                                {p.user.first_name || username} {p.user.last_name || ''}
                                                            </span>
                                                            <span className="text-[10px] text-text-muted">@{username}</span>
                                                            {p.custom_title && (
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
                                                        <span className="text-[10px] text-text-muted">
                                                            {getRoleLabel(p.role)}
                                                            {isRestricted && p.restricted_until
                                                                ? ` · ${formatDate(p.restricted_until)}`
                                                                : ''}
                                                        </span>
                                                    </div>
                                                </div>

                                                <div className="flex items-center gap-[5px] flex-wrap">
                                                    {canChangeRole && (
                                                        <CustomSelect<ChatRoleValue>
                                                            options={roleSelectOptions}
                                                            value={p.role}
                                                            onChange={(role) => onUpdateMemberRole?.(username, role)}
                                                            className="w-[115px]"
                                                        />
                                                    )}
                                                    {canEditTitle && (
                                                        <Button
                                                            type="button"
                                                            variant="secondary"
                                                            onClick={() => {
                                                                setRestrictingUser(null);
                                                                setBanningUser(null);
                                                                setEditingTitleFor(editingTitleFor === username ? null : username);
                                                                setCustomTitleDraft(p.custom_title ?? '');
                                                            }}
                                                            className="px-[6px] py-[2px] text-[10px]"
                                                        >
                                                            {t('chat.settings.custom_title_btn')}
                                                        </Button>
                                                    )}
                                                    {canModerate && (
                                                        <>
                                                            <Button
                                                                type="button"
                                                                variant="secondary"
                                                                onClick={() => handleOpenRestrictPanel(p)}
                                                                className="px-[6px] py-[2px] text-[10px]"
                                                            >
                                                                {t('chat.settings.restrict_btn')}
                                                            </Button>
                                                            <Button
                                                                type="button"
                                                                variant="danger"
                                                                onClick={() =>
                                                                    setConfirmKickUser(confirmKickUser === username ? null : username)
                                                                }
                                                                className="px-[6px] py-[2px] text-[10px]"
                                                            >
                                                                {t('chat.info_modal.kick')}
                                                            </Button>
                                                            <Button
                                                                type="button"
                                                                variant="danger"
                                                                onClick={() => {
                                                                    setRestrictingUser(null);
                                                                    setEditingTitleFor(null);
                                                                    setBanningUser(banningUser === username ? null : username);
                                                                    setBanReasonDraft('');
                                                                }}
                                                                className="px-[6px] py-[2px] text-[10px]"
                                                            >
                                                                {t('chat.settings.ban_btn')}
                                                            </Button>
                                                        </>
                                                    )}
                                                    {canTransfer && (
                                                        <Button
                                                            type="button"
                                                            variant="secondary"
                                                            onClick={() =>
                                                                setConfirmTransferUser(confirmTransferUser === username ? null : username)
                                                            }
                                                            className="px-[6px] py-[2px] text-[10px]"
                                                        >
                                                            {t('chat.settings.transfer_ownership_btn')}
                                                        </Button>
                                                    )}
                                                </div>
                                            </div>

                                            {editingTitleFor === username && (
                                                <div className="flex items-center gap-[6px] bg-bg-page border border-border p-[8px]">
                                                    <input
                                                        type="text"
                                                        maxLength={32}
                                                        value={customTitleDraft}
                                                        onChange={(e) => setCustomTitleDraft(e.target.value)}
                                                        placeholder={t('chat.settings.custom_title_placeholder')}
                                                        className="flex-1 px-[6px] py-[4px] bg-input-bg border border-input-border text-text-main text-[11px] outline-none focus:border-theme-link"
                                                    />
                                                    <Button
                                                        type="button"
                                                        variant="primary"
                                                        onClick={() => handleSaveCustomTitle(username)}
                                                    >
                                                        {t('chat.actions.save')}
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        variant="secondary"
                                                        onClick={() => setEditingTitleFor(null)}
                                                    >
                                                        <CloseIcon width={10} height={10} />
                                                    </Button>
                                                </div>
                                            )}

                                            {restrictingUser === username && (
                                                <div className="flex flex-col gap-[8px] bg-bg-page border border-border p-[8px]">
                                                    <div className="flex items-center justify-between gap-[8px] flex-wrap">
                                                        <span className="font-bold text-[10px] text-text-muted uppercase">
                                                            {t('chat.settings.restriction_duration')}
                                                        </span>
                                                        <CustomSelect<RestrictionDuration>
                                                            options={durationOptions}
                                                            value={restrictionDuration}
                                                            onChange={setRestrictionDuration}
                                                            className="w-[150px]"
                                                        />
                                                    </div>

                                                    {restrictionDuration !== 'clear' && (
                                                        <div className="grid grid-cols-2 gap-[4px] max-sm:grid-cols-1">
                                                            {PERMISSION_KEYS.map((key) => {
                                                                const checked = overrideDraft[key] === false;
                                                                return (
                                                                    <label
                                                                        key={key}
                                                                        className="flex items-center justify-between gap-[6px] px-[6px] py-[3px] bg-bg-box border border-border text-[10px] cursor-pointer"
                                                                    >
                                                                        <span>{t(`chat.permissions.${key}`)}</span>
                                                                        <input
                                                                            type="checkbox"
                                                                            checked={checked}
                                                                            onChange={() => handleToggleOverride(key)}
                                                                        />
                                                                    </label>
                                                                );
                                                            })}
                                                        </div>
                                                    )}

                                                    <div className="flex justify-end gap-[6px]">
                                                        <Button
                                                            type="button"
                                                            variant="secondary"
                                                            onClick={() => setRestrictingUser(null)}
                                                        >
                                                            {t('chat.actions.cancel')}
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            variant="primary"
                                                            onClick={() => handleApplyRestriction(username)}
                                                        >
                                                            {t('chat.settings.apply_btn')}
                                                        </Button>
                                                    </div>
                                                </div>
                                            )}

                                            {banningUser === username && (
                                                <div className="flex flex-col gap-[6px] bg-bg-page border border-border p-[8px]">
                                                    <input
                                                        type="text"
                                                        maxLength={256}
                                                        value={banReasonDraft}
                                                        onChange={(e) => setBanReasonDraft(e.target.value)}
                                                        placeholder={t('chat.settings.ban_reason_placeholder')}
                                                        className="w-full px-[6px] py-[4px] bg-input-bg border border-input-border text-text-main text-[11px] outline-none focus:border-theme-link"
                                                    />
                                                    <div className="flex justify-end gap-[6px]">
                                                        <Button
                                                            type="button"
                                                            variant="secondary"
                                                            onClick={() => setBanningUser(null)}
                                                        >
                                                            {t('chat.actions.cancel')}
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            variant="danger"
                                                            onClick={() => handleConfirmBan(username)}
                                                        >
                                                            {t('chat.settings.confirm_ban')}
                                                        </Button>
                                                    </div>
                                                </div>
                                            )}

                                            {confirmKickUser === username && (
                                                <div className="flex items-center justify-between gap-[8px] bg-bg-page border border-border p-[8px]">
                                                    <span>{t('chat.settings.confirm_kick_text', { username })}</span>
                                                    <div className="flex gap-[6px]">
                                                        <Button
                                                            type="button"
                                                            variant="secondary"
                                                            onClick={() => setConfirmKickUser(null)}
                                                        >
                                                            {t('chat.actions.cancel')}
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            variant="danger"
                                                            onClick={() => {
                                                                onKickMember?.(username);
                                                                setConfirmKickUser(null);
                                                            }}
                                                        >
                                                            {t('chat.info_modal.kick')}
                                                        </Button>
                                                    </div>
                                                </div>
                                            )}

                                            {confirmTransferUser === username && (
                                                <div className="flex items-center justify-between gap-[8px] bg-bg-page border border-border p-[8px]">
                                                    <span>{t('chat.settings.confirm_transfer_text', { username })}</span>
                                                    <div className="flex gap-[6px]">
                                                        <Button
                                                            type="button"
                                                            variant="secondary"
                                                            onClick={() => setConfirmTransferUser(null)}
                                                        >
                                                            {t('chat.actions.cancel')}
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            variant="primary"
                                                            onClick={() => {
                                                                onTransferOwnership?.(username);
                                                                setConfirmTransferUser(null);
                                                            }}
                                                        >
                                                            {t('chat.settings.confirm_transfer_btn')}
                                                        </Button>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="border border-border bg-bg-box divide-y divide-border">
                                {isLoadingBanned ? (
                                    <div className="p-[14px] text-center text-text-muted">
                                        {t('common.loading')}
                                    </div>
                                ) : bannedMembers.length === 0 ? (
                                    <div className="p-[14px] text-center text-text-muted">
                                        {t('chat.settings.no_banned_members')}
                                    </div>
                                ) : (
                                    bannedMembers.map((banned) => {
                                        const username = banned.user?.username;
                                        if (!username) return null;

                                        return (
                                            <div
                                                key={username}
                                                className="flex items-center justify-between gap-[8px] p-[10px_12px]"
                                            >
                                                <div className="flex items-center gap-[8px] min-w-0">
                                                    <Avatar
                                                        user={banned.user}
                                                        className="w-[28px] h-[28px] object-cover border border-border shrink-0"
                                                    />
                                                    <div className="flex flex-col min-w-0">
                                                        <span className="font-bold text-theme-link truncate">
                                                            {banned.user?.first_name || username} {banned.user?.last_name || ''}
                                                        </span>
                                                        <span className="text-[10px] text-text-muted">
                                                            @{username}
                                                            {banned.banned_at ? ` · ${formatDate(banned.banned_at)}` : ''}
                                                            {banned.banned_by?.username
                                                                ? ` · ${t('chat.settings.banned_by', { username: banned.banned_by.username })}`
                                                                : ''}
                                                        </span>
                                                        {banned.ban_reason && (
                                                            <span className="text-[10px] text-theme-error">
                                                                {banned.ban_reason}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                                <Button
                                                    type="button"
                                                    variant="secondary"
                                                    onClick={() => onUnbanMember?.(username)}
                                                    className="px-[8px] py-[2px] text-[10px] shrink-0"
                                                >
                                                    {t('chat.settings.unban_btn')}
                                                </Button>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </Modal>
    );
}