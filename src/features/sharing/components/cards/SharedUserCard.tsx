import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import Avatar from '@ui/Avatar';
import { getUsernameColorStyle } from '@/features/chat/components/utils/usernameColor';
import type { UserData } from '@/types/user';

export interface SharedUserCardProps {
    user: UserData;
    interactive?: boolean;
    className?: string;
}

const UserCardIcon = () => (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
        <circle cx="12" cy="8" r="4" />
        <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
    </svg>
);

const ArrowOpenIcon = () => (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <line x1="7" y1="17" x2="17" y2="7" />
        <polyline points="8 7 17 7 17 16" />
    </svg>
);

export default function SharedUserCard({
    user,
    interactive = true,
    className = '',
}: SharedUserCardProps) {
    const { t } = useTranslation();

    const isHidden = Boolean(user.is_deleted || user.is_banned);
    const fullName = isHidden
        ? t('chat.deleted_user')
        : `${user.first_name ?? ''} ${user.last_name ?? ''}`.trim() || user.username;
    const canLink = Boolean(interactive && !isHidden && user.username);
    const profileLink = `/${user.username}`;

    return (
        <div
            className={`bg-bg-box border border-border overflow-hidden max-w-[360px] ${className}`}
        >
            <div className="flex items-center justify-between gap-[8px] px-[10px] py-[4px] bg-theme-header-bg border-b border-border">
                <span className="inline-flex items-center gap-[5px] text-[10px] font-bold text-theme-link uppercase tracking-wider">
                    <UserCardIcon />
                    <span>{t('chat.badges.shared_profile')}</span>
                </span>
                {!isHidden && user.username && (
                    <span className="text-[9px] text-text-muted truncate">
                        @{user.username}
                    </span>
                )}
            </div>

            <div className="p-[10px] flex items-center gap-[10px]">
                <div className="w-[46px] h-[46px] p-[2px] bg-bg-page border border-border shrink-0">
                    {canLink ? (
                        <Link to={profileLink} className="block w-full h-full">
                            <Avatar
                                user={user}
                                className="w-full h-full object-cover block"
                            />
                        </Link>
                    ) : (
                        <Avatar
                            user={user}
                            className="w-full h-full object-cover block"
                        />
                    )}
                </div>

                <div className="min-w-0 flex-1 flex flex-col gap-[2px]">
                    {canLink ? (
                        <Link
                            to={profileLink}
                            className="text-[12px] font-bold text-theme-link hover:underline no-underline truncate"
                            style={getUsernameColorStyle(
                                user.personalization?.username_color
                            )}
                        >
                            {fullName}
                        </Link>
                    ) : (
                        <span
                            className={`text-[12px] font-bold truncate ${
                                isHidden ? 'text-text-muted' : 'text-text-main'
                            }`}
                            style={
                                !isHidden
                                    ? getUsernameColorStyle(
                                          user.personalization?.username_color
                                      )
                                    : undefined
                            }
                        >
                            {fullName}
                        </span>
                    )}

                    {!isHidden && user.username && (
                        <span className="text-[10px] text-text-muted truncate">
                            @{user.username}
                        </span>
                    )}
                </div>

                {canLink && (
                    <Link
                        to={profileLink}
                        aria-label={t('chat.badges.open_profile')}
                        title={t('chat.badges.open_profile')}
                        className="w-[26px] h-[26px] shrink-0 bg-bg-page border border-border text-theme-link hover:bg-theme-brand hover:text-white flex items-center justify-center transition-colors no-underline"
                    >
                        <ArrowOpenIcon />
                    </Link>
                )}
            </div>
        </div>
    );
}