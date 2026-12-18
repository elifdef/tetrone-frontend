import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import Avatar from '@ui/Avatar';
import { GroupIcon } from '@ui/Icons';
import { getUsernameBorderColor, getUsernameColorStyle } from '../utils/usernameColor';
import { getPlainText } from '../utils/messageParser';
import type { TipTapDoc, UserData } from '@/types/user';

export interface ForwardChainNode {
    author?: Partial<UserData> | null;
    author_type?: 'user' | 'group' | string;
    group_title?: TipTapDoc | string | null;
    group_avatar?: string | null;
    sender_name?: string;
    date?: string;
    forwarded_from?: ForwardChainNode | null;
}

export interface NestedForwardChainProps {
    chain?: ForwardChainNode | null;
    depth?: number;
    children?: ReactNode;
}

const ForwardSvg = () => (
    <svg
        width="11"
        height="11"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="shrink-0"
    >
        <polyline points="15 17 20 12 15 7" />
        <path d="M4 18v-2a4 4 0 0 1 4-4h12" />
    </svg>
);

export default function NestedForwardChain({ chain, depth = 1, children }: NestedForwardChainProps) {
    const { t } = useTranslation();

    if (!chain || depth > 4) {
        return <>{children}</>;
    }

    const isGroupAuthor = chain.author_type === 'group';
    const groupTitleText = chain.group_title ? getPlainText(chain.group_title) : '';
    const author = chain.author || {};
    const authorName = isGroupAuthor
        ? (groupTitleText || chain.sender_name || t('chat.badges.group_author'))
        : (chain.sender_name ||
            [author.first_name, author.last_name].filter(Boolean).join(' ') ||
            author.username ||
            '');
    const authorLink = !isGroupAuthor && author.username ? `/${author.username}` : null;
    const rawColor = !isGroupAuthor ? author?.personalization?.username_color : undefined;
    const borderColor = getUsernameBorderColor(rawColor);
    const nameStyle = getUsernameColorStyle(rawColor) ?? { color: 'var(--theme-link)' };

    return (
        <div
            className="pl-[10px] border-l-[2px] my-[2px]"
            style={{ borderColor }}
        >
            <div className="flex items-center flex-wrap gap-[5px] mb-[3px] text-[10px] text-text-muted">
                <ForwardSvg />
                {isGroupAuthor ? (
                    chain.group_avatar ? (
                        <img
                            src={chain.group_avatar}
                            alt=""
                            className="w-[16px] h-[16px] object-cover border border-border block"
                        />
                    ) : (
                        <div className="w-[16px] h-[16px] bg-bg-page border border-border flex items-center justify-center text-text-muted">
                            <GroupIcon size={10} />
                        </div>
                    )
                ) : authorLink ? (
                    <Link to={authorLink}>
                        <Avatar
                            user={author}
                            className="w-[16px] h-[16px] object-cover border border-border block"
                        />
                    </Link>
                ) : (
                    <Avatar
                        user={author}
                        className="w-[16px] h-[16px] object-cover border border-border block"
                    />
                )}
                {authorLink ? (
                    <Link
                        to={authorLink}
                        className="font-bold hover:underline"
                        style={nameStyle}
                    >
                        {authorName}
                    </Link>
                ) : (
                    <span className="font-bold" style={nameStyle}>
                        {authorName}
                    </span>
                )}
                {!isGroupAuthor && groupTitleText && (
                    <span className="inline-flex items-center gap-[3px] text-[10px] text-text-muted">
                        {chain.group_avatar && (
                            <img
                                src={chain.group_avatar}
                                alt=""
                                className="w-[12px] h-[12px] object-cover border border-border"
                            />
                        )}
                        <span>{t('chat.forward_source.from_group', { title: groupTitleText })}</span>
                    </span>
                )}
                {chain.date && (
                    <span className="text-[10px] text-text-muted">{chain.date}</span>
                )}
            </div>
            {chain.forwarded_from ? (
                <NestedForwardChain chain={chain.forwarded_from} depth={depth + 1}>
                    {children}
                </NestedForwardChain>
            ) : (
                children
            )}
        </div>
    );
}