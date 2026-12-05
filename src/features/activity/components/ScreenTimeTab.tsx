import { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import ActivityService from '@features/activity/service/activity.service';
import { formatScreenTime, getLocalDateString } from '@features/activity/utils/formatScreenTime';
import type { ScreenTimeStats } from '@/types/activity';

const EMPTY_STATS: ScreenTimeStats = {
    total_active_seconds: 0,
    history: [],
};

export interface ScreenTimeTabProps {
    selectedDate: string | null;
    onSelectDate: (date: string) => void;
    onClearDate: () => void;
}

export default function ScreenTimeTab({
    selectedDate,
    onSelectDate,
    onClearDate,
}: ScreenTimeTabProps) {
    const { t } = useTranslation();
    const todayDate = useMemo(() => getLocalDateString(), []);

    const [stats, setStats] = useState<ScreenTimeStats>(EMPTY_STATS);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;

        ActivityService.getScreenTime()
            .onSuccess((res) => {
                if (cancelled) return;
                const history = Array.isArray(res.time?.history) ? res.time.history : [];
                setStats({
                    total_active_seconds: res.time?.total_active_seconds ?? 0,
                    history,
                });
            })
            .onFinally(() => {
                if (!cancelled) {
                    setIsLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        if (isLoading) return;

        const interval = setInterval(() => {
            if (document.visibilityState === 'visible') {
                setStats((prev) => {
                    const currentToday = getLocalDateString();
                    let isTodayFound = false;

                    const newHistory = prev.history.map((day) => {
                        if (day.date === currentToday) {
                            isTodayFound = true;
                            return { ...day, seconds: day.seconds + 1 };
                        }
                        return day;
                    });

                    if (!isTodayFound) {
                        newHistory.unshift({ date: currentToday, seconds: 1 });
                    }

                    return {
                        total_active_seconds: prev.total_active_seconds + 1,
                        history: newHistory,
                    };
                });
            }
        }, 1000);

        return () => clearInterval(interval);
    }, [isLoading]);

    const displayedSeconds = useMemo(() => {
        if (!selectedDate) {
            return stats.total_active_seconds;
        }
        return stats.history.find((day) => day.date === selectedDate)?.seconds ?? 0;
    }, [selectedDate, stats]);

    if (isLoading) {
        return (
            <div className="p-[20px] text-center text-text-muted text-[11px] italic">
                {t('common.loading')}
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-[12px] font-tahoma text-[11px] text-text-main">
            <div className="bg-bg-box border border-border rounded-[2px]">
                <div className="bg-input-bg border-b border-border p-[15px] text-center">
                    <div className="text-[11px] text-text-muted font-bold uppercase mb-[5px] tracking-wide">
                        {selectedDate
                            ? t('activity.stats.date_time', { date: selectedDate })
                            : t('activity.stats.total_time')}
                    </div>
                    <div className="text-[28px] font-bold text-theme-link leading-none mb-[8px]">
                        {formatScreenTime(displayedSeconds, t)}
                    </div>
                    <p className="m-0 text-text-muted max-w-[80%] mx-auto leading-[1.4]">
                        {selectedDate
                            ? t('activity.stats.date_description', { date: selectedDate })
                            : t('activity.stats.description')}
                    </p>
                    {selectedDate && (
                        <button
                            type="button"
                            onClick={onClearDate}
                            className="mt-[8px] bg-transparent border-none p-0 text-theme-link text-[11px] underline cursor-pointer hover:opacity-80"
                        >
                            {t('activity.stats.show_all_time')}
                        </button>
                    )}
                </div>

                <div className="p-[15px]">
                    <div className="flex items-center justify-between gap-[8px] border-b border-border pb-[6px] mb-[10px]">
                        <h4 className="text-[12px] font-bold m-0 text-theme-link">
                            {t('activity.stats.history')}
                        </h4>
                        <input
                            type="date"
                            value={selectedDate ?? ''}
                            max={todayDate}
                            onChange={(e) => {
                                if (e.target.value) {
                                    onSelectDate(e.target.value);
                                }
                            }}
                            className="bg-input-bg border border-border text-text-main text-[11px] px-[6px] py-[2px] outline-none"
                        />
                    </div>

                    {stats.history.length === 0 ? (
                        <div className="text-center text-text-muted italic py-[10px]">
                            {t('activity.stats.empty')}
                        </div>
                    ) : (
                        <div className="flex flex-col max-h-[320px] overflow-y-auto">
                            {stats.history.map((day, index) => {
                                const isSelected = day.date === selectedDate;
                                return (
                                    <button
                                        key={`${day.date}-${index}`}
                                        type="button"
                                        onClick={() => onSelectDate(day.date)}
                                        className={`w-full flex justify-between items-center py-[8px] px-[8px] border-0 border-b border-dashed border-border last:border-none text-left cursor-pointer transition-colors ${
                                            isSelected
                                                ? 'bg-bg-page border-l-[2px] border-l-solid border-l-theme-link font-bold'
                                                : 'bg-transparent hover:bg-bg-page'
                                        }`}
                                    >
                                        <span
                                            className={
                                                isSelected
                                                    ? 'text-theme-link'
                                                    : 'font-bold text-text-muted'
                                            }
                                        >
                                            {day.date}
                                        </span>
                                        <span className="text-text-main">
                                            {formatScreenTime(day.seconds, t)}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}