import { useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { useGender } from './useGender';
import { AuthContext } from '../context/AuthContext';
import { useDateFormatter } from './useDateFormatter';
import type {
    NotificationActor,
    NotificationDisplayConfig,
    NotificationPayload,
    NotificationTarget,
} from '@/types/notification';

export const useNotificationConfig = () => {
    const { t } = useTranslation();
    const { getGenderMap } = useGender(null);
    const { user: currentUser } = useContext(AuthContext);
    const formatDate = useDateFormatter();

    const getConfig = (
        type: string,
        actor: NotificationActor | null | undefined,
        target: NotificationTarget | null | undefined,
        payload: NotificationPayload = {}
    ): NotificationDisplayConfig => {
        if (!target) {
            return {
                actionText: '',
                linkText: null,
                linkUrl: null,
                snippetText: null,
                mediaPreview: null,
                mediaPosition: 'right',
            };
        }

        const safeActor: NotificationActor = actor || {};
        const genderId = safeActor.gender || 1;
        const phrase = getGenderMap(t)[genderId] || {};

        let snippetText = target.preview_text || null;
        if (!target.preview_text && target.attachment_type === 'document' && target.attachment_name) {
            snippetText = `${target.attachment_name}`;
        } else if (!target.preview_text && target.has_media && !target.attachment_type) {
            snippetText = t('common.attachment');
        }

        const getTargetName = (): string => {
            if (payload.space_name) {
                return `${t('notifications.space_post_accusative')} «${payload.space_name}»`;
            }
            const map: Record<string, string> = {
                video: t('notifications.your_video'),
                image: t('notifications.your_photo'),
                audio: t('notifications.your_audio'),
                document: t('notifications.your_document'),
                poll: t('notifications.your_poll'),
            };
            return (target.attachment_type && map[target.attachment_type]) || t('notifications.your_post');
        };

        const getWallPostLinkText = (): string => {
            const map: Record<string, string | undefined> = {
                poll: phrase.left_poll,
                video: phrase.left_video,
                image: phrase.left_image,
                audio: phrase.left_audio,
            };
            return (
                (target.attachment_type && map[target.attachment_type]) ||
                (target.attachment_type ? phrase.left_file : phrase.left_post) ||
                ''
            );
        };

        const getMentionCommentText = (): string => {
            if (!target.post_author_username) {
                return t('notifications.in_comment_under');
            }
            if (currentUser?.username && target.post_author_username === currentUser.username) {
                return t('notifications.in_comment_under_yours');
            }
            if (safeActor.username && target.post_author_username === safeActor.username) {
                return t('notifications.in_comment_under_theirs');
            }
            return t('notifications.in_comment_under');
        };

        const defaultConfig: NotificationDisplayConfig = {
            actionText: '',
            linkText: null,
            linkUrl: null,
            snippetText,
            mediaPreview: target.media_preview || null,
            mediaPosition: 'right',
            isReaction: false,
        };

        const configs: Record<string, () => Partial<NotificationDisplayConfig>> = {
            like_post: () => ({
                actionText: phrase.liked || '',
                linkText: getTargetName(),
                linkUrl: `/post/${target.target_id}`,
            }),
            reaction_post: () => ({
                actionText: phrase.reacted || '',
                linkText: getTargetName(),
                linkUrl: `/post/${target.target_id}`,
                isReaction: true,
            }),
            mention_post: () => ({
                actionText: phrase.mentioned || '',
                linkText: t('notifications.in_post'),
                linkUrl: `/post/${target.target_id}`,
            }),
            mention_comment: () => ({
                actionText: `${phrase.mentioned || ''} ${getMentionCommentText()}`,
                linkText: t('notifications.post_accusative'),
                linkUrl: `/post/${target.target_id}?comment=${target.sub_target_id}`,
            }),
            new_friend_request: () => ({
                actionText: t('notifications.friend_request'),
                linkUrl: `/${target.target_id}`,
                snippetText: null,
                mediaPreview: null,
            }),
            friend_request_accepted: () => ({
                actionText: phrase.accepted_friend || '',
                linkUrl: `/${safeActor.username || target.target_id}`,
                snippetText: null,
                mediaPreview: null,
            }),
            new_subscription_post: () => ({
                actionText: phrase.published || '',
                linkText: t('notifications.new_post'),
                linkUrl: `/post/${target.target_id}`,
                mediaPosition: 'left',
            }),
            poll_vote: () => ({
                actionText: phrase.voted || '',
                linkText: t('notifications.in_your_poll'),
                linkUrl: `/post/${target.target_id}`,
                mediaPreview: null,
            }),
            wall_post: () => ({
                actionText: '',
                linkText: getWallPostLinkText(),
                linkUrl: `/post/${target.target_id}`,
                mediaPosition: 'left',
            }),
            repost_post: () => ({
                actionText: '',
                linkText: phrase.repost || '',
                linkUrl: `/post/${target.target_id}`,
            }),
            new_message: () => ({
                actionText: phrase.wrote || '',
                linkUrl: `/chat?dm=${target.target_id}`,
                mediaPosition: 'left',
            }),
            like_comment: () => ({
                actionText: phrase.liked || '',
                linkText: t('notifications.your_comment'),
                linkUrl: `/post/${target.target_id}?comment=${target.sub_target_id}`,
                mediaPreview: null,
            }),
            reaction_comment: () => ({
                actionText: phrase.reacted || '',
                linkText: t('notifications.your_comment'),
                linkUrl: `/post/${target.target_id}?comment=${target.sub_target_id}`,
                mediaPreview: null,
                isReaction: true,
            }),
            report_reviewed: () => ({
                actionText: t('notifications.report_reviewed_click'),
                linkText: '',
                snippetText: null,
                mediaPreview: null,
            }),
            report_reverted: () => ({
                actionText: t('notifications.report_reverted_click'),
                linkText: '',
                snippetText: null,
                mediaPreview: null,
            }),
            content_deleted: () => ({
                actionText: t('notifications.content_deleted_click'),
                linkText: '',
                snippetText: null,
                mediaPreview: null,
            }),
            content_restored: () => ({
                actionText: t('notifications.content_restored_click'),
                linkText: '',
                snippetText: null,
                mediaPreview: null,
            }),
            ticket_reply: () => ({
                actionText: '',
                linkText: t('notifications.ticket_reply_click', {
                    date: target.ticket_date ? formatDate(target.ticket_date) : '',
                }),
                linkUrl: `/support?view=ticket_detail&ticket_id=${target.ticket_id}&message_id=${target.message_id}`,
                snippetText: null,
                mediaPreview: null,
            }),
            new_space_post: () => ({
                actionText: phrase.published_in_space || '',
                linkText: payload.space_name || '',
                linkUrl: `/post/${target.sub_target_id || payload.post_id}`,
                mediaPosition: 'left',
            }),
            space_request_approved: () => ({
                actionText: t('notifications.space_request_approved'),
                linkText: payload.space_name || '',
                linkUrl: payload.space_username ? `/${payload.space_username}` : null,
                snippetText: null,
                mediaPreview: null,
            }),
            space_request_rejected: () => ({
                actionText: t('notifications.space_request_rejected'),
                linkText: payload.space_name || '',
                linkUrl: payload.space_username ? `/${payload.space_username}` : null,
                snippetText: null,
                mediaPreview: null,
            }),
            space_member_kicked: () => ({
                actionText: phrase.kicked_from_space || '',
                linkText: payload.space_name || '',
                linkUrl: payload.space_username ? `/${payload.space_username}` : null,
                snippetText: null,
                mediaPreview: null,
            }),
            space_role_changed: () => ({
                actionText: `${phrase.changed_space_role || ''} ${payload.new_role ? t(`spaces.role_${payload.new_role}`) : ''} ${t('notifications.in_space')}`,
                linkText: payload.space_name || '',
                linkUrl: payload.space_username ? `/${payload.space_username}` : null,
                snippetText: null,
                mediaPreview: null,
            }),
            space_role_removed: () => ({
                actionText: phrase.removed_space_role || '',
                linkText: payload.space_name || '',
                linkUrl: payload.space_username ? `/${payload.space_username}` : null,
                snippetText: null,
                mediaPreview: null,
            }),
            new_comment: () => ({
                actionText: phrase.commented || '',
                linkText: getTargetName(),
                linkUrl: `/post/${target.target_id}?comment=${target.sub_target_id}`,
            }),
            comment_reply: () => ({
                actionText: phrase.replied || '',
                linkText: t('notifications.to_your_comment'),
                linkUrl: `/post/${target.target_id}?comment=${target.sub_target_id}`,
            }),
        };

        const generateConfig = configs[type];
        return generateConfig ? { ...defaultConfig, ...generateConfig() } : defaultConfig;
    };

    return { getConfig };
};