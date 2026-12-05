import { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import ActivityService from '@features/activity/service/activity.service';
import LikedPostsTab from '@/features/activity/components/LikedPostsTab';
import ViewedPostsTab from '@/features/activity/components/ViewedPostsTab';
import MyCommentsTab from '@/features/activity/components/MyCommentsTab';
import MyRepostsTab from '@/features/activity/components/MyRepostsTab';
import ScreenTimeTab from '@/features/activity/components/ScreenTimeTab';
import VotedPollsTab from '@/features/activity/components/VotedPollsTab';
import { getUserTimeZone, isValidIsoDate } from '@/features/activity/utils/formatScreenTime';
import Tabs, { type TabItem } from '@/components/ui/Tabs';
import { usePageTitle } from '@/hooks/usePageTitle';
import { notifyError } from '@/components/common/Notify';
import type { ActivityCounts, ActivityTabKey } from '@/types/activity';

const VALID_TABS: readonly ActivityTabKey[] = [
    'likes',
    'viewed',
    'comments',
    'reposts',
    'voted-polls',
    'stats',
];

const INITIAL_COUNTS: ActivityCounts = {
    likes: 0,
    viewed: 0,
    comments: 0,
    reposts: 0,
    voted_polls: 0,
};

const isActivityTabKey = (value: string | null): value is ActivityTabKey =>
    value !== null && (VALID_TABS as readonly string[]).includes(value);

export default function ActivityPage() {
    const { t } = useTranslation();
    const [searchParams, setSearchParams] = useSearchParams();
    const userTimeZone = useMemo(() => getUserTimeZone(), []);

    const rawTab = searchParams.get('tab');
    const activeTab: ActivityTabKey = isActivityTabKey(rawTab) ? rawTab : 'viewed';

    const rawDate = searchParams.get('date');
    const selectedDate = isValidIsoDate(rawDate) ? rawDate : null;

    const [counts, setCounts] = useState<ActivityCounts>(INITIAL_COUNTS);

    const getPageTitle = (): string => {
        const baseTitle = t('common.my_activity');
        switch (activeTab) {
            case 'likes':
                return `${baseTitle} | ${t('common.likes')}`;
            case 'viewed':
                return `${baseTitle} | ${t('common.viewed')}`;
            case 'comments':
                return `${baseTitle} | ${t('common.comments')}`;
            case 'reposts':
                return `${baseTitle} | ${t('common.reposts')}`;
            case 'voted-polls':
                return `${baseTitle} | ${t('common.poll')}`;
            case 'stats':
                return `${baseTitle} | ${t('activity.stats.title')}`;
        }
    };

    usePageTitle(getPageTitle());

    useEffect(() => {
        let cancelled = false;

        ActivityService.getCounts(selectedDate, userTimeZone)
            .onSuccess((res) => {
                if (cancelled) return;
                setCounts({
                    ...INITIAL_COUNTS,
                    ...(res.counts || {}),
                });
            })
            .onError((err) => {
                if (!cancelled) {
                    notifyError(err.message || t('error.load_failed'));
                }
            });

        return () => {
            cancelled = true;
        };
    }, [selectedDate, userTimeZone, t]);

    const updateCount = useCallback((type: keyof ActivityCounts, delta: number) => {
        setCounts((prev) => ({
            ...prev,
            [type]: Math.max(0, (prev[type] || 0) + delta),
        }));
    }, []);

    const handleTabChange = (newTab: ActivityTabKey) => {
        const nextParams: Record<string, string> = { tab: newTab };
        if (selectedDate) {
            nextParams.date = selectedDate;
        }
        setSearchParams(nextParams);
    };

    const handleSelectDateFromStats = (date: string) => {
        if (!isValidIsoDate(date)) return;
        setSearchParams({ tab: 'viewed', date });
    };

    const handleClearDate = () => {
        setSearchParams({ tab: activeTab });
    };

    const renderContent = () => {
        switch (activeTab) {
            case 'viewed':
                return <ViewedPostsTab selectedDate={selectedDate} timeZone={userTimeZone} />;
            case 'comments':
                return (
                    <MyCommentsTab
                        selectedDate={selectedDate}
                        timeZone={userTimeZone}
                        onCountUpdate={(delta) => updateCount('comments', delta)}
                    />
                );
            case 'reposts':
                return (
                    <MyRepostsTab
                        selectedDate={selectedDate}
                        timeZone={userTimeZone}
                        onCountUpdate={(delta) => updateCount('reposts', delta)}
                    />
                );
            case 'voted-polls':
                return <VotedPollsTab selectedDate={selectedDate} timeZone={userTimeZone} />;
            case 'stats':
                return (
                    <ScreenTimeTab
                        selectedDate={selectedDate}
                        onSelectDate={handleSelectDateFromStats}
                        onClearDate={handleClearDate}
                    />
                );
            case 'likes':
            default:
                return (
                    <LikedPostsTab
                        selectedDate={selectedDate}
                        timeZone={userTimeZone}
                        onCountUpdate={(delta) => updateCount('likes', delta)}
                    />
                );
        }
    };

    const tabsList: TabItem<ActivityTabKey>[] = [
        {
            id: 'viewed',
            label: (
                <span className="flex items-center gap-[4px]">
                    {t('common.viewed')}{' '}
                    <span className="font-normal opacity-80">({counts.viewed})</span>
                </span>
            ),
        },
        {
            id: 'likes',
            label: (
                <span className="flex items-center gap-[4px]">
                    {t('common.likes')}{' '}
                    <span className="font-normal opacity-80">({counts.likes})</span>
                </span>
            ),
        },
        {
            id: 'comments',
            label: (
                <span className="flex items-center gap-[4px]">
                    {t('common.comments')}{' '}
                    <span className="font-normal opacity-80">({counts.comments})</span>
                </span>
            ),
        },
        {
            id: 'reposts',
            label: (
                <span className="flex items-center gap-[4px]">
                    {t('common.reposts')}{' '}
                    <span className="font-normal opacity-80">({counts.reposts})</span>
                </span>
            ),
        },
        {
            id: 'voted-polls',
            label: (
                <span className="flex items-center gap-[4px]">
                    {t('common.poll')}{' '}
                    <span className="font-normal opacity-80">({counts.voted_polls})</span>
                </span>
            ),
        },
        {
            id: 'stats',
            label: t('activity.stats.title'),
        },
    ];

    return (
        <div className="w-full max-w-[800px] mx-auto box-border p-[20px] bg-bg-page border border-border text-[11px] text-text-main max-md:p-[10px]">
            <div className="bg-theme-header-bg text-theme-link text-[11px] font-bold p-[8px_10px] -mt-[20px] -mx-[20px] mb-[15px] border-b border-border flex justify-between items-center max-md:-mt-[10px] max-md:-mx-[10px]">
                <div className="flex items-center gap-[6px]">
                    <span>{t('common.my_activity')}</span>
                </div>
            </div>

            {selectedDate && (
                <div className="bg-bg-box border border-border px-[10px] py-[6px] mb-[10px] rounded-[2px] flex items-center justify-between gap-[8px]">
                    <span className="font-bold text-theme-link">
                        {t('activity.filter_by_date', { date: selectedDate })}
                    </span>
                    <button
                        type="button"
                        onClick={handleClearDate}
                        className="bg-transparent border-none p-0 text-text-muted hover:text-theme-link text-[11px] underline cursor-pointer"
                    >
                        {t('activity.clear_date')}
                    </button>
                </div>
            )}

            <Tabs tabs={tabsList} activeTab={activeTab} onChange={handleTabChange} />

            <div className="flex flex-col min-w-0">{renderContent()}</div>
        </div>
    );
}