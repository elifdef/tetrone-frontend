import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '@ui/Button';
import RichText from '@common/RichText';
import SmartEditor from '@components/editor/SmartEditor';
import {
    getPresetConfig,
    getTipTapTextLength,
    isValidHexColor,
} from '@components/editor/presets';
import { hasRichContent, parseRichText } from '../utils/messageParser';
import type {
    ChatCustomRoleData,
    ChatGroupPermissionKey,
    ChatModerationPermissionKey,
    ChatPermissionKey,
    ChatPermissionsData,
    SaveChatCustomRolePayload,
} from '@/types/chat';
import type { TipTapDoc } from '@/types/tiptap';

export interface GroupRolesTabProps {
    roles: ChatCustomRoleData[];
    isLoading: boolean;
    isSaving: boolean;
    isOwner: boolean;
    actorPriority?: number;
    myPermissions?: ChatPermissionsData | null;
    onCreateRole?: (payload: SaveChatCustomRolePayload, onSuccess?: () => void) => void;
    onUpdateRole?: (
        roleId: number,
        payload: SaveChatCustomRolePayload,
        onSuccess?: () => void
    ) => void;
    onDeleteRole?: (roleId: number, onSuccess?: () => void) => void;
}

const ROLE_HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;
const DEFAULT_PICKER_COLOR = '#5b9bd5';
const MIN_ROLE_PRIORITY = 1;
const MAX_ROLE_PRIORITY = 999;

