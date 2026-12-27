import { useState, useMemo, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import Avatar from '@ui/Avatar';
import Button from '@ui/Button';
import Checkbox from '@ui/Checkbox';
import { CloseIcon } from '@ui/Icons';
import { buildInviteCandidateGroups, getUserDisplayName } from '../utils/chatHelpers';
import type { ChatData } from '@/types/chat';
import type { UserData } from '@/types/user';

export interface MemberCandidatePickerProps {
    mode: 'multi' | 'invite';
    allChats: ChatData[];
    friendsList: UserData[];
    currentUsername: string | null;
    excludeUsernames?: Set<string>;
    selectedUsernames?: Set<string>;
    onToggleUser?: (user: UserData) => void;
    onInviteUser?: (user: UserData) => void;
    maxHeightClass?: string;
    autoFocusSearch?: boolean;
}

const SearchSvg = () => (
    <svg
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="shrink-0"
    >
        <circle cx="11" cy="11" r="8" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
);

const MessageSvg = () => (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0" aria-hidden="true">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
);

const UsersSvg = () => (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0" aria-hidden="true">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
);

export default function MemberCandidatePicker({
    mode,
    allChats,
    friendsList,
    currentUsername,
    excludeUsernames,
    selectedUsernames,
    onToggleUser,
    onInviteUser,
    maxHeightClass = 'max-h-[240px]',
    autoFocusSearch = false,
}: MemberCandidatePickerProps) {
    const { t } = useTranslation();
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [pendingInviteUsernames, setPendingInviteUsernames] = useState<Set<string>>(() => new Set());
    const pendingTimersRef = useRef<Record<string, number>>({});

    useEffect(() => {
        const timers = pendingTimersRef.current;
        return () => {
            Object.values(timers).forEach((timerId) => window.clearTimeout(timerId));
        };
    }, []);

    const { directUsers, otherFriends } = useMemo(
        () =>
            buildInviteCandidateGroups({
                allChats,
                friendsList,
                currentUsername,
                excludeUsernames,
                query: searchQuery,
            }),
        [allChats, friendsList, currentUsername, excludeUsernames, searchQuery]
    );

    const hasAnyResults = directUsers.length > 0 || otherFriends.length > 0;
    const isSearching = searchQuery.trim().length > 0;

    const hasAnyEligibleBeforeExclude = useMemo(() => {
        if (hasAnyResults || isSearching) return hasAnyResults;
        const unfiltered = buildInviteCandidateGroups({
            allChats,
            friendsList,
            currentUsername,
        });
        return unfiltered.directUsers.length > 0 || unfiltered.otherFriends.length > 0;
    }, [hasAnyResults, isSearching, allChats, friendsList, currentUsername]);

    const handleInviteClick = (user: UserData) => {
        const username = user.username;
        if (!username || pendingInviteUsernames.has(username)) return;

        setPendingInviteUsernames((prev) => {
            const next = new Set(prev);
            next.add(username);
            return next;
        });

        onInviteUser?.(user);

        if (pendingTimersRef.current[username]) {
            window.clearTimeout(pendingTimersRef.current[username]);
        }
        pendingTimersRef.current[username] = window.setTimeout(() => {
            setPendingInviteUsernames((prev) => {
                if (!prev.has(username)) return prev;
                const next = new Set(prev);
                next.delete(username);
                return next;
            });
            delete pendingTimersRef.current[username];
        }, 1500);
    };

    const renderRow = (user: UserData) => {
        const displayName = getUserDisplayName(user);

        if (mode === 'multi') {
            const isChecked = Boolean(selectedUsernames?.has(user.username));
            return (
                <label
                    key={user.username}
                    className={`flex items-center justify-between gap-[10px] px-[10px] py-[7px] cursor-pointer transition-colors border-l-[2px] ${
                        isChecked
                            ? 'bg-theme-brand/10 border-l-theme-link'
                            : 'border-l-transparent hover:bg-nav-hover'
                    }`}
                >
                    <span className="flex items-center gap-[9px] min-w-0">
                        <Avatar
                            user={user}
                            className="w-[32px] h-[32px] object-cover border border-border shrink-0"
                        />
                        <span className="flex flex-col min-w-0">
                            <span className="font-bold text-[11px] text-theme-link truncate">
                                {displayName}
                            </span>
                            <span className="text-[10px] text-text-muted truncate">
                                @{user.username}
                            </span>
                        </span>
                    </span>
                    <Checkbox
                        checked={isChecked}
                        onChange={() => onToggleUser?.(user)}
                        aria-label={displayName}
                    />
                </label>
            );
        }

        const isPending = pendingInviteUsernames.has(user.username);

        return (
            <div
                key={user.username}
                className="flex items-center justify-between gap-[10px] px-[10px] py-[7px] hover:bg-nav-hover transition-colors"
            >
                <div className="flex items-center gap-[9px] min-w-0">
                    <Avatar
                        user={user}
                        className="w-[32px] h-[32px] object-cover border border-border shrink-0"
                    />
                    <div className="flex flex-col min-w-0">
                        <span className="font-bold text-[11px] text-theme-link truncate">
                            {displayName}
                        </span>
                        <span className="text-[10px] text-text-muted truncate">
                            @{user.username}
                        </span>
                    </div>
                </div>
                <Button
                    type="button"
                    variant={isPending ? 'secondary' : 'primary'}
                    disabled={isPending}
                    onClick={() => handleInviteClick(user)}
                    className="px-[10px] py-[3px] text-[10px] shrink-0"
                >
                    {isPending ? t('chat.modals.invited_badge') : t('chat.info_modal.invite')}
                </Button>
            </div>
        );
    };

    const renderSection = (title: string, users: UserData[], isDirect: boolean) => {
        if (users.length === 0) return null;
        return (
            <div>
                <div className="sticky top-0 z-10 px-[10px] py-[5px] bg-section-bg text-section-text border-b border-border text-[10px] font-bold flex items-center justify-between gap-[8px]">
                    <span className="inline-flex items-center gap-[5px] min-w-0 truncate">
                        {isDirect ? <MessageSvg /> : <UsersSvg />}
                        <span className="truncate">{title}</span>
                    </span>
                    <span className="px-[5px] py-[0px] text-[9px] bg-bg-box/80 text-text-main border border-border tabular-nums shrink-0">
                        {users.length}
                    </span>
                </div>
                <div className="divide-y divide-border bg-bg-box">
                    {users.map(renderRow)}
                </div>
            </div>
        );
    };

    return (
        <div className="flex flex-col gap-[8px]">
            <div className="px-[9px] py-[5px] bg-bg-page border border-border text-[10px] text-text-muted leading-[1.35]">
                {t('chat.modals.invite_only_contacts_hint')}
            </div>

            <div className="relative flex items-center border border-input-border bg-input-bg focus-within:border-theme-link px-[8px] gap-[6px]">
                <span className="text-text-muted flex items-center">
                    <SearchSvg />
                </span>
                <input
                    type="text"
                    value={searchQuery}
                    autoFocus={autoFocusSearch}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t('chat.modals.search_contacts_placeholder')}
                    className="w-full py-[6px] pr-[20px] bg-transparent border-none text-[11px] text-text-main outline-none"
                />
                {searchQuery && (
                    <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        title={t('action.close')}
                        aria-label={t('action.close')}
                        className="absolute right-[7px] bg-transparent border-none p-0 text-text-muted hover:text-theme-link flex items-center justify-center cursor-pointer"
                    >
                        <CloseIcon width={11} height={11} />
                    </button>
                )}
            </div>

            <div className={`border border-border bg-bg-box overflow-y-auto ${maxHeightClass}`}>
                {!hasAnyResults ? (
                    <div className="p-[18px] text-center text-[11px] text-text-muted">
                        {isSearching
                            ? t('chat.modals.no_users_found')
                            : hasAnyEligibleBeforeExclude
                                ? t('chat.modals.all_contacts_already_in_chat')
                                : t('chat.modals.no_contacts_available')}
                    </div>
                ) : (
                    <div className="divide-y divide-border">
                        {renderSection(t('chat.modals.section_direct_chats'), directUsers, true)}
                        {renderSection(t('chat.modals.section_other_friends'), otherFriends, false)}
                    </div>
                )}
            </div>
        </div>
    );
}