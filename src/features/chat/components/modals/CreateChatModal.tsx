import { useState, useRef, useEffect, useMemo } from 'react';
import type { ChangeEvent, FormEvent, MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '@ui/Button';
import Avatar from '@ui/Avatar';
import { CloseIcon } from '@ui/Icons';
import Modal from '@components/modals/Modal';
import RichText from '@common/RichText';
import SmartEditor from '@components/editor/SmartEditor';
import { getPresetConfig, getTipTapTextLength } from '@components/editor/presets';
import { DEFAULT_AVATARS } from '@/utils/avatar';
import { hasRichContent } from '../utils/messageParser';
import { getUserDisplayName } from '../utils/chatHelpers';
import MemberCandidatePicker from './MemberCandidatePicker';
import type { ChatData } from '@/types/chat';
import type { TipTapDoc, UserData } from '@/types/user';

export interface CreateGroupChatPayload {
    isGroup: true;
    title: TipTapDoc | string | null;
    description: TipTapDoc | string | null;
    participantUsernames: string[];
    avatarFile: File | null;
    onSuccess: () => void;
    onFinally: () => void;
}

export interface CreateChatModalProps {
    isOpen: boolean;
    onClose: () => void;
    currentUser: UserData | null | undefined;
    friendsList?: UserData[];
    allChats?: ChatData[];
    onCreateNewChat: (payload: CreateGroupChatPayload) => void;
}

export default function CreateChatModal({
    isOpen,
    onClose,
    currentUser,
    friendsList = [],
    allChats = [],
    onCreateNewChat,
}: CreateChatModalProps) {
    const { t } = useTranslation();
    const avatarInputRef = useRef<HTMLInputElement | null>(null);

    const [groupTitle, setGroupTitle] = useState<TipTapDoc | null>(null);
    const [groupDesc, setGroupDesc] = useState<TipTapDoc | null>(null);
    const [avatarFile, setAvatarFile] = useState<File | null>(null);
    const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
    const [selectedUsers, setSelectedUsers] = useState<UserData[]>([]);
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

    useEffect(() => {
        return () => {
            if (avatarPreview) {
                URL.revokeObjectURL(avatarPreview);
            }
        };
    }, [avatarPreview]);

    const resetForm = () => {
        if (avatarPreview) {
            URL.revokeObjectURL(avatarPreview);
        }
        setGroupTitle(null);
        setGroupDesc(null);
        setAvatarFile(null);
        setAvatarPreview(null);
        setSelectedUsers([]);
        setIsSubmitting(false);
        if (avatarInputRef.current) {
            avatarInputRef.current.value = '';
        }
    };

    const handleClose = () => {
        if (isSubmitting) return;
        resetForm();
        onClose();
    };

    const handleAvatarChange = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (avatarPreview) {
            URL.revokeObjectURL(avatarPreview);
        }
        setAvatarFile(file);
        setAvatarPreview(URL.createObjectURL(file));
    };

    const handleRemoveAvatar = (e: MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation();
        if (avatarPreview) {
            URL.revokeObjectURL(avatarPreview);
        }
        setAvatarFile(null);
        setAvatarPreview(null);
        if (avatarInputRef.current) {
            avatarInputRef.current.value = '';
        }
    };

    const selectedUsernamesSet = useMemo(
        () => new Set(selectedUsers.map((u) => u.username)),
        [selectedUsers]
    );

    const toggleUserSelection = (userObj: UserData) => {
        if (!userObj?.username) return;
        setSelectedUsers((prev) =>
            prev.some((u) => u.username === userObj.username)
                ? prev.filter((u) => u.username !== userObj.username)
                : [...prev, userObj]
        );
    };

    const chatTitleMaxLength = getPresetConfig('chat_title').maxLength;
    const groupTitleLength = getTipTapTextLength(groupTitle);
    const isGroupTitleTooLong = groupTitleLength > chatTitleMaxLength;
    const hasTitle = hasRichContent(groupTitle);
    const canSubmit = hasTitle && !isGroupTitleTooLong && !isSubmitting;

    const handleSubmit = (e?: FormEvent<HTMLFormElement>) => {
        if (e) e.preventDefault();
        if (!canSubmit) return;

        setIsSubmitting(true);
        onCreateNewChat({
            isGroup: true,
            title: groupTitle,
            description: hasRichContent(groupDesc) ? groupDesc : null,
            participantUsernames: selectedUsers.map((u) => u.username),
            avatarFile,
            onSuccess: () => {
                resetForm();
                onClose();
            },
            onFinally: () => {
                setIsSubmitting(false);
            },
        });
    };

    if (!isOpen) return null;

    const displayedAvatar = avatarPreview ?? DEFAULT_AVATARS.conversation;

    const footerContent = (
        <div className="flex items-center justify-between gap-[10px] w-full">
            <span className="text-[11px] text-text-muted">
                {t('chat.modals.selected_participants', { count: selectedUsers.length })}
            </span>
            <div className="flex items-center gap-[8px]">
                <Button
                    type="button"
                    variant="secondary"
                    onClick={handleClose}
                    disabled={isSubmitting}
                >
                    {t('chat.actions.cancel')}
                </Button>
                <Button
                    type="submit"
                    form="createGroupChatForm"
                    variant="primary"
                    disabled={!canSubmit}
                >
                    {isSubmitting ? t('common.loading') : t('chat.actions.create_group')}
                </Button>
            </div>
        </div>
    );

    return (
        <Modal
            isOpen={true}
            onClose={handleClose}
            title={t('chat.modals.create_group_title')}
            footer={footerContent}
            sizeClass="modal-md"
            bodyClassName="!p-0 flex flex-col max-h-[82vh]"
        >
            <form
                id="createGroupChatForm"
                onSubmit={handleSubmit}
                className="flex flex-col font-tahoma text-[11px] text-text-main overflow-y-auto"
            >
                <div className="px-[16px] py-[14px] bg-bg-page border-b border-border flex items-center gap-[14px] max-sm:flex-col max-sm:items-start">
                    <div className="relative shrink-0">
                        <div
                            onClick={() => avatarInputRef.current?.click()}
                            title={t('chat.modals.group_avatar')}
                            className="group relative w-[74px] h-[74px] border border-border bg-bg-box overflow-hidden cursor-pointer transition-colors hover:border-theme-link"
                        >
                            <img
                                src={displayedAvatar}
                                alt=""
                                className="w-full h-full object-cover block"
                            />
                            <div className="absolute inset-x-0 bottom-0 py-[3px] bg-black/55 text-white text-[9px] font-bold text-center opacity-90 group-hover:opacity-100 transition-opacity">
                                {t('chat.modals.group_avatar')}
                            </div>
                        </div>
                        {avatarPreview && (
                            <button
                                type="button"
                                onClick={handleRemoveAvatar}
                                title={t('action.delete')}
                                aria-label={t('action.delete')}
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
                        <div className="text-[13px] font-bold text-theme-link truncate">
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
                        <span className="text-[10px] text-text-muted">
                            {t('chat.participants_count', { count: selectedUsers.length + 1 })}
                        </span>
                    </div>
                </div>

                <div className="p-[16px] flex flex-col gap-[14px]">
                    <div className="grid grid-cols-1 gap-[12px]">
                        <div className="flex flex-col gap-[4px]">
                            <div className="flex items-center justify-between gap-[8px]">
                                <label className="font-bold text-[11px] text-theme-link">
                                    {t('chat.info_modal.group_title')}{' '}
                                    <span className="text-theme-error">*</span>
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
                                    preset="chat_title"
                                    className="min-h-[36px] px-[8px] py-[7px] text-[12px] outline-none"
                                    value={groupTitle}
                                    onChange={setGroupTitle}
                                    onEnter={() => handleSubmit()}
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
                            <label className="font-bold text-[11px] text-theme-link">
                                {t('chat.info_modal.group_desc')}
                            </label>
                            <div className="border border-input-border bg-input-bg focus-within:border-theme-link">
                                <SmartEditor
                                    preset="bio"
                                    className="min-h-[54px] px-[8px] py-[7px] text-[11px] outline-none"
                                    value={groupDesc}
                                    onChange={setGroupDesc}
                                    placeholder={t('chat.modals.group_desc_placeholder')}
                                />
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-col gap-[8px] pt-[12px] border-t border-border">
                        <div className="flex items-center justify-between gap-[8px]">
                            <span className="font-bold text-[11px] text-theme-link">
                                {t('chat.modals.selected_participants', { count: selectedUsers.length })}
                            </span>
                            {selectedUsers.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setSelectedUsers([])}
                                    className="bg-transparent border-none p-0 text-[10px] text-text-muted hover:text-theme-error hover:underline cursor-pointer"
                                >
                                    {t('chat.modals.clear_selection')}
                                </button>
                            )}
                        </div>

                        {selectedUsers.length > 0 ? (
                            <div className="flex flex-wrap gap-[5px] p-[8px] bg-bg-page border border-border max-h-[82px] overflow-y-auto">
                                {selectedUsers.map((u) => (
                                    <div
                                        key={u.username}
                                        className="inline-flex items-center gap-[5px] pl-[3px] pr-[6px] py-[2px] bg-bg-box border border-theme-link/60 text-[11px] text-text-main"
                                    >
                                        <Avatar
                                            user={u}
                                            className="w-[18px] h-[18px] object-cover border border-border shrink-0"
                                        />
                                        <span className="max-w-[130px] truncate font-bold">
                                            {getUserDisplayName(u)}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => toggleUserSelection(u)}
                                            title={t('action.delete')}
                                            aria-label={t('action.delete')}
                                            className="bg-transparent border-none p-0 ml-[1px] text-text-muted hover:text-theme-error flex items-center justify-center cursor-pointer"
                                        >
                                            <CloseIcon width={10} height={10} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="px-[10px] py-[7px] bg-bg-page border border-border text-[10px] text-text-muted">
                                {t('chat.modals.no_participants_selected')}
                            </div>
                        )}

                        <MemberCandidatePicker
                            mode="multi"
                            allChats={allChats}
                            friendsList={friendsList}
                            currentUsername={currentUser?.username ?? null}
                            selectedUsernames={selectedUsernamesSet}
                            onToggleUser={toggleUserSelection}
                            maxHeightClass="max-h-[210px]"
                        />
                    </div>
                </div>
            </form>
        </Modal>
    );
}
