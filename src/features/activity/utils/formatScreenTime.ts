import type { TFunction } from 'i18next';

const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 3600;
const SECONDS_PER_DAY = 86400;
const SECONDS_PER_YEAR = 31536000; // 365 днів
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value: string | null): value is string {
    if (!value || !ISO_DATE_REGEX.test(value)) return false;

    const [yearStr, monthStr, dayStr] = value.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);
    const day = Number(dayStr);

    const parsed = new Date(Date.UTC(year, month - 1, day));
    return (
        parsed.getUTCFullYear() === year &&
        parsed.getUTCMonth() === month - 1 &&
        parsed.getUTCDate() === day
    );
}

export function getLocalDateString(date = new Date()): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

export function getUserTimeZone(): string {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

export function formatScreenTime(totalSeconds: number, t: TFunction): string {
    const safeSeconds = Math.max(0, Math.floor(totalSeconds));

    const years = Math.floor(safeSeconds / SECONDS_PER_YEAR);
    const remAfterYears = safeSeconds % SECONDS_PER_YEAR;

    const days = Math.floor(remAfterYears / SECONDS_PER_DAY);
    const remAfterDays = remAfterYears % SECONDS_PER_DAY;

    const hours = Math.floor(remAfterDays / SECONDS_PER_HOUR);
    const remAfterHours = remAfterDays % SECONDS_PER_HOUR;

    const minutes = Math.floor(remAfterHours / SECONDS_PER_MINUTE);
    const seconds = remAfterHours % SECONDS_PER_MINUTE;

    const parts: string[] = [];

    if (years > 0) {
        parts.push(t('entities.year', { count: years }));
    }
    if (days > 0 || years > 0) {
        parts.push(t('entities.day', { count: days }));
    }
    if (hours > 0 || days > 0 || years > 0) {
        parts.push(`${hours} ${t('common.hours_short')}`);
    }
    if (minutes > 0 || hours > 0 || days > 0 || years > 0) {
        parts.push(`${minutes} ${t('common.minutes_short')}`);
    }
    parts.push(`${seconds} ${t('common.seconds_short')}`);

    return parts.join(' ');
}