const GROUP_ROLE_GENERAL_KEYS: readonly ChatGroupPermissionKey[] = [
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

const GROUP_ROLE_MODERATION_KEYS: readonly ChatModerationPermissionKey[] = [
    'delete_messages',
    'restrict_members',
    'kick_members',
    'ban_members',
    'manage_roles',
];

const ALL_DENIED_PERMISSIONS: ChatPermissionsData = {
    send_messages: false,
    send_photos: false,
    send_videos: false,
    send_documents: false,
    send_stickers: false,
    send_links: false,
    send_share_users: false,
    send_share_posts: false,
    send_share_comments: false,
    send_share_spaces: false,
    send_share_sticker_packs: false,
    send_share_chats: false,
    add_members: false,
    pin_messages: false,
    edit_own_tags: false,
    change_info: false,
    delete_messages: false,
    restrict_members: false,
    kick_members: false,
    ban_members: false,
    manage_roles: false,
};

export default function GroupRolesTab({
    roles,
    isLoading,
    isSaving,
    isOwner,
    actorPriority,
    myPermissions,
    onCreateRole,
    onUpdateRole,
    onDeleteRole,
}: GroupRolesTabProps) {
    const { t } = useTranslation();

    const nameMaxLen = useMemo(() => getPresetConfig('chat_role_name').maxLength, []);
    const badgeMaxLen = useMemo(() => getPresetConfig('chat_role_badge').maxLength, []);

    const [editingRoleId, setEditingRoleId] = useState<number | null>(null);
    const [formResetKey, setFormResetKey] = useState<number>(0);
    const [nameDoc, setNameDoc] = useState<TipTapDoc | null>(null);
    const [badgeDoc, setBadgeDoc] = useState<TipTapDoc | null>(null);
    const [colorDraft, setColorDraft] = useState<string>('');
    const [priorityDraft, setPriorityDraft] = useState<string>('10');
    const [permissionsDraft, setPermissionsDraft] = useState<ChatPermissionsData>({
        ...ALL_DENIED_PERMISSIONS,
    });
    const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

    const sortedRoles = useMemo(
        () => [...roles].sort((a, b) => b.priority - a.priority),
        [roles]
    );

    const resetForm = () => {
        setEditingRoleId(null);
        setNameDoc(null);
        setBadgeDoc(null);
        setColorDraft('');
        setPriorityDraft('10');
        setPermissionsDraft({ ...ALL_DENIED_PERMISSIONS });
        setFormResetKey((prev) => prev + 1);
    };

    const startEdit = (role: ChatCustomRoleData) => {
        setConfirmDeleteId(null);
        setEditingRoleId(role.id);
        setNameDoc(parseRichText(role.name));
        setBadgeDoc(role.badge ? parseRichText(role.badge) : null);
        setColorDraft(role.color ?? '');
        setPriorityDraft(String(role.priority));
        setPermissionsDraft({
            ...ALL_DENIED_PERMISSIONS,
            ...role.permissions,
        });
        setFormResetKey((prev) => prev + 1);
    };

    const effectiveMaxPriority = isOwner
        ? MAX_ROLE_PRIORITY
        : Math.min(
              MAX_ROLE_PRIORITY,
              Math.max(0, (actorPriority ?? MAX_ROLE_PRIORITY + 1) - 1)
          );

    const canGrantPermission = (key: ChatPermissionKey): boolean => {
        if (isOwner) return true;
        return Boolean(myPermissions?.[key]);
    };

    const canManageRole = (role: ChatCustomRoleData): boolean => {
        if (isOwner) return true;
        if (actorPriority !== undefined && role.priority >= actorPriority) {
            return false;
        }
        return (Object.entries(role.permissions) as Array<[ChatPermissionKey, boolean]>).every(
            ([key, granted]) => !granted || Boolean(myPermissions?.[key])
        );
    };

    const handleTogglePermission = (key: ChatPermissionKey) => {
        if (!canGrantPermission(key)) return;
        setPermissionsDraft((prev) => ({
            ...prev,
            [key]: !prev[key],
        }));
    };

    const trimmedColor = colorDraft.trim();
    const isColorValid = trimmedColor === '' || ROLE_HEX_COLOR_REGEX.test(trimmedColor);

    const parsedPriority = Number.parseInt(priorityDraft, 10);
    const isPriorityValid =
        Number.isInteger(parsedPriority) &&
        String(parsedPriority) === priorityDraft.trim() &&
        parsedPriority >= MIN_ROLE_PRIORITY &&
        parsedPriority <= effectiveMaxPriority;

    const nameLength = getTipTapTextLength(nameDoc);
    const badgeLength = getTipTapTextLength(badgeDoc);
    const isNameValid = hasRichContent(nameDoc) && nameLength <= nameMaxLen;
    const isBadgeValid = !hasRichContent(badgeDoc) || badgeLength <= badgeMaxLen;

    const canSubmit =
        !isSaving && isNameValid && isBadgeValid && isColorValid && isPriorityValid && Boolean(nameDoc);

    const handleSubmit = () => {
        if (!canSubmit || !nameDoc) return;

        const payload: SaveChatCustomRolePayload = {
            name: nameDoc,
            badge: hasRichContent(badgeDoc) ? badgeDoc : null,
            color: trimmedColor === '' ? null : trimmedColor,
            priority: parsedPriority,
            permissions: permissionsDraft,
        };

        if (editingRoleId !== null) {
            onUpdateRole?.(editingRoleId, payload, resetForm);
        } else {
            onCreateRole?.(payload, resetForm);
        }
    };

    const handleConfirmDelete = (roleId: number) => {
        onDeleteRole?.(roleId, () => {
            setConfirmDeleteId(null);
            if (editingRoleId === roleId) {
                resetForm();
            }
        });
    };

    const renderPermissionGroup = (
        titleKey: string,
        keys: readonly ChatPermissionKey[]
    ) => (
        <div className="flex flex-col gap-[4px]">
            <span className="text-[10px] font-bold uppercase text-text-muted">{t(titleKey)}</span>
            <div className="grid grid-cols-2 gap-[4px] max-sm:grid-cols-1">
                {keys.map((key) => {
                    const allowedToToggle = canGrantPermission(key);
                    return (
                        <label
                            key={key}
                            className={`flex items-center justify-between gap-[6px] px-[6px] py-[4px] bg-bg-box border border-border text-[10px] ${
                                allowedToToggle ? 'cursor-pointer hover:bg-bg-hover' : 'opacity-50 cursor-not-allowed'
                            }`}
                        >
                            <span>{t(`chat.permissions.${key}`)}</span>
                            <input
                                type="checkbox"
                                checked={permissionsDraft[key]}
                                disabled={!allowedToToggle || isSaving}
                                onChange={() => handleTogglePermission(key)}
                            />
                        </label>
                    );
                })}
            </div>
        </div>
    );

    return (
        <div className="flex flex-col gap-[12px]">
            <div className="flex flex-col gap-[8px] bg-bg-page border border-border p-[12px]">
                <div className="flex items-center justify-between gap-[8px] flex-wrap">
                    <span className="font-bold text-[11px] text-theme-link">
                        {editingRoleId !== null
                            ? t('chat.settings.roles_edit_title')
                            : t('chat.settings.roles_create_title')}
                    </span>
                    {editingRoleId !== null && (
                        <Button
                            type="button"
                            variant="secondary"
                            disabled={isSaving}
                            onClick={resetForm}
                            className="px-[6px] py-[2px] text-[10px]"
                        >
                            {t('chat.actions.cancel')}
                        </Button>
                    )}
                </div>

                <div className="grid grid-cols-2 gap-[8px] max-sm:grid-cols-1">
                    <div className="flex flex-col gap-[4px]">
                        <div className="flex items-center justify-between text-[10px] text-text-muted">
                            <span className="font-bold uppercase">{t('chat.settings.roles_name')}</span>
                            <span>
                                {nameLength}/{nameMaxLen}
                            </span>
                        </div>
                        <div className="border border-input-border bg-input-bg focus-within:border-theme-link">
                            <SmartEditor
                                key={`role_name_${editingRoleId ?? 'new'}_${formResetKey}`}
                                preset="chat_role_name"
                                value={nameDoc}
                                onChange={setNameDoc}
                                className="min-h-[32px] p-[5px] text-[11px] outline-none"
                            />
                        </div>
                    </div>

                    <div className="flex flex-col gap-[4px]">
                        <div className="flex items-center justify-between text-[10px] text-text-muted">
                            <span className="font-bold uppercase">{t('chat.settings.roles_badge')}</span>
                            <span>
                                {badgeLength}/{badgeMaxLen}
                            </span>
                        </div>
                        <div className="border border-input-border bg-input-bg focus-within:border-theme-link">
                            <SmartEditor
                                key={`role_badge_${editingRoleId ?? 'new'}_${formResetKey}`}
                                preset="chat_role_badge"
                                value={badgeDoc}
                                onChange={setBadgeDoc}
                                className="min-h-[32px] p-[5px] text-[11px] outline-none"
                            />
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-[8px] max-sm:grid-cols-1">
                    <div className="flex flex-col gap-[4px]">
                        <label
                            htmlFor="group-role-color-text"
                            className="text-[10px] font-bold uppercase text-text-muted"
                        >
                            {t('chat.settings.roles_color')}
                        </label>
                        <div className="flex items-center gap-[6px]">
                            <input
                                type="color"
                                value={ROLE_HEX_COLOR_REGEX.test(trimmedColor) ? trimmedColor : DEFAULT_PICKER_COLOR}
                                onChange={(e) => setColorDraft(e.target.value)}
                                aria-label={t('chat.settings.roles_color_picker')}
                                className="w-[28px] h-[26px] border border-input-border bg-input-bg cursor-pointer p-0 shrink-0"
                            />
                            <input
                                id="group-role-color-text"
                                type="text"
                                maxLength={7}
                                value={colorDraft}
                                onChange={(e) => setColorDraft(e.target.value)}
                                placeholder={t('chat.settings.roles_color_placeholder')}
                                className="flex-1 px-[6px] py-[4px] bg-input-bg border border-input-border text-text-main text-[11px] outline-none focus:border-theme-link"
                            />
                            {trimmedColor !== '' && (
                                <Button
                                    type="button"
                                    variant="secondary"
                                    onClick={() => setColorDraft('')}
                                    className="px-[6px] py-[2px] text-[10px]"
                                >
                                    {t('chat.settings.roles_color_clear')}
                                </Button>
                            )}
                        </div>
                        {!isColorValid && (
                            <span className="text-[10px] text-theme-error">
                                {t('chat.settings.roles_color_invalid')}
                            </span>
                        )}
                    </div>

                    <div className="flex flex-col gap-[4px]">
                        <label
                            htmlFor="group-role-priority"
                            className="text-[10px] font-bold uppercase text-text-muted"
                        >
                            {t('chat.settings.roles_priority')}
                        </label>
                        <input
                            id="group-role-priority"
                            type="number"
                            min={MIN_ROLE_PRIORITY}
                            max={effectiveMaxPriority}
                            step={1}
                            value={priorityDraft}
                            onChange={(e) => setPriorityDraft(e.target.value)}
                            className="w-full px-[6px] py-[4px] bg-input-bg border border-input-border text-text-main text-[11px] outline-none focus:border-theme-link"
                        />
                        {!isPriorityValid && (
                            <span className="text-[10px] text-theme-error">
                                {t('chat.settings.roles_priority_invalid', {
                                    min: MIN_ROLE_PRIORITY,
                                    max: effectiveMaxPriority,
                                })}
                            </span>
                        )}
                    </div>
                </div>

                {renderPermissionGroup('chat.settings.roles_group_permissions', GROUP_ROLE_GENERAL_KEYS)}
                {renderPermissionGroup(
                    'chat.settings.roles_moderation_permissions',
                    GROUP_ROLE_MODERATION_KEYS
                )}

                <div className="flex justify-end gap-[6px]">
                    <Button
                        type="button"
                        variant="primary"
                        disabled={!canSubmit}
                        onClick={handleSubmit}
                    >
                        {editingRoleId !== null
                            ? t('chat.actions.save')
                            : t('chat.settings.roles_create_btn')}
                    </Button>
                </div>
            </div>

            <div className="border border-border bg-bg-box divide-y divide-border">
                <div className="bg-header-bg px-[12px] py-[6px] text-[11px] font-bold flex items-center justify-between">
                    <span>{t('chat.settings.roles_list_title')}</span>
                    <span className="text-[10px] font-normal text-text-muted">{sortedRoles.length}</span>
                </div>

                {isLoading ? (
                    <div className="p-[14px] text-center text-text-muted">{t('common.loading')}</div>
                ) : sortedRoles.length === 0 ? (
                    <div className="p-[14px] text-center text-text-muted">
                        {t('chat.settings.roles_empty')}
                    </div>
                ) : (
                    sortedRoles.map((role) => {
                        const validColor = isValidHexColor(role.color) ? role.color : null;
                        return (
                            <div key={role.id} className="p-[10px_12px] flex flex-col gap-[6px]">
                                <div className="flex items-center justify-between gap-[8px] flex-wrap">
                                    <div className="flex items-center gap-[6px] flex-wrap min-w-0">
                                        {validColor && (
                                            <span
                                                className="inline-block w-[10px] h-[10px] border border-border shrink-0"
                                                style={{ backgroundColor: validColor }}
                                            />
                                        )}
                                        <span className="font-bold text-[11px] text-text-main">
                                            <RichText
                                                text={parseRichText(role.name ?? role.name_plain)}
                                                className="post-text [&_p]:inline [&_p]:m-0"
                                                limit={100000}
                                            />
                                        </span>
                                        {role.badge && (
                                            <span
                                                className="text-[9px] px-[4px] py-[0.5px] bg-bg-page border border-border text-text-muted inline-flex items-center"
                                                style={
                                                    validColor
                                                        ? { borderColor: validColor, color: validColor }
                                                        : undefined
                                                }
                                            >
                                                <RichText
                                                    text={parseRichText(role.badge)}
                                                    className="post-text [&_p]:inline [&_p]:m-0"
                                                    limit={100000}
                                                />
                                            </span>
                                        )}
                                        <span className="text-[10px] text-text-muted">
                                            {t('chat.settings.roles_priority_badge', {
                                                priority: role.priority,
                                            })}
                                        </span>
                                        <span className="text-[10px] text-text-muted">
                                            {t('chat.settings.roles_members_count', {
                                                count: role.members_count,
                                            })}
                                        </span>
                                    </div>

                                    {canManageRole(role) && (
                                        <div className="flex items-center gap-[5px]">
                                            <Button
                                                type="button"
                                                variant="secondary"
                                                disabled={isSaving}
                                                onClick={() => startEdit(role)}
                                                className="px-[6px] py-[2px] text-[10px]"
                                            >
                                                {t('chat.settings.roles_edit_btn')}
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="danger"
                                                disabled={isSaving}
                                                onClick={() =>
                                                    setConfirmDeleteId(
                                                        confirmDeleteId === role.id ? null : role.id
                                                    )
                                                }
                                                className="px-[6px] py-[2px] text-[10px]"
                                            >
                                                {t('action.delete')}
                                            </Button>
                                        </div>
                                    )}
                                </div>

                                {confirmDeleteId === role.id && (
                                    <div className="flex items-center justify-between gap-[8px] bg-bg-page border border-border p-[8px] flex-wrap">
                                        <span>
                                            {t('chat.settings.roles_confirm_delete', {
                                                name: role.name_plain,
                                            })}
                                        </span>
                                        <div className="flex gap-[6px]">
                                            <Button
                                                type="button"
                                                variant="secondary"
                                                onClick={() => setConfirmDeleteId(null)}
                                            >
                                                {t('chat.actions.cancel')}
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="danger"
                                                disabled={isSaving}
                                                onClick={() => handleConfirmDelete(role.id)}
                                            >
                                                {t('action.delete')}
                                            </Button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })
                )}
            </div>
        </div>
    );
}