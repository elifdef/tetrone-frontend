import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { format, isToday, isYesterday, type Locale } from 'date-fns';
import { uk, enUS } from 'date-fns/locale';

export interface DateFormatOptions {
    withTime?: boolean;
    useRelative?: boolean;
    forceYear?: boolean;
}

const LOCALES: Record<string, Locale> = {
    ua: uk,
    uk: uk,
    en: enUS,
    us: enUS,
    gb: enUS,
};

const resolveDateLocale = (rawLanguage: string | undefined): Locale => {
    if (!rawLanguage) return uk;
    const normalized = rawLanguage.trim().toLowerCase();
    if (Object.prototype.hasOwnProperty.call(LOCALES, normalized)) {
        return LOCALES[normalized];
    }
    const base = normalized.split('-')[0] ?? '';
    if (base && Object.prototype.hasOwnProperty.call(LOCALES, base)) {
        return LOCALES[base];
    }
    return uk;
};

export const useDateFormatter = () => {
    const { t, i18n } = useTranslation();

    const formatDate = useCallback(
        (dateString: string | Date | null | undefined, options: DateFormatOptions = {}): string => {
            if (!dateString || dateString === t('profile.not_specified')) {
                return t('profile.not_specified');
            }

            const date = dateString instanceof Date ? dateString : new Date(dateString);
            if (Number.isNaN(date.getTime())) {
                return t('profile.not_specified');
            }

            const locale = resolveDateLocale(i18n.resolvedLanguage || i18n.language);

            const config: Required<DateFormatOptions> = {
                withTime: true,
                useRelative: true,
                forceYear: false,
                ...options,
            };

            const timeStr = config.withTime ? format(date, 'HH:mm') : '';

            if (config.useRelative) {
                if (isToday(date)) return t('date.today_at', { time: timeStr });
                if (isYesterday(date)) return t('date.yesterday_at', { time: timeStr });
            }

            const isCurrentYear = date.getFullYear() === new Date().getFullYear();
            const showYear = config.forceYear || !isCurrentYear;

            const pattern = showYear ? 'd MMMM yyyy' : 'd MMMM';
            const datePart = format(date, pattern, { locale });

            if (!config.withTime) return datePart;

            return `${datePart} ${t('date.at')} ${timeStr}`;
        },
        [t, i18n.resolvedLanguage, i18n.language]
    );

    return formatDate;
};