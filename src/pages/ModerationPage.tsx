import { useEffect, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { userRole } from '@/config';
import { useAuth } from '@/app/providers/auth-context';
import { usePageTitle } from '@hooks/usePageTitle';
import Tabs, { type TabItem } from '@ui/Tabs';
import {
    AdminReports,
    AdminTickets,
    PostsManager,
    UsersManager,
    type ModeratorTabId,
    type AdminUserBrief,
} from '@features/admin';

export default function ModerationPage() {
    const { t } = useTranslation();
    const { user: currentUser } = useAuth();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();

    const isModerator = Number(currentUser?.role ?? 0) === userRole.Moderator;
    const activeTab = (searchParams.get('tab') as ModeratorTabId) || 'reports';

    usePageTitle(t('common.moderator_panel'));

    useEffect(() => {
        if (!isModerator) navigate('/');
    }, [isModerator, navigate]);

    const tabs: readonly TabItem<ModeratorTabId>[] = useMemo(
        () => [
            { id: 'reports', label: t('admin.reports.tab') },
            { id: 'tickets', label: t('admin.support.support_tickets') },
            { id: 'posts', label: t('common.posts') },
            { id: 'users', label: t('admin.users.title') },
        ],
        [t]
    );

    const handleTabChange = (tabId: ModeratorTabId) => {
        setSearchParams({ tab: tabId });
    };

    const renderContent = () => {
        switch (activeTab) {
            case 'reports':
                return <AdminReports />;
            case 'tickets':
                return <AdminTickets />;
            case 'posts':
                return <PostsManager currentUser={currentUser as AdminUserBrief | null} />;
            case 'users':
                return <UsersManager canBan={true} />;
            default:
                return null;
        }
    };

    if (!isModerator) return null;

    return (
        <div className="tetrone-card-wrapper">
            <h2 className="tetrone-section-title">{t('common.moderator_panel')}</h2>

            <Tabs tabs={tabs} activeTab={activeTab} onChange={handleTabChange} />

            <div className="admin-content-wrapper">{renderContent()}</div>
        </div>
    );
}