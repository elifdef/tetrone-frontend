import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { GroupIcon } from '@ui/Icons';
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

    return (
        <div
            className={`bg-bg-box border border-border overflow-hidden max-w-[380px] ${className}`}
        >
            <div className="flex items-center justify-between gap-[8px] px-[10px] py-[5px] bg-section-bg text-section-text border-b border-border">
                <span className="inline-flex items-center gap-[5px] text-[10px] font-bold uppercase tracking-wider">
                    <GroupIcon size={12} />
                    <span>{t('chat.badges.shared_space')}</span>
                </span>
                <span className="px-[5px] py-[1px] text-[9px] font-bold bg-bg-box border border-border text-text-muted shrink-0">
                    {t(privacyKey)}
                </span>
            </div>

            <div className="p-[10px] flex items-start gap-[10px]">
                <div className="w-[48px] h-[48px] p-[2px] bg-bg-page border border-border shrink-0 flex items-center justify-center overflow-hidden">
                    {interactive ? (
                        <Link to={spaceLink} className="w-full h-full flex items-center justify-center text-text-muted">
                            {safeAvatar ? (
                                <img src={safeAvatar} alt="" className="w-full h-full object-cover block" />
                            ) : (
                                <GroupIcon size={20} />
                            )}
                        </Link>
                    ) : safeAvatar ? (
                        <img src={safeAvatar} alt="" className="w-full h-full object-cover block" />
                    ) : (
                        <div className="text-text-muted">
                            <GroupIcon size={20} />
                        </div>
                    )}
                </div>

                <div className="min-w-0 flex-1 flex flex-col gap-[2px]">
                    {interactive ? (
                        <Link
                            to={spaceLink}
                            className="text-[12px] font-bold text-theme-link hover:underline no-underline truncate block"
                        >
                            {space.name || space.username}
                        </Link>
                    ) : (
                        <span className="text-[12px] font-bold text-theme-link truncate block">
                            {space.name || space.username}
                        </span>
                    )}

                    {space.username && (
                        <span className="text-[10px] text-text-muted truncate">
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

            <div className="flex items-center justify-between gap-[8px] px-[10px] py-[5px] bg-bg-page border-t border-dashed border-border text-[10px]">
                <span className="text-text-muted">
                    {typeof space.members_count === 'number'
                        ? t('chat.shared_tab.members_count', { count: space.members_count })
                        : `@${space.username}`}
                </span>
                {interactive && (
                    <Link
                        to={spaceLink}
                        className="font-bold text-theme-link hover:underline no-underline shrink-0"
                    >
                        {t('spaces.visit')}
                    </Link>
                )}
            </div>
        </div>
    );
}