import { useState, useEffect, useMemo, useRef } from 'react';
import type { ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from '@components/modals/Modal.jsx';
import Button from '@ui/Button';
import Avatar from '@ui/Avatar';
import CustomSelect from '@ui/CustomSelect';
import type { CustomSelectOption } from '@ui/CustomSelect';
import RichText from '@common/RichText';
import SmartEditor from '@components/editor/SmartEditor';
import {
    getPresetConfig,
    getTipTapTextLength,
    isValidHexColor,
} from '@components/editor/presets';
import { CloseIcon } from '@ui/Icons';
import { useDateFormatter } from '@hooks/useDateFormatter';
import { DEFAULT_AVATARS } from '@/utils/avatar';
import { getPlainText, hasRichContent, parseRichText } from '../utils/messageParser';
import {
    CHAT_ROLE_RANK,
    isFutureIsoDate,
    resolveParticipantCustomRole,
    sortGroupParticipants,
} from '../utils/chatHelpers';
import GroupRolesTab from './GroupRolesTab';
import type {
    ChatCustomRoleData,
    ChatData,
    ChatParticipantData,
    ChatPermissionKey,
    ChatPermissionsData,
    ChatPermissionsOverride,
    ChatRoleValue,
    SaveChatCustomRolePayload,
} from '@/types/chat';
import type { TipTapDoc, UserData } from '@/types/user';

type SettingsTab = 'general' | 'permissions' | 'roles' | 'members';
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
    groupRoles?: ChatCustomRoleData[];
    isLoadingRoles?: boolean;
    isSavingRole?: boolean;
    onLoadRoles?: () => void;
    onCreateRole?: (payload: SaveChatCustomRolePayload, onSuccess?: () => void) => void;
    onUpdateRole?: (
        roleId: number,
        payload: SaveChatCustomRolePayload,
        onSuccess?: () => void
    ) => void;
    onDeleteRole?: (roleId: number, onSuccess?: () => void) => void;
    onAssignCustomRole?: (username: string, customRoleId: number | null) => void;
    onDeleteGroup?: () => void;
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
    delete_messages: false,
    restrict_members: false,
    kick_members: false,
    ban_members: false,
    manage_roles: false,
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

const PERMISSION_GROUPS: ReadonlyArray<{
    id: 'content' | 'sharing' | 'management';
    keys: readonly ChatPermissionKey[];
}> = [
    {
        id: 'content',
        keys: [
            'send_messages',
            'send_photos',
            'send_videos',
            'send_documents',
            'send_stickers',
            'send_links',
        ],
    },
    {
        id: 'sharing',
        keys: [
            'send_share_users',
            'send_share_posts',
            'send_share_comments',
            'send_share_spaces',
            'send_share_sticker_packs',
            'send_share_chats',
        ],
    },
    {
        id: 'management',
        keys: ['add_members', 'pin_messages', 'edit_own_tags', 'change_info'],
    },
];

const PRIORITY_OWNER = 10000;
const PRIORITY_ADMIN = 1000;
const PRIORITY_MODERATOR = 100;

function getParticipantPriority(
    participant: ChatParticipantData,
    ownerUsername: string | null,
    roles: ChatCustomRoleData[]
): number {
    if (
        participant.role === 'owner' ||
        (ownerUsername !== null && participant.user?.username === ownerUsername)
    ) {
        return PRIORITY_OWNER;
    }
    if (participant.role === 'admin') {
        return PRIORITY_ADMIN;
    }
    const customRole = resolveParticipantCustomRole(participant, roles);
    const customPriority = customRole ? Math.max(1, customRole.priority) : 0;
    if (participant.role === 'moderator') {
        return Math.max(PRIORITY_MODERATOR, customPriority);
    }
    return customPriority;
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
    groupRoles = [],
    isLoadingRoles = false,
    isSavingRole = false,
    onLoadRoles,
    onCreateRole,
    onUpdateRole,
    onDeleteRole,
    onAssignCustomRole,
    onDeleteGroup,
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

    const effectiveRoles = useMemo<ChatCustomRoleData[]>(
        () => (groupRoles.length > 0 ? groupRoles : chat.roles ?? []),
        [groupRoles, chat.roles]
    );

    const myParticipant = useMemo<ChatParticipantData | null>(
        () =>
            currentUsername
                ? (chat.participants || []).find((p) => p.user?.username === currentUsername) ?? null
                : null,
        [chat.participants, currentUsername]
    );

    const isOwner = currentRole === 'owner';
    const canDeleteGroup = isOwner && (chat.can_delete_group ?? true);
    const isAdmin = currentRole === 'owner' || currentRole === 'admin';
    const isStaff = isAdmin || currentRole === 'moderator';
    const myPermissions = chat.my_permissions ?? null;
    const canEditGeneral = isAdmin || Boolean(myPermissions?.change_info);
    const canManageRoles = isAdmin || Boolean(myPermissions?.manage_roles);
    const canRestrictMembers = isAdmin || Boolean(myPermissions?.restrict_members);
    const canKickMembers = isAdmin || Boolean(myPermissions?.kick_members);
    const canBanMembers = isAdmin || Boolean(myPermissions?.ban_members);
    const hasModerationAbility =
        isStaff ||
        Boolean(
            myPermissions?.delete_messages ||
                myPermissions?.restrict_members ||
                myPermissions?.kick_members ||
                myPermissions?.ban_members ||
                myPermissions?.manage_roles
        );

    const myPriority = useMemo<number>(() => {
        if (currentRole === 'owner') return PRIORITY_OWNER;
        if (currentRole === 'admin') return PRIORITY_ADMIN;
        const customRole = myParticipant
            ? resolveParticipantCustomRole(myParticipant, effectiveRoles)
            : chat.my_custom_role ?? null;
        const customPriority = customRole ? Math.max(1, customRole.priority) : 0;
        if (currentRole === 'moderator') {
            return Math.max(PRIORITY_MODERATOR, customPriority);
        }
        return customPriority;
    }, [currentRole, myParticipant, chat.my_custom_role, effectiveRoles]);

    const availableTabs = useMemo<SettingsTab[]>(() => {
        const tabs: SettingsTab[] = [];
        if (canEditGeneral) tabs.push('general');
        if (isAdmin) tabs.push('permissions');
        if (canManageRoles) tabs.push('roles');
        if (hasModerationAbility) tabs.push('members');
        return tabs;
    }, [canEditGeneral, isAdmin, canManageRoles, hasModerationAbility]);

    const [activeTab, setActiveTab] = useState<SettingsTab>(availableTabs[0] ?? 'general');
    const [membersSubTab, setMembersSubTab] = useState<MembersSubTab>('active');
    const [memberSearch, setMemberSearch] = useState<string>('');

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
    const [deleteConfirmStep, setDeleteConfirmStep] = useState<0 | 1 | 2>(0);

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
        setDeleteConfirmStep(0);
        setMembersSubTab('active');
        setMemberSearch('');
        setAvatarPreview(null);
    }, [chat.slug, isOpen]);

    useEffect(() => {
        if (!canDeleteGroup || activeTab !== 'general') {
            setDeleteConfirmStep(0);
        }
    }, [canDeleteGroup, activeTab]);

    useEffect(() => {
        return () => {
            if (avatarPreview) {
                URL.revokeObjectURL(avatarPreview);
            }
        };
    }, [avatarPreview]);

    useEffect(() => {
        if (isOpen && activeTab === 'members' && membersSubTab === 'banned' && canBanMembers) {
            onLoadBannedMembers?.();
        }
    }, [isOpen, activeTab, membersSubTab, canBanMembers, onLoadBannedMembers]);

    useEffect(() => {
        if (
            isOpen &&
            canManageRoles &&
            (activeTab === 'roles' || (activeTab === 'members' && membersSubTab === 'active'))
        ) {
            onLoadRoles?.();
        }
    }, [isOpen, activeTab, membersSubTab, canManageRoles, onLoadRoles]);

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

    const assignableRoleOptions = useMemo<CustomSelectOption<string>[]>(() => {
        const list: CustomSelectOption<string>[] = [
            { value: '', label: t('chat.settings.roles_none_option') },
        ];
        const sorted = [...effectiveRoles].sort((a, b) => b.priority - a.priority);
        for (const role of sorted) {
            if (isOwner || role.priority < myPriority) {
                list.push({ value: String(role.id), label: role.name_plain });
            }
        }
        return list;
    }, [effectiveRoles, isOwner, myPriority, t]);

    const filteredParticipants = useMemo(() => {
        const list = (chat.participants || []).filter((p) => p.user);
        const query = memberSearch.trim().toLowerCase();
        const filtered = !query
            ? list
            : list.filter((p) => {
                  const fullName = `${p.user?.first_name || ''} ${p.user?.last_name || ''}`.toLowerCase();
                  const username = (p.user?.username || '').toLowerCase();
                  const title = (p.custom_title || '').toLowerCase();
                  const roleName = (
                      resolveParticipantCustomRole(p, effectiveRoles)?.name_plain || ''
                  ).toLowerCase();
                  return (
                      fullName.includes(query) ||
                      username.includes(query) ||
                      title.includes(query) ||
                      roleName.includes(query)
                  );
              });
        return sortGroupParticipants(filtered, chat.owner_username, effectiveRoles);
    }, [chat.participants, chat.owner_username, effectiveRoles, memberSearch]);

    if (!isOpen || availableTabs.length === 0) return null;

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

    const chatTitleMaxLength = getPresetConfig('chat_title').maxLength;
    const groupTitleLength = getTipTapTextLength(groupTitle);
    const isGroupTitleTooLong = groupTitleLength > chatTitleMaxLength;
    const hasTitle = hasRichContent(groupTitle);
    const isGroupTitleValid = hasTitle && !isGroupTitleTooLong;

    const handleSaveGeneralInfo = () => {
        if (!isGroupTitleValid) return;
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
        setConfirmKickUser(null);
        setConfirmTransferUser(null);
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
            case 'roles':
                return t('chat.settings.tab_roles');
            case 'members':
                return t('chat.settings.tab_members');
        }
    };

    const getPermissionGroupLabel = (id: 'content' | 'sharing' | 'management'): string => {
        switch (id) {
            case 'content':
                return t('chat.settings.perm_group_content');
            case 'sharing':
                return t('chat.settings.perm_group_sharing');
            case 'management':
                return t('chat.settings.perm_group_management');
        }
    };

    const hasCustomAvatar = Boolean(avatarPreview ?? chat.avatar);
    const displayedAvatar = avatarPreview ?? chat.avatar ?? DEFAULT_AVATARS.conversation;
    const displayGroupTitle =
        getPlainText(chat.title).trim() || t('chat.modals.group_title_placeholder');

    const handleConfirmDeleteGroup = () => {
        if (!canDeleteGroup || !onDeleteGroup) return;
        setDeleteConfirmStep(0);
        onDeleteGroup();
        onClose();
    };

    return (
        <Modal
            isOpen={true}
            onClose={onClose}
            title={t('chat.settings.title')}
            sizeClass="modal-md"
            bodyClassName="!p-0 flex flex-col max-h-[84vh]"
            footer={
                <div className="flex items-center justify-between w-full gap-[8px]">
                    <span className="text-[10px] text-text-muted">
                        {currentRole ? getRoleLabel(currentRole) : ''}
                    </span>
                    <Button type="button" variant="secondary" onClick={onClose}>
                        {t('action.close')}
                    </Button>
                </div>
            }
        >
            {/* Шапка-картка бесіди */}
            <div className="px-[16px] py-[14px] bg-header-bg border-b border-border flex items-center gap-[14px] max-sm:flex-col max-sm:items-start">
                <div className="relative shrink-0">
                    <div
                        onClick={canEditGeneral ? () => avatarInputRef.current?.click() : undefined}
                        title={canEditGeneral ? t('chat.settings.change_avatar') : undefined}
                        className={`group relative w-[74px] h-[74px] border border-border bg-bg-box overflow-hidden ${
                            canEditGeneral ? 'cursor-pointer hover:border-theme-link transition-colors' : ''
                        }`}
                    >
                        <img
                            src={displayedAvatar}
                            alt=""
                            className="w-full h-full object-cover block"
                        />
                        {canEditGeneral && (
                            <div className="absolute inset-x-0 bottom-0 py-[3px] bg-black/55 text-white text-[9px] font-bold text-center opacity-90 group-hover:opacity-100 transition-opacity">
                                {t('chat.settings.change_avatar')}
                            </div>
                        )}
                    </div>
                    {canEditGeneral && hasCustomAvatar && (
                        <button
                            type="button"
                            onClick={handleRemoveAvatar}
                            title={t('action.delete')}
                            className="absolute -top-[6px] -right-[6px] w-[18px] h-[18px] bg-bg-box border border-border text-text-muted hover:text-theme-error flex items-center justify-center cursor-pointer p-0"
                        >
                            <CloseIcon width={10} height={10} />
                        </button>
                    )}
                    <input
                        ref={avatarInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarChange}
                        className="hidden"
                    />
                </div>

                <div className="flex flex-col gap-[4px] min-w-0 flex-1">
                    <div className="text-[14px] font-bold text-theme-link truncate">
                        {hasTitle ? (
                            <RichText
                                text={groupTitle}
                                className="post-text [&_p]:inline [&_p]:m-0"
                                limit={100000}
                            />
                        ) : (
                            t('chat.modals.group_title_placeholder')
                        )}
                    </div>
                    <div className="flex items-center gap-[6px] flex-wrap text-[10px] text-text-muted">
                        <span>{t('chat.participants_count', { count: chat.participants_count })}</span>
                        {chat.is_locked && (
                            <span className="px-[5px] py-[1px] bg-bg-box border border-theme-error/50 text-theme-error font-bold">
                                {t('chat.settings.lock_group')}
                            </span>
                        )}
                        {(chat.slow_mode_seconds ?? 0) > 0 && (
                            <span className="px-[5px] py-[1px] bg-bg-box border border-border text-text-main">
                                {t('chat.settings.slow_mode_badge', { seconds: chat.slow_mode_seconds })}
                            </span>
                        )}
                    </div>
                </div>
            </div>

            {/* Навігаційні вкладки */}
            <div className="flex items-center gap-[4px] px-[14px] pt-[8px] border-b border-border bg-bg-page">
                {availableTabs.map((tab) => {
                    const isActive = activeTab === tab;
                    return (
                        <button
                            key={tab}
                            type="button"
                            onClick={() => setActiveTab(tab)}
                            className={`px-[12px] py-[7px] text-[11px] font-bold border border-b-0 cursor-pointer transition-colors ${
                                isActive
                                    ? 'bg-bg-box border-border text-theme-link -mb-[1px]'
                                    : 'bg-transparent border-transparent text-text-muted hover:text-text-main'
                            }`}
                        >
                            {getTabLabel(tab)}
                            {tab === 'members' ? ` (${chat.participants_count})` : ''}
                        </button>
                    );
                })}
            </div>

            {/* Контент вкладок */}
            <div className="p-[16px] overflow-y-auto custom-scrollbar flex flex-col gap-[14px] text-[11px] text-text-main bg-bg-box flex-1">
                {activeTab === 'general' && canEditGeneral && (
                    <div className="flex flex-col gap-[14px]">
                        <div className="flex flex-col gap-[12px] bg-bg-page border border-border p-[14px]">
                            <div className="flex flex-col gap-[4px]">
                                <div className="flex items-center justify-between gap-[8px]">
                                    <label className="text-[11px] font-bold text-theme-link">
                                        {t('chat.info_modal.group_title')} <span className="text-theme-error">*</span>
                                    </label>
                                    <span
                                        className={`text-[10px] ${
                                            isGroupTitleTooLong
                                                ? 'text-theme-error font-bold'
                                                : 'text-text-muted'
                                        }`}
                                    >
                                        {groupTitleLength}/{chatTitleMaxLength}
                                    </span>
                                </div>
                                <div
                                    className={`border bg-input-bg transition-colors focus-within:border-theme-link ${
                                        isGroupTitleTooLong ? 'border-theme-error' : 'border-input-border'
                                    }`}
                                >
                                    <SmartEditor
                                        key={`settings_title_${chat.slug}`}
                                        preset="chat_title"
                                        className="min-h-[36px] px-[8px] py-[7px] text-[12px] outline-none"
                                        value={groupTitle}
                                        onChange={setGroupTitle}
                                        onEnter={handleSaveGeneralInfo}
                                        placeholder={t('chat.modals.group_title_placeholder')}
                                    />
                                </div>
                                {isGroupTitleTooLong && (
                                    <span className="text-[10px] text-theme-error">
                                        {t('code.ERR_TEXT_TOO_LONG')}
                                    </span>
                                )}
                            </div>

                            <div className="flex flex-col gap-[4px]">
                                <label className="text-[11px] font-bold text-theme-link">
                                    {t('chat.info_modal.group_desc')}
                                </label>
                                <div className="border border-input-border bg-input-bg focus-within:border-theme-link">
                                    <SmartEditor
                                        key={`settings_desc_${chat.slug}`}
                                        preset="bio"
                                        className="min-h-[60px] px-[8px] py-[7px] text-[11px] outline-none"
                                        value={groupDesc}
                                        onChange={setGroupDesc}
                                        placeholder={t('chat.modals.group_desc_placeholder')}
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end pt-[2px]">
                                <Button
                                    type="button"
                                    variant="primary"
                                    disabled={!isGroupTitleValid}
                                    onClick={handleSaveGeneralInfo}
                                >
                                    {t('chat.actions.save')}
                                </Button>
                            </div>
                        </div>

                        {isAdmin && (
                            <div className="flex flex-col bg-bg-page border border-border divide-y divide-border">
                                <label className="flex items-center justify-between gap-[12px] p-[12px] cursor-pointer hover:bg-bg-hover/60 transition-colors">
                                    <div className="flex flex-col gap-[2px]">
                                        <span className="font-bold text-text-main">
                                            {t('chat.settings.lock_group')}
                                        </span>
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

                                <div className="flex items-center justify-between gap-[12px] p-[12px] max-sm:flex-col max-sm:items-start">
                                    <div className="flex flex-col gap-[2px]">
                                        <span className="font-bold text-text-main">
                                            {t('chat.settings.slow_mode')}
                                        </span>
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

                        {canDeleteGroup && onDeleteGroup && (
                            <div className="flex flex-col gap-[10px] bg-bg-page border border-theme-error/50 p-[12px]">
                                <div className="flex flex-col gap-[2px]">
                                    <span className="font-bold text-theme-error">
                                        {t('chat.settings.delete_section_title')}
                                    </span>
                                    <span className="text-[10px] text-text-muted">
                                        {t('chat.settings.delete_section_hint')}
                                    </span>
                                </div>

                                {deleteConfirmStep === 0 && (
                                    <div className="flex justify-end">
                                        <Button
                                            type="button"
                                            variant="danger"
                                            onClick={() => setDeleteConfirmStep(1)}
                                        >
                                            {t('chat.info_modal.delete_group_btn')}
                                        </Button>
                                    </div>
                                )}

                                {deleteConfirmStep === 1 && (
                                    <div className="flex flex-col gap-[8px] border-t border-theme-error/30 pt-[10px]">
                                        <span className="font-bold text-theme-error">
                                            {t('chat.info_modal.delete_group_step1_title')}
                                        </span>
                                        <span className="text-[10px] text-text-main">
                                            {t('chat.info_modal.delete_group_step1_desc', {
                                                title: displayGroupTitle,
                                            })}
                                        </span>
                                        <div className="flex justify-end gap-[6px] flex-wrap">
                                            <Button
                                                type="button"
                                                variant="secondary"
                                                onClick={() => setDeleteConfirmStep(0)}
                                            >
                                                {t('chat.actions.cancel')}
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="danger"
                                                onClick={() => setDeleteConfirmStep(2)}
                                            >
                                                {t('chat.info_modal.delete_group_step1_confirm')}
                                            </Button>
                                        </div>
                                    </div>
                                )}

                                {deleteConfirmStep === 2 && (
                                    <div className="flex flex-col gap-[8px] border-t border-theme-error/30 pt-[10px]">
                                        <span className="font-bold text-theme-error">
                                            {t('chat.info_modal.delete_group_step2_title')}
                                        </span>
                                        <span className="text-[10px] text-text-main">
                                            {t('chat.info_modal.delete_group_step2_desc', {
                                                title: displayGroupTitle,
                                            })}
                                        </span>
                                        <div className="flex justify-end gap-[6px] flex-wrap">
                                            <Button
                                                type="button"
                                                variant="secondary"
                                                onClick={() => setDeleteConfirmStep(1)}
                                            >
                                                {t('chat.info_modal.delete_group_back')}
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="danger"
                                                onClick={handleConfirmDeleteGroup}
                                            >
                                                {t('chat.info_modal.delete_group_step2_confirm')}
                                            </Button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'permissions' && isAdmin && (
                    <div className="flex flex-col gap-[12px]">
                        {chat.is_locked && (
                            <div className="px-[10px] py-[7px] bg-bg-page border border-theme-error/50 text-[10px] text-theme-error">
                                {t('chat.settings.locked_overrides_permissions')}
                            </div>
                        )}

                        {PERMISSION_GROUPS.map((group) => (
                            <div key={group.id} className="flex flex-col border border-border bg-bg-page">
                                <div className="px-[12px] py-[6px] bg-header-bg border-b border-border text-[10px] font-bold uppercase text-text-muted tracking-wide">
                                    {getPermissionGroupLabel(group.id)}
                                </div>
                                <div className="divide-y divide-border bg-bg-box">
                                    {group.keys.map((key) => (
                                        <label
                                            key={key}
                                            className="flex items-center justify-between gap-[10px] px-[12px] py-[8px] hover:bg-bg-hover cursor-pointer transition-colors"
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
                            </div>
                        ))}

                        <div className="flex justify-end pt-[2px]">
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

                {activeTab === 'roles' && canManageRoles && (
                    <GroupRolesTab
                        roles={effectiveRoles}
                        isLoading={isLoadingRoles}
                        isSaving={isSavingRole}
                        isOwner={isOwner}
                        actorPriority={myPriority}
                        myPermissions={myPermissions}
                        onCreateRole={onCreateRole}
                        onUpdateRole={onUpdateRole}
                        onDeleteRole={onDeleteRole}
                    />
                )}

                {activeTab === 'members' && hasModerationAbility && (
                    <div className="flex flex-col gap-[10px]">
                        <div className="flex items-center justify-between gap-[8px] flex-wrap">
                            <div className="flex items-center gap-[6px]">
                                <Button
                                    type="button"
                                    variant={membersSubTab === 'active' ? 'primary' : 'secondary'}
                                    onClick={() => setMembersSubTab('active')}
                                >
                                    {t('chat.info_modal.participants')} ({chat.participants_count})
                                </Button>
                                {canBanMembers && (
                                    <Button
                                        type="button"
                                        variant={membersSubTab === 'banned' ? 'primary' : 'secondary'}
                                        onClick={() => setMembersSubTab('banned')}
                                    >
                                        {t('chat.settings.banned_members')} ({bannedMembers.length})
                                    </Button>
                                )}
                            </div>

                            {membersSubTab === 'active' && (
                                <div className="relative flex items-center border border-input-border bg-input-bg focus-within:border-theme-link min-w-[190px] flex-1 max-w-[260px]">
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
                                            className="absolute right-[6px] bg-transparent border-none p-0 text-text-muted hover:text-theme-link flex items-center justify-center cursor-pointer"
                                        >
                                            <CloseIcon width={10} height={10} />
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>

                        {membersSubTab === 'active' ? (
                            <div className="border border-border bg-bg-box divide-y divide-border">
                                {filteredParticipants.length === 0 ? (
                                    <div className="p-[16px] text-center text-text-muted">
                                        {t('chat.modals.no_users_found')}
                                    </div>
                                ) : (
                                    filteredParticipants.map((p) => {
                                        if (!p.user) return null;
                                        const username = p.user.username;
                                        const isNotSelfOrOwner =
                                            username !== currentUsername &&
                                            username !== chat.owner_username;
                                        const targetPriority = getParticipantPriority(
                                            p,
                                            chat.owner_username,
                                            effectiveRoles
                                        );
                                        const canOutrank =
                                            isNotSelfOrOwner && (isOwner || myPriority > targetPriority);
                                        const canRestrict = canRestrictMembers && canOutrank;
                                        const canKick = canKickMembers && canOutrank;
                                        const canBan = canBanMembers && canOutrank;
                                        const canEditOwnTitle =
                                            isAdmin ||
                                            (currentRole === 'moderator' &&
                                                (myPermissions?.edit_own_tags ?? true));
                                        const canEditTitle =
                                            (hasModerationAbility && canOutrank) ||
                                            (username === currentUsername && canEditOwnTitle);
                                        const canChangeRole =
                                            currentRole !== null &&
                                            isAdmin &&
                                            isNotSelfOrOwner &&
                                            CHAT_ROLE_RANK[currentRole] > CHAT_ROLE_RANK[p.role];
                                        const canAssignRole =
                                            canManageRoles &&
                                            canOutrank &&
                                            (assignableRoleOptions.length > 1 ||
                                                p.custom_role_id != null);
                                        const canTransfer = isOwner && username !== currentUsername;
                                        const isRestricted = isFutureIsoDate(p.restricted_until);
                                        const customRole = resolveParticipantCustomRole(
                                            p,
                                            effectiveRoles
                                        );
                                        const customRoleColor = isValidHexColor(customRole?.color)
                                            ? customRole.color
                                            : null;
                                        const roleAssignmentValue =
                                            p.custom_role_id != null ? String(p.custom_role_id) : '';

                                        return (
                                            <div key={username} className="p-[10px_12px] flex flex-col gap-[8px]">
                                                <div className="flex items-center justify-between gap-[10px] flex-wrap">
                                                    <div className="flex items-center gap-[9px] min-w-0">
                                                        <Avatar
                                                            user={p.user}
                                                            className="w-[34px] h-[34px] object-cover border border-border shrink-0"
                                                        />
                                                        <div className="flex flex-col min-w-0 gap-[1px]">
                                                            <div className="flex items-center gap-[5px] flex-wrap">
                                                                <span className="font-bold text-theme-link truncate">
                                                                    {p.user.first_name || username} {p.user.last_name || ''}
                                                                </span>
                                                                <span className="text-[10px] text-text-muted">
                                                                    @{username}
                                                                </span>
                                                                {p.role !== 'member' && (
                                                                    <span className="text-[9px] px-[5px] py-[0.5px] bg-bg-page border border-theme-link/40 text-theme-link font-bold">
                                                                        {getRoleLabel(p.role)}
                                                                    </span>
                                                                )}
                                                                {customRole && (
                                                                    <span
                                                                        className="text-[9px] px-[5px] py-[0.5px] bg-bg-page border border-border text-text-muted inline-flex items-center"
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
                                                                {p.custom_title && p.custom_title.trim().length > 0 && (
                                                                    <span className="text-[9px] px-[5px] py-[0.5px] bg-bg-page border border-border text-text-muted">
                                                                        {p.custom_title.trim()}
                                                                    </span>
                                                                )}
                                                                {isRestricted && (
                                                                    <span className="text-[9px] px-[5px] py-[0.5px] bg-bg-page border border-theme-error/50 text-theme-error">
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
                                                                className="w-[120px]"
                                                            />
                                                        )}
                                                        {canAssignRole && (
                                                            <CustomSelect<string>
                                                                options={assignableRoleOptions}
                                                                value={roleAssignmentValue}
                                                                onChange={(val) => {
                                                                    const parsed =
                                                                        val === ''
                                                                            ? null
                                                                            : Number.parseInt(val, 10);
                                                                    const nextRoleId =
                                                                        parsed !== null && Number.isNaN(parsed)
                                                                            ? null
                                                                            : parsed;
                                                                    if (nextRoleId !== (p.custom_role_id ?? null)) {
                                                                        onAssignCustomRole?.(username, nextRoleId);
                                                                    }
                                                                }}
                                                                className="w-[140px]"
                                                            />
                                                        )}
                                                        {canEditTitle && (
                                                            <Button
                                                                type="button"
                                                                variant="secondary"
                                                                onClick={() => {
                                                                    setRestrictingUser(null);
                                                                    setBanningUser(null);
                                                                    setConfirmKickUser(null);
                                                                    setConfirmTransferUser(null);
                                                                    setEditingTitleFor(
                                                                        editingTitleFor === username ? null : username
                                                                    );
                                                                    setCustomTitleDraft(p.custom_title ?? '');
                                                                }}
                                                                className="px-[7px] py-[2px] text-[10px]"
                                                            >
                                                                {t('chat.settings.custom_title_btn')}
                                                            </Button>
                                                        )}
                                                        {canRestrict && (
                                                            <Button
                                                                type="button"
                                                                variant="secondary"
                                                                onClick={() => handleOpenRestrictPanel(p)}
                                                                className="px-[7px] py-[2px] text-[10px]"
                                                            >
                                                                {t('chat.settings.restrict_btn')}
                                                            </Button>
                                                        )}
                                                        {canKick && (
                                                            <Button
                                                                type="button"
                                                                variant="danger"
                                                                onClick={() => {
                                                                    setRestrictingUser(null);
                                                                    setEditingTitleFor(null);
                                                                    setBanningUser(null);
                                                                    setConfirmTransferUser(null);
                                                                    setConfirmKickUser(
                                                                        confirmKickUser === username ? null : username
                                                                    );
                                                                }}
                                                                className="px-[7px] py-[2px] text-[10px]"
                                                            >
                                                                {t('chat.info_modal.kick')}
                                                            </Button>
                                                        )}
                                                        {canBan && (
                                                            <Button
                                                                type="button"
                                                                variant="danger"
                                                                onClick={() => {
                                                                    setRestrictingUser(null);
                                                                    setEditingTitleFor(null);
                                                                    setConfirmKickUser(null);
                                                                    setConfirmTransferUser(null);
                                                                    setBanningUser(
                                                                        banningUser === username ? null : username
                                                                    );
                                                                    setBanReasonDraft('');
                                                                }}
                                                                className="px-[7px] py-[2px] text-[10px]"
                                                            >
                                                                {t('chat.settings.ban_btn')}
                                                            </Button>
                                                        )}
                                                        {canTransfer && (
                                                            <Button
                                                                type="button"
                                                                variant="secondary"
                                                                onClick={() => {
                                                                    setRestrictingUser(null);
                                                                    setEditingTitleFor(null);
                                                                    setBanningUser(null);
                                                                    setConfirmKickUser(null);
                                                                    setConfirmTransferUser(
                                                                        confirmTransferUser === username ? null : username
                                                                    );
                                                                }}
                                                                className="px-[7px] py-[2px] text-[10px]"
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
                                                            className="flex-1 px-[7px] py-[5px] bg-input-bg border border-input-border text-text-main text-[11px] outline-none focus:border-theme-link"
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
                                                    <div className="flex flex-col gap-[8px] bg-bg-page border border-border p-[10px]">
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
                                                                            className="flex items-center justify-between gap-[6px] px-[7px] py-[4px] bg-bg-box border border-border text-[10px] cursor-pointer hover:bg-bg-hover"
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
                                                    <div className="flex flex-col gap-[6px] bg-bg-page border border-border p-[10px]">
                                                        <input
                                                            type="text"
                                                            maxLength={255}
                                                            value={banReasonDraft}
                                                            onChange={(e) => setBanReasonDraft(e.target.value)}
                                                            placeholder={t('chat.settings.ban_reason_placeholder')}
                                                            className="w-full px-[7px] py-[5px] bg-input-bg border border-input-border text-text-main text-[11px] outline-none focus:border-theme-link"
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
                                                    <div className="flex items-center justify-between gap-[8px] bg-bg-page border border-border p-[10px] flex-wrap">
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
                                                    <div className="flex items-center justify-between gap-[8px] bg-bg-page border border-border p-[10px] flex-wrap">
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
                                    })
                                )}
                            </div>
                        ) : (
                            <div className="border border-border bg-bg-box divide-y divide-border">
                                {isLoadingBanned ? (
                                    <div className="p-[16px] text-center text-text-muted">
                                        {t('common.loading')}
                                    </div>
                                ) : bannedMembers.length === 0 ? (
                                    <div className="p-[16px] text-center text-text-muted">
                                        {t('chat.settings.no_banned_members')}
                                    </div>
                                ) : (
                                    bannedMembers.map((banned) => {
                                        const username = banned.user?.username;
                                        if (!username) return null;

                                        return (
                                            <div
                                                key={username}
                                                className="flex items-center justify-between gap-[10px] p-[10px_12px]"
                                            >
                                                <div className="flex items-center gap-[9px] min-w-0">
                                                    <Avatar
                                                        user={banned.user}
                                                        className="w-[30px] h-[30px] object-cover border border-border shrink-0"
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