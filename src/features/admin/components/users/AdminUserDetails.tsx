// src/features/admin/components/users/AdminUserDetails.tsx
import { useState, useEffect, useCallback } from 'react';
import { Link, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { userRole } from '@/config';
import { useAuth } from '@/app/providers/auth-context';
import { useModal } from '@/app/providers/modal-context';
import { useDateFormatter } from '@hooks/useDateFormatter';
import { usePageTitle } from '@hooks/usePageTitle';
import { notifyError, notifySuccess } from '@common/Notify';
import Avatar from '@ui/Avatar';
import Button from '@ui/Button';
import Tabs from '@ui/Tabs';
import { AdminCardsSkeleton } from '@ui/Skeleton';
import AdminService from '../../services/admin.service';
import AdminRoleBadge from '../shared/AdminRoleBadge';
import ChangeRoleModal from '../modals/ChangeRoleModal';
import type {
    AdminReportItem,
    AdminUserBrief,
    AdminUserRecord,
    AdminUserSession,
    AdminUserWarning,
} from '../../types/admin';

type UserDetailsTab = 'security' | 'warnings' | 'reports';

export default function AdminUserDetails() {
    const { username = '' } = useParams<{ username: string }>();
    const { t } = useTranslation();
    const { user: currentAdmin } = useAuth();
    const { openPrompt } = useModal();
    const formatDate = useDateFormatter();

    const [profile, setProfile] = useState<AdminUserRecord | null>(null);
    const [warnings, setWarnings] = useState<AdminUserWarning[]>([]);
    const [sessions, setSessions] = useState<AdminUserSession[]>([]);
    const [reports, setReports] = useState<AdminReportItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<UserDetailsTab>('security');
    const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);

    usePageTitle(username ? `@${username} — ${t('common.admin_panel')}` : t('common.admin_panel'));

    const loadUserDetails = useCallback(() => {
        if (!username) return;
        setLoading(true);

        AdminService.getUser(username)
            .onSuccess((res) => setProfile(res.user))
            .onError((err) => notifyError(t(`code.${err.code || 'ERR_UNKNOWN'}`)))
            .onFinally(() => setLoading(false));

        AdminService.getUserWarnings(username).onSuccess((res) =>
            setWarnings(res.warnings || [])
        );
        AdminService.getUserSessions(username).onSuccess((res) =>
            setSessions(res.sessions || [])
        );
        AdminService.getUserReports(username).onSuccess((res) =>
            setReports(res.reports || [])
        );
    }, [t, username]);

    useEffect(() => {
        loadUserDetails();
    }, [loadUserDetails]);

    const currentRole = Number(currentAdmin?.role ?? 0);
    const isOwner = currentRole === userRole.Owner;
    const canChangeRole =
        Boolean(profile) && (isOwner || Number(profile?.role ?? 0) < currentRole);

    const runModerationAction = async (
        title: string,
        executor: (reason: string) => ReturnType<typeof AdminService.toggleBan>
    ) => {
        const reason = await openPrompt(
            t('admin.actions.reason_prompt'),
            title,
            t('admin.common.prompt_placeholder'),
            false,
            title,
            t('action.cancel')
        );
        if (reason === null || !reason.trim()) return;

        executor(reason.trim())
            .onSuccess(() => {
                notifySuccess(t('common.success'));
                loadUserDetails();
            })
            .onError((err) => notifyError(t(`code.${err.code || 'ERR_UNKNOWN'}`)));
    };

    const tabs = [
        { id: 'security' as const, label: `${t('settings.security', 'Безпека')} (${sessions.length})` },
        { id: 'warnings' as const, label: `${t('admin.common.issue_warning')} (${warnings.length})` },
        { id: 'reports' as const, label: `${t('admin.reports.title')} (${reports.length})` },
    ];

    return (
        <div className="w-full max-w-[800px] mx-auto box-border p-[20px] bg-bg-page border border-border text-[11px] text-text-main font-tahoma max-md:p-[10px]">
            <div className="bg-theme-header-bg text-theme-link text-[11px] font-bold p-[8px_10px] -mt-[20px] -mx-[20px] mb-[15px] border-b border-border flex justify-between items-center max-md:-mt-[10px] max-md:-mx-[10px]">
                <span>
                    {t('admin.common.user')}: @{username}
                </span>
                <Link
                    to="/control-panel?tab=users"
                    className="text-theme-link hover:underline no-underline font-normal"
                >
                    ← {t('action.go_back')}
                </Link>
            </div>

            {loading && !profile ? (
                <AdminCardsSkeleton count={3} />
            ) : !profile ? (
                <div className="p-[20px] text-center text-text-muted italic bg-bg-box border border-border">
                    {t('empty.search_results')}
                </div>
            ) : (
                <div className="flex flex-col gap-[15px]">
                    <div className="bg-bg-box border border-border p-[15px] flex items-start gap-[15px]">
                        <Avatar
                            user={profile}
                            className="w-[70px] h-[70px] object-cover border border-border rounded-none shrink-0"
                        />
                        <div className="flex-1 min-w-0 flex flex-col gap-[4px]">
                            <div className="flex items-center justify-between gap-[8px] flex-wrap">
                                <div className="flex items-center gap-[6px]">
                                    <Link
                                        to={`/${profile.username}`}
                                        className="font-bold text-[14px] text-theme-link hover:underline no-underline"
                                    >
                                        {profile.first_name} {profile.last_name || ''}
                                    </Link>
                                    <AdminRoleBadge role={profile.role} />
                                </div>
                                <span className="text-[10px] text-text-muted">
                                    ID: {profile.id} • {t('admin.users.registered')}:{' '}
                                    {formatDate(profile.created_at)}
                                </span>
                            </div>

                            <div className="text-text-muted">
                                @{profile.username} • {profile.email}
                            </div>

                            <div className="flex flex-wrap gap-[6px] mt-[6px]">
                                {profile.is_banned && (
                                    <span className="border-theme-error text-theme-error bg-[rgba(255,51,71,0.05)] font-bold border px-[5px] py-[2px] text-[10px] uppercase">
                                        {t('admin.users.status_banned_full')}
                                    </span>
                                )}
                                {profile.is_shadow_banned && (
                                    <span className="border-border text-text-muted bg-bg-page font-bold border px-[5px] py-[2px] text-[10px] uppercase">
                                        SHADOW BAN
                                    </span>
                                )}
                                {profile.is_muted && (
                                    <span className="border-[#d39e00] text-[#d39e00] bg-[rgba(211,158,0,0.05)] font-bold border px-[5px] py-[2px] text-[10px] uppercase">
                                        {t('admin.common.read_only')}
                                    </span>
                                )}
                                {profile.is_verified && (
                                    <span className="border-theme-success text-theme-success bg-[rgba(75,179,75,0.05)] font-bold border px-[5px] py-[2px] text-[10px] uppercase">
                                        VERIFIED
                                    </span>
                                )}
                            </div>

                            {profile.ban_reason && (
                                <div className="mt-[6px] p-[6px_8px] bg-bg-page border-l-[2px] border-theme-error text-text-muted italic">
                                    {profile.ban_reason}
                                </div>
                            )}

                            <div className="flex flex-wrap gap-[8px] mt-[10px] pt-[10px] border-t border-border">
                                <Button
                                    variant="secondary"
                                    onClick={() =>
                                        runModerationAction(t('admin.common.issue_warning'), (r) =>
                                            AdminService.issueWarning(profile.username, r)
                                        )
                                    }
                                >
                                    {t('admin.common.issue_warning')}
                                </Button>
                                <Button
                                    variant={profile.is_muted ? 'success' : 'warning'}
                                    onClick={() =>
                                        runModerationAction(
                                            profile.is_muted
                                                ? t('admin.common.unmute')
                                                : t('admin.common.mute'),
                                            (r) => AdminService.toggleMute(profile.username, r)
                                        )
                                    }
                                >
                                    {profile.is_muted
                                        ? t('admin.common.unmute')
                                        : t('admin.common.mute')}
                                </Button>
                                <Button
                                    variant={profile.is_banned ? 'success' : 'danger'}
                                    onClick={() =>
                                        runModerationAction(
                                            profile.is_banned
                                                ? t('admin.common.unban')
                                                : t('admin.common.ban'),
                                            (r) => AdminService.toggleBan(profile.username, r)
                                        )
                                    }
                                >
                                    {profile.is_banned
                                        ? t('admin.common.unban')
                                        : t('admin.common.ban')}
                                </Button>
                                <Button
                                    variant="secondary"
                                    onClick={() =>
                                        runModerationAction('Shadow Ban', (r) =>
                                            AdminService.toggleShadowBan(profile.username, r)
                                        )
                                    }
                                >
                                    {profile.is_shadow_banned ? 'Unshadow Ban' : 'Shadow Ban'}
                                </Button>
                                <Button
                                    variant="secondary"
                                    onClick={() =>
                                        runModerationAction('Verification', (r) =>
                                            AdminService.toggleVerification(profile.username, r)
                                        )
                                    }
                                >
                                    {profile.is_verified ? 'Unverify' : 'Verify'}
                                </Button>
                                {canChangeRole && (
                                    <Button
                                        variant="primary"
                                        className="ml-auto"
                                        onClick={() => setIsRoleModalOpen(true)}
                                    >
                                        {t('admin.actions.change_role')}
                                    </Button>
                                )}
                            </div>
                        </div>
                    </div>

                    <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

                    {activeTab === 'security' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-[15px]">
                            <div className="bg-bg-box border border-border">
                                <div className="bg-header-bg p-[6px_10px] font-bold border-b border-border">
                                    Історія входів ({profile.login_histories?.length ?? 0})
                                </div>
                                <div className="p-[10px] flex flex-col gap-[8px]">
                                    {(profile.login_histories || []).length === 0 ? (
                                        <span className="text-text-muted italic">Немає записів</span>
                                    ) : (
                                        profile.login_histories?.map((item) => (
                                            <div
                                                key={item.id}
                                                className="border-b border-dashed border-border pb-[6px] last:border-0 last:pb-0"
                                            >
                                                <div className="flex justify-between font-bold">
                                                    <span className="font-mono">
                                                        {item.ip_address || '—'}
                                                    </span>
                                                    <span className="text-text-muted font-normal">
                                                        {formatDate(item.created_at)}
                                                    </span>
                                                </div>
                                                <div className="text-[10px] text-text-muted truncate mt-[2px]">
                                                    {item.user_agent}
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>

                            <div className="bg-bg-box border border-border">
                                <div className="bg-header-bg p-[6px_10px] font-bold border-b border-border">
                                    Активні токени ({sessions.length})
                                </div>
                                <div className="p-[10px] flex flex-col gap-[8px]">
                                    {sessions.length === 0 ? (
                                        <span className="text-text-muted italic">Немає сесій</span>
                                    ) : (
                                        sessions.map((s) => (
                                            <div
                                                key={s.id}
                                                className="border-b border-dashed border-border pb-[6px] last:border-0 last:pb-0 flex justify-between"
                                            >
                                                <span className="font-bold">
                                                    {s.name || `Token #${s.id}`}
                                                </span>
                                                <span className="text-text-muted">
                                                    {formatDate(s.last_used_at || s.created_at)}
                                                </span>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'warnings' && (
                        <div className="bg-bg-box border border-border p-[10px] flex flex-col gap-[8px]">
                            {warnings.length === 0 ? (
                                <div className="text-center text-text-muted italic p-[10px]">
                                    Попереджень немає
                                </div>
                            ) : (
                                warnings.map((w) => (
                                    <div
                                        key={w.id}
                                        className="p-[8px] bg-bg-page border border-border flex justify-between gap-[10px]"
                                    >
                                        <div>
                                            <div className="font-bold text-text-main">{w.reason}</div>
                                            <div className="text-[10px] text-text-muted mt-[2px]">
                                                Видав: @{w.admin?.username || 'System'}
                                            </div>
                                        </div>
                                        <span className="text-[10px] text-text-muted shrink-0">
                                            {formatDate(w.created_at)}
                                        </span>
                                    </div>
                                ))
                            )}
                        </div>
                    )}

                    {activeTab === 'reports' && (
                        <div className="bg-bg-box border border-border p-[10px] flex flex-col gap-[8px]">
                            {reports.length === 0 ? (
                                <div className="text-center text-text-muted italic p-[10px]">
                                    {t('admin.reports.empty')}
                                </div>
                            ) : (
                                reports.map((r) => (
                                    <div
                                        key={r.id}
                                        className="p-[8px] bg-bg-page border border-border flex justify-between gap-[10px]"
                                    >
                                        <div>
                                            <strong className="text-theme-error">
                                                {t(`reports.reasons.${r.reason}`)}
                                            </strong>{' '}
                                            <span className="text-text-muted">
                                                від @{r.reporter?.username}
                                            </span>
                                            {r.details && (
                                                <div className="italic text-text-muted mt-[4px]">
                                                    "{r.details}"
                                                </div>
                                            )}
                                        </div>
                                        <span className="text-[10px] text-text-muted shrink-0">
                                            {formatDate(r.created_at)}
                                        </span>
                                    </div>
                                ))
                            )}
                        </div>
                    )}
                </div>
            )}

            <ChangeRoleModal
                isOpen={isRoleModalOpen}
                onClose={() => setIsRoleModalOpen(false)}
                targetUser={profile}
                currentUser={currentAdmin as AdminUserBrief | null}
                onSuccess={loadUserDetails}
            />
        </div>
    );
}