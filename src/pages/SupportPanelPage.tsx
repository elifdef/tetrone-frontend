import { useEffect, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { userRole } from '@/config';
import { useAuth } from '@/app/providers/auth-context';
import { usePageTitle } from '@hooks/usePageTitle';
import Tabs, { type TabItem } from '@ui/Tabs';
import { AdminTickets, UsersManager, type SupportTabId } from '@features/admin';

export default function SupportPanelPage() {
    const { t } = useTranslation();
    const { user: currentUser } = useAuth();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();

    const isSupport = Number(currentUser?.role ?? 0) === userRole.Support;
    const activeTab = (searchParams.get('tab') as SupportTabId) || 'tickets';

    usePageTitle(t('common.support_panel'));

    useEffect(() => {
        if (!isSupport) navigate('/');
    }, [isSupport, navigate]);

    const tabs: readonly TabItem<SupportTabId>[] = useMemo(
        () => [
            { id: 'tickets', label: t('admin.support.support_tickets') },
            { id: 'users', label: t('admin.users.title') },
        ],
        [t]
    );

    const handleTabChange = (tabId: SupportTabId) => {
        setSearchParams({ tab: tabId });
    };

    const renderContent = () => {
        switch (activeTab) {
            case 'tickets':
                return <AdminTickets />;
            case 'users':
                return <UsersManager canBan={false} />;
            default:
                return null;
        }
    };

    if (!isSupport) return null;

    return (
        <div className="tetrone-card-wrapper">
            <h2 className="tetrone-section-title">{t('common.support_panel')}</h2>

            <Tabs tabs={tabs} activeTab={activeTab} onChange={handleTabChange} />

            <div className="admin-content-wrapper">{renderContent()}</div>
        </div>
    );
}