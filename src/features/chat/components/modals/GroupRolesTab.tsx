import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '@ui/Button';
import Checkbox from '@ui/Checkbox';
import RichText from '@common/RichText';
import SmartEditor from '@components/editor/SmartEditor';
import {
    getPresetConfig,
    getTipTapTextLength,
    isValidHexColor,
} from '@components/editor/presets';
import { hasRichContent, parseRichText } from '../utils/messageParser';
import {
    ALL_DENIED_CHAT_PERMISSIONS,
    CHAT_ALL_PERMISSION_KEYS,
    CHAT_ROLE_PERMISSION_BLOCKS,
    buildDefaultAllowedPermissions,
    countGrantedPermissions,
    getPermissionTriState,
    type PermissionBlockId,
} from '../utils/chatHelpers';
import type {
    ChatCustomRoleData,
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
const DEFAULT_PICKER_COLOR = '#45688e';
const MIN_ROLE_PRIORITY = 1;
const MAX_ROLE_PRIORITY = 999;

const PRESET_ROLE_COLORS: readonly string[] = [
    '#45688e',
    '#2563eb',
    '#7c3aed',
    '#db2777',
    '#dc2626',
    '#ea580c',
    '#d97706',
    '#16a34a',
    '#0d9488',
    '#4b5563',
];

type RolesViewMode = 'list' | 'form';

const BackArrowSvg = () => (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
        <polyline points="15 18 9 12 15 6" />
    </svg>
);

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

    const [viewMode, setViewMode] = useState<RolesViewMode>('list');
    const [editingRoleId, setEditingRoleId] = useState<number | null>(null);
    const [formResetKey, setFormResetKey] = useState<number>(0);
    const [nameDoc, setNameDoc] = useState<TipTapDoc | null>(null);
    const [colorDraft, setColorDraft] = useState<string>('');
    const [priorityDraft, setPriorityDraft] = useState<string>('10');
    const [permissionsDraft, setPermissionsDraft] = useState<ChatPermissionsData>(() =>
        buildDefaultAllowedPermissions(isOwner, myPermissions)
    );
    const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

    const sortedRoles = useMemo(
        () =>
            [...roles].sort((a, b) =>
                b.priority !== a.priority ? b.priority - a.priority : a.id - b.id
            ),
        [roles]
    );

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

    const openCreateForm = () => {
        setConfirmDeleteId(null);
        setEditingRoleId(null);
        setNameDoc(null);
        setColorDraft('');
        setPriorityDraft(String(Math.min(10, Math.max(MIN_ROLE_PRIORITY, effectiveMaxPriority))));
        setPermissionsDraft(buildDefaultAllowedPermissions(isOwner, myPermissions));
        setFormResetKey((prev) => prev + 1);
        setViewMode('form');
    };

    const backToList = () => {
        setEditingRoleId(null);
        setNameDoc(null);
        setColorDraft('');
        setPriorityDraft(String(Math.min(10, Math.max(MIN_ROLE_PRIORITY, effectiveMaxPriority))));
        setPermissionsDraft(buildDefaultAllowedPermissions(isOwner, myPermissions));
        setFormResetKey((prev) => prev + 1);
        setViewMode('list');
    };

    const startEdit = (role: ChatCustomRoleData) => {
        setConfirmDeleteId(null);
        setEditingRoleId(role.id);
        setNameDoc(parseRichText(role.name));
        setColorDraft(role.color ?? '');
        setPriorityDraft(String(role.priority));
        setPermissionsDraft({
            ...ALL_DENIED_CHAT_PERMISSIONS,
            ...role.permissions,
        });
        setFormResetKey((prev) => prev + 1);
        setViewMode('form');
    };

    const handleTogglePermission = (key: ChatPermissionKey) => {
        if (!canGrantPermission(key)) return;
        setPermissionsDraft((prev) => ({
            ...prev,
            [key]: !prev[key],
        }));
    };

    const handleToggleBlock = (keys: readonly ChatPermissionKey[]) => {
        const grantable = keys.filter(canGrantPermission);
        if (grantable.length === 0) return;
        const state = getPermissionTriState(grantable, permissionsDraft);
        const nextValue = state !== 'all';
        setPermissionsDraft((prev) => {
            const next = { ...prev };
            for (const key of grantable) {
                next[key] = nextValue;
            }
            return next;
        });
    };

    const getBlockTitle = (id: PermissionBlockId): string => {
        switch (id) {
            case 'content':
                return t('chat.settings.perm_group_content');
            case 'sharing':
                return t('chat.settings.perm_group_sharing');
            case 'management':
                return t('chat.settings.perm_group_management');
            case 'moderation':
                return t('chat.settings.roles_moderation_permissions');
        }
    };

    const trimmedColor = colorDraft.trim();
    const isColorValid = trimmedColor === '' || ROLE_HEX_COLOR_REGEX.test(trimmedColor);
    const previewColor = ROLE_HEX_COLOR_REGEX.test(trimmedColor) ? trimmedColor : null;

    const parsedPriority = Number.parseInt(priorityDraft, 10);
    const isPriorityValid =
        Number.isInteger(parsedPriority) &&
        String(parsedPriority) === priorityDraft.trim() &&
        parsedPriority >= MIN_ROLE_PRIORITY &&
        parsedPriority <= effectiveMaxPriority;

    const nameLength = getTipTapTextLength(nameDoc);
    const isNameValid = hasRichContent(nameDoc) && nameLength <= nameMaxLen;

    const canSubmit = !isSaving && isNameValid && isColorValid && isPriorityValid && Boolean(nameDoc);

    const handleSubmit = () => {
        if (!canSubmit || !nameDoc) return;

        const payload: SaveChatCustomRolePayload = {
            name: nameDoc,
            color: trimmedColor === '' ? null : trimmedColor,
            priority: parsedPriority,
            permissions: permissionsDraft,
        };

        if (editingRoleId !== null) {
            onUpdateRole?.(editingRoleId, payload, backToList);
        } else {
            onCreateRole?.(payload, backToList);
        }
    };

    const handleConfirmDelete = (roleId: number) => {
        onDeleteRole?.(roleId, () => {
            setConfirmDeleteId(null);
            if (editingRoleId === roleId) {
                backToList();
            }
        });
    };

    if (viewMode === 'form') {
        return (
            <div className="flex flex-col gap-[12px]">
                <div className="flex items-center justify-between gap-[8px] pb-[8px] border-b border-border">
                    <div className="flex items-center gap-[8px] min-w-0">
                        <Button
                            type="button"
                            variant="secondary"
                            disabled={isSaving}
                            onClick={backToList}
                            className="inline-flex items-center gap-[4px] px-[8px] py-[4px]"
                        >
                            <BackArrowSvg />
                            <span>{t('chat.settings.roles_back_to_list')}</span>
                        </Button>
                        <span className="font-bold text-[12px] text-theme-link truncate">
                            {editingRoleId !== null
                                ? t('chat.settings.roles_edit_title')
                                : t('chat.settings.roles_create_title')}
                        </span>
                    </div>
                </div>

                {editingRoleId === null && (
                    <div className="px-[10px] py-[7px] bg-bg-page border border-border text-[10px] text-text-muted">
                        {t('chat.settings.roles_default_all_hint')}
                    </div>
                )}

                <div className="border border-border bg-bg-page p-[12px] flex flex-col gap-[12px]">
                    <div className="flex items-center justify-between gap-[10px] px-[10px] py-[8px] bg-bg-box border border-border">
                        <span className="text-[10px] font-bold uppercase text-text-muted">
                            {t('chat.settings.roles_preview_label')}
                        </span>
                        <span
                            className="text-[10px] px-[6px] py-[2px] bg-bg-page border border-border font-bold inline-flex items-center"
                            style={
                                previewColor
                                    ? { borderColor: previewColor, color: previewColor }
                                    : undefined
                            }
                        >
                            {hasRichContent(nameDoc) ? (
                                <RichText
                                    text={nameDoc}
                                    className="post-text [&_p]:inline [&_p]:m-0"
                                    limit={100000}
                                />
                            ) : (
                                t('chat.settings.roles_preview_sample_name')
                            )}
                        </span>
                    </div>

                    <div className="flex flex-col gap-[4px]">
                        <div className="flex items-center justify-between text-[10px]">
                            <span className="font-bold uppercase text-theme-link">
                                {t('chat.settings.roles_name')} <span className="text-theme-error">*</span>
                            </span>
                            <span
                                className={
                                    nameLength > nameMaxLen
                                        ? 'text-theme-error font-bold'
                                        : 'text-text-muted'
                                }
                            >
                                {nameLength}/{nameMaxLen}
                            </span>
                        </div>
                        <div
                            className={`border bg-input-bg focus-within:border-theme-link ${
                                nameLength > nameMaxLen ? 'border-theme-error' : 'border-input-border'
                            }`}
                        >
                            <SmartEditor
                                key={`role_name_${editingRoleId ?? 'new'}_${formResetKey}`}
                                preset="chat_role_name"
                                value={nameDoc}
                                onChange={setNameDoc}
                                className="min-h-[34px] px-[8px] py-[6px] text-[11px] outline-none"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-[12px] max-sm:grid-cols-1">
                        <div className="flex flex-col gap-[6px]">
                            <label
                                htmlFor="group-role-color-text"
                                className="text-[10px] font-bold uppercase text-text-muted"
                            >
                                {t('chat.settings.roles_color')}
                            </label>
                            <div className="flex items-center gap-[6px]">
                                <input
                                    type="color"
                                    value={previewColor ?? DEFAULT_PICKER_COLOR}
                                    onChange={(e) => setColorDraft(e.target.value)}
                                    aria-label={t('chat.settings.roles_color_picker')}
                                    className="w-[30px] h-[28px] border border-input-border bg-input-bg cursor-pointer p-0 shrink-0"
                                />
                                <input
                                    id="group-role-color-text"
                                    type="text"
                                    maxLength={7}
                                    value={colorDraft}
                                    onChange={(e) => setColorDraft(e.target.value)}
                                    placeholder={t('chat.settings.roles_color_placeholder')}
                                    className="flex-1 px-[7px] py-[5px] bg-input-bg border border-input-border text-text-main text-[11px] outline-none focus:border-theme-link"
                                />
                                {trimmedColor !== '' && (
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        onClick={() => setColorDraft('')}
                                        className="px-[7px] py-[3px] text-[10px]"
                                    >
                                        {t('chat.settings.roles_color_clear')}
                                    </Button>
                                )}
                            </div>
                            <div className="flex items-center gap-[4px] flex-wrap">
                                {PRESET_ROLE_COLORS.map((hex) => (
                                    <button
                                        key={hex}
                                        type="button"
                                        onClick={() => setColorDraft(hex)}
                                        aria-label={hex}
                                        title={hex}
                                        className={`w-[18px] h-[18px] border cursor-pointer p-0 ${
                                            trimmedColor.toLowerCase() === hex.toLowerCase()
                                                ? 'border-text-main scale-110'
                                                : 'border-border'
                                        }`}
                                        style={{ backgroundColor: hex }}
                                    />
                                ))}
                            </div>
                            {!isColorValid && (
                                <span className="text-[10px] text-theme-error">
                                    {t('chat.settings.roles_color_invalid')}
                                </span>
                            )}
                        </div>

                        <div className="flex flex-col gap-[6px]">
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
                                className="w-full px-[7px] py-[5px] bg-input-bg border border-input-border text-text-main text-[11px] outline-none focus:border-theme-link"
                            />
                            <span className="text-[10px] text-text-muted">
                                {t('chat.settings.roles_priority_hint', {
                                    min: MIN_ROLE_PRIORITY,
                                    max: effectiveMaxPriority,
                                })}
                            </span>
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
                </div>

                <div className="flex flex-col gap-[10px]">
                    <div className="text-[10px] text-text-muted">
                        {t('chat.settings.perm_hint_tristate')}
                    </div>

                    {CHAT_ROLE_PERMISSION_BLOCKS.map((block) => {
                        const grantableKeys = block.keys.filter(canGrantPermission);
                        const blockState = getPermissionTriState(grantableKeys, permissionsDraft);
                        const grantedInBlock = countGrantedPermissions(block.keys, permissionsDraft);

                        return (
                            <div key={block.id} className="border border-border bg-bg-box">
                                <div className="px-[10px] py-[7px] bg-section-bg text-section-text border-b border-border flex items-center justify-between gap-[8px]">
                                    <label
                                        className={`inline-flex items-center gap-[8px] font-bold text-[11px] ${
                                            grantableKeys.length > 0 && !isSaving
                                                ? 'cursor-pointer'
                                                : 'opacity-60 cursor-not-allowed'
                                        }`}
                                        title={t('chat.settings.roles_block_toggle_hint')}
                                    >
                                        <Checkbox
                                            checked={blockState === 'all'}
                                            indeterminate={blockState === 'some'}
                                            disabled={grantableKeys.length === 0 || isSaving}
                                            onChange={() => handleToggleBlock(block.keys)}
                                        />
                                        <span>{getBlockTitle(block.id)}</span>
                                    </label>
                                    <span className="text-[10px] text-text-muted">
                                        {t('chat.settings.perm_granted_count', {
                                            granted: grantedInBlock,
                                            total: block.keys.length,
                                        })}
                                    </span>
                                </div>

                                <div className="grid grid-cols-2 max-sm:grid-cols-1 gap-px bg-border">
                                    {block.keys.map((key) => {
                                        const allowedToToggle = canGrantPermission(key);
                                        return (
                                            <label
                                                key={key}
                                                className={`flex items-center justify-between gap-[8px] px-[10px] py-[7px] bg-bg-box text-[11px] ${
                                                    allowedToToggle && !isSaving
                                                        ? 'cursor-pointer hover:bg-nav-hover'
                                                        : 'opacity-50 cursor-not-allowed'
                                                }`}
                                            >
                                                <span className="leading-tight">
                                                    {t(`chat.permissions.${key}`)}
                                                </span>
                                                <Checkbox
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
                    })}
                </div>

                <div className="flex items-center justify-end gap-[8px] pt-[8px] border-t border-border">
                    <Button
                        type="button"
                        variant="secondary"
                        disabled={isSaving}
                        onClick={backToList}
                    >
                        {t('chat.actions.cancel')}
                    </Button>
                    <Button
                        type="button"
                        variant="primary"
                        disabled={!canSubmit}
                        onClick={handleSubmit}
                    >
                        {isSaving
                            ? t('common.loading')
                            : editingRoleId !== null
                              ? t('chat.actions.save')
                              : t('chat.settings.roles_create_btn')}
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-[12px]">
            <div className="flex items-center justify-between gap-[10px] p-[10px_12px] bg-bg-page border border-border">
                <div className="flex items-center gap-[8px]">
                    <span className="font-bold text-[12px] text-theme-link">
                        {t('chat.settings.roles_list_title')}
                    </span>
                    <span className="px-[6px] py-[1px] text-[10px] bg-bg-box border border-border text-text-muted font-bold">
                        {sortedRoles.length}
                    </span>
                </div>
                <Button
                    type="button"
                    variant="primary"
                    disabled={isSaving}
                    onClick={openCreateForm}
                >
                    + {t('chat.settings.roles_create_btn')}
                </Button>
            </div>

            <div className="border border-border bg-bg-box divide-y divide-border">
                {isLoading && sortedRoles.length === 0 ? (
                    <div className="p-[20px] text-center text-text-muted">
                        {t('common.loading')}
                    </div>
                ) : sortedRoles.length === 0 ? (
                    <div className="p-[24px] text-center flex flex-col items-center gap-[10px]">
                        <span className="text-[11px] text-text-muted">
                            {t('chat.settings.roles_empty')}
                        </span>
                        <Button
                            type="button"
                            variant="primary"
                            disabled={isSaving}
                            onClick={openCreateForm}
                        >
                            + {t('chat.settings.roles_create_btn')}
                        </Button>
                    </div>
                ) : (
                    sortedRoles.map((role) => {
                        const validColor = isValidHexColor(role.color) ? role.color : null;
                        const grantedCount = countGrantedPermissions(
                            CHAT_ALL_PERMISSION_KEYS,
                            role.permissions
                        );

                        return (
                            <div key={role.id} className="p-[11px_12px] flex flex-col gap-[8px] hover:bg-bg-page/60 transition-colors">
                                <div className="flex items-center justify-between gap-[10px]">
                                    <div className="flex items-center gap-[10px] min-w-0 flex-wrap">
                                        <span
                                            className="text-[10px] px-[6px] py-[2px] bg-bg-page border border-border font-bold inline-flex items-center max-w-full truncate"
                                            style={
                                                validColor
                                                    ? { borderColor: validColor, color: validColor }
                                                    : undefined
                                            }
                                        >
                                            <RichText
                                                text={parseRichText(role.name ?? role.name_plain)}
                                                className="post-text [&_p]:inline [&_p]:m-0"
                                                limit={100000}
                                            />
                                        </span>
                                        <span className="text-[10px] text-text-muted shrink-0">
                                            {t('chat.settings.roles_priority')}: {role.priority}
                                        </span>
                                        <span className="text-[10px] text-text-muted shrink-0 max-sm:hidden">
                                            {t('chat.settings.perm_granted_count', {
                                                granted: grantedCount,
                                                total: CHAT_ALL_PERMISSION_KEYS.length,
                                            })}
                                        </span>
                                    </div>

                                    {canManageRole(role) && (
                                        <div className="flex items-center gap-[6px] shrink-0">
                                            {confirmDeleteId === role.id ? (
                                                <>
                                                    <Button
                                                        type="button"
                                                        variant="secondary"
                                                        disabled={isSaving}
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
                                                        {isSaving ? t('common.loading') : t('action.delete')}
                                                    </Button>
                                                </>
                                            ) : (
                                                <>
                                                    <Button
                                                        type="button"
                                                        variant="secondary"
                                                        disabled={isSaving}
                                                        onClick={() => startEdit(role)}
                                                    >
                                                        {t('action.edit')}
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        variant="danger"
                                                        disabled={isSaving}
                                                        onClick={() => setConfirmDeleteId(role.id)}
                                                    >
                                                        {t('action.delete')}
                                                    </Button>
                                                </>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {confirmDeleteId === role.id && (
                                    <div className="px-[10px] py-[7px] bg-theme-error/10 border border-theme-error text-[10px] text-text-main">
                                        {t('chat.settings.roles_delete_confirm')}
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