import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { isSafeUrl } from '@/features/chat/components/utils/chatMediaExtractor';
import { getPlainText, parseRichText } from '@/features/chat/components/utils/messageParser';
import type { SpaceData } from '@/types/space';

export interface SharedSpaceCardProps {
    space: SpaceData;
    interactive?: boolean;
    className?: string;
}

export default function SharedSpaceCard({
    space,
    interactive = true,
    className = '',
}: SharedSpaceCardProps) {
    const { t } = useTranslation();

    const safeAvatar = isSafeUrl(space.avatar) ? space.avatar : null;
    const spaceLink = space.username ? `/${space.username}` : '/spaces';
    const privacyType = space.privacy_type ?? 'public';
    const privacyKey =
        privacyType === 'private'
            ? 'chat.shared_tab.privacy_private'
            : privacyType === 'closed'
              ? 'chat.shared_tab.privacy_closed'
              : 'chat.shared_tab.privacy_public';

    const descriptionText = space.description
        ? getPlainText(parseRichText(space.description)).trim()
        : '';
    const hasMembersCount = typeof space.members_count === 'number';
    const showFooter = hasMembersCount || interactive;

    return (
        <div
            className={`bg-bg-box border border-input-border overflow-hidden max-w-[390px] ${className}`}
        >
            <div className="flex items-center justify-between gap-[8px] px-[10px] py-[5px] bg-theme-brand text-white border-b border-border">
                <span className="text-[10px] font-bold uppercase tracking-[0.4px] truncate">
                    {t('chat.badges.shared_space')}
                </span>
                <span className="px-[5px] py-[1px] text-[9px] font-bold bg-black/15 border border-white/35 text-white shrink-0 leading-tight">
                    {t(privacyKey)}
                </span>
            </div>

            <div className="p-[10px] flex items-start gap-[10px]">
                {safeAvatar && (
                    <div className="w-[52px] h-[52px] p-[2px] bg-bg-page border border-input-border shrink-0 overflow-hidden">
                        {interactive ? (
                            <Link to={spaceLink} className="block w-full h-full">
                                <img
                                    src={safeAvatar}
                                    alt=""
                                    className="w-full h-full object-cover block"
                                />
                            </Link>
                        ) : (
                            <img
                                src={safeAvatar}
                                alt=""
                                className="w-full h-full object-cover block"
                            />
                        )}
                    </div>
                )}

                <div className="min-w-0 flex-1 flex flex-col gap-[2px]">
                    {interactive ? (
                        <Link
                            to={spaceLink}
                            className="text-[12px] font-bold text-theme-link hover:underline no-underline truncate block leading-[1.25]"
                        >
                            {space.name || space.username}
                        </Link>
                    ) : (
                        <span className="text-[12px] font-bold text-theme-link truncate block leading-[1.25]">
                            {space.name || space.username}
                        </span>
                    )}

                    {space.username && (
                        <span className="text-[10px] text-text-muted font-mono truncate">
                            @{space.username}
                        </span>
                    )}

                    {descriptionText && (
                        <p className="m-0 mt-[3px] text-[10px] text-text-main leading-[1.35] line-clamp-2 break-words">
                            {descriptionText}
                        </p>
                    )}
                </div>
            </div>

            {showFooter && (
                <div className="flex items-center justify-between gap-[8px] px-[10px] py-[5px] bg-section-bg border-t border-border text-[10px]">
                    {hasMembersCount && (
                        <span className="text-text-muted font-bold">
                            {t('chat.shared_tab.members_count', { count: space.members_count })}
                        </span>
                    )}
                    {interactive && (
                        <Link
                            to={spaceLink}
                            className="font-bold text-theme-link hover:underline no-underline shrink-0 ml-auto"
                        >
                            {t('spaces.visit')}
                        </Link>
                    )}
                </div>
            )}
        </div>
    );
}