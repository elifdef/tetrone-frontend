// src/features/admin/utils/adminFormatters.ts
import type { TFunction } from 'i18next';
import { userRole } from '@/config';
import { getRoleTitle } from '@components/profile/utils/getRoleTitle';
import type { AdminLogMeta } from '../types/admin';

export const PIE_COLORS = [
    'var(--theme-link)',
    'var(--theme-success)',
    'var(--theme-btn-warning-bg)',
    'var(--theme-error)',
    'var(--theme-text-muted)',
] as const;

export const STAFF_CHART_COLORS = [
    '#5b9bd5',
    '#4bb34b',
    '#e5a43b',
    '#c95151',
    '#8884d8',
    '#82ca9d',
    '#ffc658',
] as const;

export function getRoleBadgeClasses(role?: number | null): string {
    switch (role) {
        case userRole.Owner:
            return 'border-theme-error text-theme-error bg-[rgba(255,51,71,0.05)]';
        case userRole.Admin:
            return 'border-[#d39e00] text-[#d39e00] bg-[rgba(211,158,0,0.05)]';
        case userRole.Moderator:
            return 'border-theme-link text-theme-link bg-[rgba(69,104,142,0.05)]';
        case userRole.Support:
            return 'border-theme-success text-theme-success bg-[rgba(75,179,75,0.05)]';
        default:
            return 'border-border text-text-muted bg-bg-page';
    }
}

export function getModerationBadgeClasses(status: string): string {
    let colors = 'text-text-main border-border';
    switch (status) {
        case 'pending':
        case 'open':
        case 'in_progress':
        case 'waiting_for_user':
            colors = 'text-[#d39e00] border-[#d39e00]';
            break;
        case 'resolved':
            colors = 'text-theme-success border-theme-success';
            break;
        case 'rejected':
        case 'closed':
            colors = 'text-theme-error border-theme-error';
            break;
    }
    return `inline-block px-[6px] py-[2px] text-[10px] font-bold border bg-bg-page ${colors}`;
}

export function getModerationLeftBorder(status: string): string {
    switch (status) {
        case 'resolved':
            return 'border-l-[3px] border-l-theme-success';
        case 'rejected':
        case 'closed':
            return 'border-l-[3px] border-l-theme-error';
        default:
            return '';
    }
}

export function formatAdminLogMeta(meta: AdminLogMeta, t: TFunction): string {
    if (!meta || (Array.isArray(meta) && meta.length === 0)) return '-';
    if (typeof meta === 'string') return meta;
    if (Array.isArray(meta)) return JSON.stringify(meta);

    const parts: string[] = [];
    if (typeof meta.reason === 'string' && meta.reason.trim() !== '') {
        parts.push(meta.reason);
    }
    if (meta.old_role !== undefined && meta.new_role !== undefined) {
        parts.push(
            `${t('admin.staff_logs.role_label')} ${getRoleTitle(meta.old_role)} ➔ ${getRoleTitle(meta.new_role)}`
        );
    }
    if (meta.is_checked !== undefined) {
        parts.push(
            meta.is_checked
                ? t('admin.common.checked')
                : t('admin.common.unchecked')
        );
    }

    if (parts.length > 0) return parts.join(' | ');
    return JSON.stringify(meta).replace(/[{}"_]/g, ' ').trim() || '-';
}