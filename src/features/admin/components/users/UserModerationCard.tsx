// src/features/admin/components/users/UserModerationCard.tsx
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { userRole } from '@/config';
import { useAuth } from '@/app/providers/auth-context';
import { useDateFormatter } from '@hooks/useDateFormatter';
import Avatar from '@ui/Avatar';
import Button from '@ui/Button';
import AdminRoleBadge from '../shared/AdminRoleBadge';
import type { AdminUserRecord } from '../../types/admin';

export interface UserModerationCardProps {
    user: AdminUserRecord;
    canBan: boolean;
    onWarn: (username: string) => void;
    onMute: (username: string, currentStatus: boolean) => void;
    onBan: (username: string, currentStatus: boolean) => void;
    onShadowBan?: (username: string, currentStatus: boolean) => void;
    onChangeRoleClick: (user: AdminUserRecord) => void;
}

export default function UserModerationCard({
    user,
    canBan,
    onWarn,
    onMute,
    onBan,
    onShadowBan,
    onChangeRoleClick,
}: UserModerationCardProps) {
    const { t } = useTranslation();
    const { user: currentAdmin } = useAuth();
    const formatDate = useDateFormatter();

    const currentRole = Number(currentAdmin?.role ?? 0);
    const isAdmin = currentRole >= userRole.Admin;
    const isOwner = currentRole === userRole.Owner;
    const canChangeRole = isAdmin && (isOwner || Number(user.role) < currentRole);

    const profilePath = `${isAdmin ? '/control-panel/users/' : '/'}${user.username}`;
    const nameColor = user.personalization?.username_color;
    const genderContext = user.gender === 2 ? 'female' : 'male';

    return (
        <div className="flex flex-col p-[10px] bg-bg-box border border-border text-[11px] font-tahoma mb-[15px]">
            <div className="flex items-start gap-[15px]">
                <Link to={profilePath} className="shrink-0">
                    <Avatar
                        user={user}
                        className="w-[50px] h-[50px] object-cover border border-border rounded-none block"
                    />
                </Link>

                <div className="flex-1 flex flex-col min-w-0">
                    <div className="flex justify-between items-start gap-[8px]">
                        <div className="flex items-center flex-wrap gap-[6px]">
                            <Link
                                to={profilePath}
                                className="font-bold text-[13px] text-theme-link hover:underline no-underline truncate"
                                style={nameColor ? { color: nameColor } : undefined}
                            >
                                {user.first_name} {user.last_name || ''}
                            </Link>

                            <AdminRoleBadge role={user.role} className="py-[2px]" />
                        </div>
                        <span className="text-[9px] text-text-muted shrink-0">
                            {t('admin.users.registered')}: {formatDate(user.created_at)}
                        </span>
                    </div>

                    <div className="text-text-muted mt-[4px] truncate">
                        @{user.username} • {user.email}
                    </div>

                    <div className="mt-[6px] flex gap-[4px] flex-wrap">
                        {user.is_banned && (
                            <span className="border-theme-error text-theme-error bg-[rgba(255,51,71,0.05)] font-bold border px-[4px] py-[2px] text-[10px] uppercase">
                                {t('admin.users.status_banned_full')}
                            </span>
                        )}
                        {user.is_shadow_banned && (
                            <span className="border-border text-text-muted bg-bg-page font-bold border px-[4px] py-[2px] text-[10px] uppercase">
                                SHADOW BAN
                            </span>
                        )}
                        {user.is_muted && (
                            <span className="border-[#d39e00] text-[#d39e00] bg-[rgba(211,158,0,0.05)] font-bold border px-[4px] py-[2px] text-[10px] uppercase">
                                {t('admin.common.read_only')}
                            </span>
                        )}
                    </div>
                </div>
            </div>

            <div className="flex flex-wrap gap-[15px] mt-[10px] p-[10px] bg-bg-page border border-border text-[10px]">
                <div className="flex flex-col gap-[4px] min-w-[150px]">
                    <Link
                        to={`?tab=posts&search=${user.username}`}
                        className="text-theme-link hover:underline bg-transparent no-underline"
                    >
                        {t('stats.posts', {
                            context: genderContext,
                            count: user.posts_count || 0,
                        })}
                    </Link>
                    <span className="text-text-main">
                        {t('stats.reposts', {
                            context: genderContext,
                            count: user.reposts_count || 0,
                        })}
                    </span>
                    <span className="text-text-main">
                        {t('stats.comments', {
                            context: genderContext,
                            count: user.comments_count || 0,
                        })}
                    </span>
                    <span className="text-text-main">
                        {t('stats.likes', {
                            context: genderContext,
                            count: user.likes_count || 0,
                        })}
                    </span>
                    <span className="text-text-main">
                        {t('stats.spaces', {
                            context: genderContext,
                            count: user.spaces_owned_count || 0,
                        })}
                    </span>
                    <span className="text-text-main">
                        {t('stats.packs', {
                            context: genderContext,
                            count: user.created_sticker_packs_count || 0,
                        })}
                    </span>
                </div>

                <div className="flex flex-col gap-[4px] border-l border-border pl-[15px] min-w-[280px] max-md:border-l-0 max-md:pl-0">
                    <div className="flex items-center flex-wrap leading-none gap-[4px]">
                        <Link
                            to={`?tab=reports&search=${user.username}`}
                            className="text-[#d39e00] font-bold hover:underline bg-transparent no-underline"
                        >
                            {t('stats.reports_from', {
                                context: genderContext,
                                count: user.reports_from_count || 0,
                            })}
                        </Link>
                        <span className="text-text-muted">:</span>
                        <Link
                            to={`?tab=reports&search=${user.username}&status=pending`}
                            className="text-[9px] text-[#d39e00] hover:underline bg-transparent no-underline"
                        >
                            {t('nouns.stat_pending', {
                                count: user.reports_from_pending_count || 0,
                            })}
                        </Link>
                        <span className="text-text-muted">,</span>
                        <Link
                            to={`?tab=reports&search=${user.username}&status=resolved`}
                            className="text-[9px] text-theme-success hover:underline bg-transparent no-underline"
                        >
                            {t('nouns.stat_resolved', {
                                count: user.reports_from_resolved_count || 0,
                            })}
                        </Link>
                        <span className="text-text-muted">,</span>
                        <Link
                            to={`?tab=reports&search=${user.username}&status=rejected`}
                            className="text-[9px] text-theme-error hover:underline bg-transparent no-underline"
                        >
                            {t('nouns.stat_rejected', {
                                count: user.reports_from_rejected_count || 0,
                            })}
                        </Link>
                    </div>

                    <div className="flex items-center flex-wrap leading-none gap-[4px]">
                        <Link
                            to={`?tab=reports&search=${user.username}`}
                            className="text-theme-error font-bold hover:underline bg-transparent no-underline"
                        >
                            {t('stats.reports_against', {
                                context: genderContext,
                                count: user.reports_against_count || 0,
                            })}
                        </Link>
                        <span className="text-text-muted">:</span>
                        <Link
                            to={`?tab=reports&search=${user.username}&status=pending`}
                            className="text-[9px] text-[#d39e00] hover:underline bg-transparent no-underline"
                        >
                            {t('nouns.stat_pending', {
                                count: user.reports_against_pending_count || 0,
                            })}
                        </Link>
                        <span className="text-text-muted">,</span>
                        <Link
                            to={`?tab=reports&search=${user.username}&status=resolved`}
                            className="text-[9px] text-theme-success hover:underline bg-transparent no-underline"
                        >
                            {t('nouns.stat_resolved', {
                                count: user.reports_against_resolved_count || 0,
                            })}
                        </Link>
                        <span className="text-text-muted">,</span>
                        <Link
                            to={`?tab=reports&search=${user.username}&status=rejected`}
                            className="text-[9px] text-theme-error hover:underline bg-transparent no-underline"
                        >
                            {t('nouns.stat_rejected', {
                                count: user.reports_against_rejected_count || 0,
                            })}
                        </Link>
                    </div>

                    <div className="flex items-center flex-wrap leading-none gap-[4px]">
                        <Link
                            to={`?tab=tickets&search=${user.username}`}
                            className="text-theme-link font-bold hover:underline bg-transparent no-underline"
                        >
                            {t('stats.tickets', {
                                context: genderContext,
                                count: user.tickets_count || 0,
                            })}
                        </Link>
                        <span className="text-text-muted">:</span>
                        <Link
                            to={`?tab=tickets&search=${user.username}&status=open`}
                            className="text-[9px] text-[#d39e00] hover:underline bg-transparent no-underline"
                        >
                            {t('nouns.stat_open', { count: user.tickets_open_count || 0 })}
                        </Link>
                        <span className="text-text-muted">,</span>
                        <Link
                            to={`?tab=tickets&search=${user.username}&status=closed`}
                            className="text-[9px] text-theme-error hover:underline bg-transparent no-underline"
                        >
                            {t('nouns.stat_closed', { count: user.tickets_closed_count || 0 })}
                        </Link>
                    </div>

                    <div className="flex items-center flex-wrap leading-none gap-[4px]">
                        <Link
                            to={`?tab=appeals&search=${user.username}`}
                            className="text-[#d39e00] font-bold hover:underline bg-transparent no-underline"
                        >
                            {t('stats.appeals', {
                                context: genderContext,
                                count: user.appeals_count || 0,
                            })}
                        </Link>
                        <span className="text-text-muted">:</span>
                        <Link
                            to={`?tab=appeals&search=${user.username}&status=pending`}
                            className="text-[9px] text-[#d39e00] hover:underline bg-transparent no-underline"
                        >
                            {t('nouns.stat_pending', { count: user.appeals_pending_count || 0 })}
                        </Link>
                        <span className="text-text-muted">,</span>
                        <Link
                            to={`?tab=appeals&search=${user.username}&status=resolved`}
                            className="text-[9px] text-theme-success hover:underline bg-transparent no-underline"
                        >
                            {t('nouns.stat_resolved', {
                                count: user.appeals_resolved_count || 0,
                            })}
                        </Link>
                        <span className="text-text-muted">,</span>
                        <Link
                            to={`?tab=appeals&search=${user.username}&status=closed`}
                            className="text-[9px] text-theme-error hover:underline bg-transparent no-underline"
                        >
                            {t('nouns.stat_rejected', {
                                count: user.appeals_rejected_count || 0,
                            })}
                        </Link>
                    </div>
                </div>

                <div className="flex flex-col gap-[4px] border-l border-border pl-[15px] max-md:border-l-0 max-md:pl-0">
                    <span
                        className={`font-bold ${
                            (user.warnings_count || 0) > 0 ? 'text-[#d39e00]' : 'text-text-main'
                        }`}
                    >
                        {t('stats.warnings', {
                            context: genderContext,
                            count: user.warnings_count || 0,
                        })}
                    </span>
                    <span
                        className={`font-bold ${
                            (user.mutes_count || 0) > 0 ? 'text-[#d39e00]' : 'text-text-main'
                        }`}
                    >
                        {t('stats.mutes', {
                            context: genderContext,
                            count: user.mutes_count || 0,
                        })}
                    </span>
                    <span
                        className={`font-bold ${
                            (user.bans_count || 0) > 0 ? 'text-theme-error' : 'text-text-main'
                        }`}
                    >
                        {t('stats.bans', {
                            context: genderContext,
                            count: user.bans_count || 0,
                        })}
                    </span>
                </div>
            </div>

            {Number(user.role) <= userRole.Moderator && !user.is_deleted && (
                <div className="flex flex-wrap gap-[8px] mt-[10px] pt-[10px] border-t border-border">
                    <Button
                        variant="secondary"
                        onClick={() => onWarn(user.username)}
                        className="py-[4px] px-[12px] text-[11px] !rounded-none"
                    >
                        {t('admin.common.issue_warning')}
                    </Button>
                    <Button
                        variant={user.is_muted ? 'success' : 'warning'}
                        onClick={() => onMute(user.username, Boolean(user.is_muted))}
                        className="py-[4px] px-[12px] text-[11px] !rounded-none"
                    >
                        {user.is_muted ? t('admin.common.unmute') : t('admin.common.mute')}
                    </Button>
                    {canBan && (
                        <Button
                            variant={user.is_banned ? 'success' : 'danger'}
                            onClick={() => onBan(user.username, Boolean(user.is_banned))}
                            className="py-[4px] px-[12px] text-[11px] !rounded-none"
                        >
                            {user.is_banned ? t('admin.common.unban') : t('admin.common.ban')}
                        </Button>
                    )}
                    {isAdmin && onShadowBan && (
                        <Button
                            variant="secondary"
                            onClick={() =>
                                onShadowBan(user.username, Boolean(user.is_shadow_banned))
                            }
                            className="py-[4px] px-[12px] text-[11px] !rounded-none"
                        >
                            {user.is_shadow_banned ? 'Unshadow Ban' : 'Shadow Ban'}
                        </Button>
                    )}
                    {canChangeRole && (
                        <Button
                            variant="primary"
                            onClick={() => onChangeRoleClick(user)}
                            className="py-[4px] px-[12px] text-[11px] !rounded-none ml-auto"
                        >
                            {t('admin.actions.change_role')}
                        </Button>
                    )}
                </div>
            )}
        </div>
    );
}