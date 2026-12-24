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
            className={`p-[2px] bg-bg-page border ${
                isHidden ? 'border-dashed border-input-border' : 'border-input-border'
            } max-w-[360px] ${className}`}
        >
            <div className="bg-bg-box border border-border overflow-hidden">
                <div className="flex items-center justify-between gap-[8px] px-[9px] py-[4px] bg-rt-table-th-bg border-b border-rt-table-border">
                    <span className="text-[9px] font-bold text-rt-table-th-text uppercase tracking-[0.4px] truncate">
                        {t('chat.badges.shared_profile')}
                    </span>
                    {!isHidden && user.username && (
                        <span className="text-[10px] font-mono text-text-muted truncate">
                            @{user.username}
                        </span>
                    )}
                </div>

                <div className="p-[9px] flex items-center gap-[10px]">
                    <div className="w-[48px] h-[48px] p-[2px] bg-bg-page border border-input-border shrink-0">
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

                    <div className="min-w-0 flex-1 flex flex-col items-start gap-[4px]">
                        {canLink ? (
                            <Link
                                to={profileLink}
                                className="text-[12px] font-bold text-theme-link hover:underline no-underline truncate max-w-full leading-[1.25]"
                                style={getUsernameColorStyle(
                                    user.personalization?.username_color
                                )}
                            >
                                {fullName}
                            </Link>
                        ) : (
                            <span
                                className={`text-[12px] font-bold truncate max-w-full leading-[1.25] ${
                                    isHidden ? 'text-text-muted italic' : 'text-text-main'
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

                        {canLink && (
                            <Link
                                to={profileLink}
                                className="inline-block px-[8px] py-[2px] bg-bg-page border border-input-border text-[10px] font-bold text-theme-link hover:bg-nav-hover no-underline leading-tight transition-colors"
                            >
                                {t('chat.badges.open_profile')}
                            </Link>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}