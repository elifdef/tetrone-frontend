import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router';
import { userRole } from '@/config';
import { useAuth } from '@/app/providers/auth-context';
import { usePageTitle } from '@hooks/usePageTitle';
import Tabs, { type TabItem } from '@ui/Tabs';
import {
    AdminDashboard,
    AdminReports,
    AdminAppeals,
    AdminTickets,
    PostsManager,
    UsersManager,
    StaffLogs,
    type AdminTabId,
    type AdminUserBrief,
} from '@features/admin';

export default function AdminPage() {
    const { t } = useTranslation();
    const { user: currentUser } = useAuth();
    const navigate = useNavigate();

    const isAdmin = Number(currentUser?.role ?? 0) >= userRole.Admin;

    const [searchParams, setSearchParams] = useSearchParams();
    const activeTab = (searchParams.get('tab') as AdminTabId) || 'dashboard';

    useEffect(() => {
        if (!isAdmin) {
            navigate('/');
        }
    }, [isAdmin, navigate]);

    const adminTabs: readonly TabItem<AdminTabId>[] = useMemo(
        () => [
            { id: 'dashboard', label: t('admin.dashboard.title') },
            { id: 'reports', label: t('admin.reports.title') },
            { id: 'appeals', label: t('admin.appeals.title') },
            { id: 'tickets', label: t('admin.support.title') },
            { id: 'posts', label: t('admin.posts.title') },
            { id: 'users', label: t('admin.users.title') },
            { id: 'staff-logs', label: t('admin.staff_logs.title') },
        ],
        [t]
    );

    const currentTabTitle =
        adminTabs.find((tab) => tab.id === activeTab)?.label || t('common.admin_panel');
    usePageTitle(`${t('common.admin_panel')} - ${currentTabTitle}`);

    const handleTabChange = (tabId: AdminTabId) => {
        setSearchParams({ tab: tabId });
    };

    const renderContent = () => {
        switch (activeTab) {
            case 'dashboard':
                return <AdminDashboard />;
            case 'reports':
                return <AdminReports />;
            case 'appeals':
                return <AdminAppeals />;
            case 'tickets':
                return <AdminTickets />;
            case 'posts':
                return <PostsManager currentUser={currentUser as AdminUserBrief | null} />;
            case 'users':
                return <UsersManager canBan={true} />;
            case 'staff-logs':
                return <StaffLogs />;
            default:
                return null;
        }
    };

    if (!isAdmin) return null;

    return (
        <div className="w-full max-w-[800px] mx-auto box-border p-[20px] bg-bg-page border border-border text-[11px] text-text-main max-md:p-[10px]">
            <div className="bg-theme-header-bg text-theme-link text-[11px] font-bold p-[8px_10px] -mt-[20px] -mx-[20px] mb-[15px] border-b border-border flex justify-between items-center max-md:-mt-[10px] max-md:-mx-[10px]">
                <div className="flex items-center gap-[6px]">
                    <span>{t('common.admin_panel')}</span>
                </div>
            </div>

            <Tabs tabs={adminTabs} activeTab={activeTab} onChange={handleTabChange} />

            <div className="w-full">{renderContent()}</div>
        </div>
    );
}