import fetchClient from '@/api/client';
import type { PaginationMeta } from '@/types/api';
import type { PostEntity } from '@features/post/types/post';
import type {
    AdminAppealItem,
    AdminDashboardStats,
    AdminFilterParams,
    AdminLogEntry,
    AdminPostStats,
    AdminReportItem,
    AdminTicketItem,
    AdminUserRecord,
    AdminUserSession,
    AdminUserStats,
    AdminUserWarning,
    AppealActionType,
    ModerationStatusStats,
    PostCheckFilter,
    ReportActionType,
    StaffActionChartPoint,
    StaffBiAnalytics,
    StaffLogsSummary,
} from '../types/admin';

const AdminService = {
    /* ==================== DASHBOARD ==================== */
    getDashboardStats: () =>
        fetchClient<{ data: AdminDashboardStats }>('/admin/dashboard'),

    /* ==================== USERS ==================== */
    getUsers: (search = '', page = 1, isStaff = false) => {
        const params = new URLSearchParams();
        if (search.trim()) params.set('search', search.trim());
        params.set('page', String(page));
        if (isStaff) params.set('is_staff', '1');
        return fetchClient<{ data: AdminUserRecord[]; meta?: PaginationMeta }>(
            `/admin/users?${params.toString()}`
        );
    },

    getUser: (identifier: string) =>
        fetchClient<{ user: AdminUserRecord }>(`/admin/users/${encodeURIComponent(identifier)}`),

    getUserStats: (search = '') =>
        fetchClient<{ stats: AdminUserStats }>(
            `/admin/users/stats${search.trim() ? `?search=${encodeURIComponent(search.trim())}` : ''}`
        ),

    issueWarning: (identifier: string, reason: string) =>
        fetchClient<{ code?: string }>(`/admin/users/${encodeURIComponent(identifier)}/warn`, {
            method: 'POST',
            body: { reason },
        }),

    getUserWarnings: (identifier: string) =>
        fetchClient<{ warnings: AdminUserWarning[] }>(
            `/admin/users/${encodeURIComponent(identifier)}/warnings`
        ),

    toggleMute: (identifier: string, reason?: string) =>
        fetchClient<{ code?: string; action?: string }>(
            `/admin/users/${encodeURIComponent(identifier)}/mute`,
            {
                method: 'POST',
                body: { reason },
            }
        ),

    toggleBan: (identifier: string, reason?: string) =>
        fetchClient<{ code?: string; action?: string }>(
            `/admin/users/${encodeURIComponent(identifier)}/ban`,
            {
                method: 'POST',
                body: { reason },
            }
        ),

    toggleShadowBan: (identifier: string, reason?: string) =>
        fetchClient<{ code?: string; action?: string }>(
            `/admin/users/${encodeURIComponent(identifier)}/shadow-ban`,
            {
                method: 'POST',
                body: { reason },
            }
        ),

    toggleVerification: (identifier: string, reason?: string) =>
        fetchClient<{ code?: string; is_verified?: boolean }>(
            `/admin/users/${encodeURIComponent(identifier)}/verify`,
            {
                method: 'POST',
                body: { reason },
            }
        ),

    changeRole: (identifier: string | number, role: number | string, reason?: string) =>
        fetchClient<{ code?: string }>(
            `/admin/users/${encodeURIComponent(String(identifier))}/change-role`,
            {
                method: 'POST',
                body: { role, reason },
            }
        ),

    softDeleteUser: (identifier: string, reason: string) =>
        fetchClient<{ code?: string }>(`/admin/users/${encodeURIComponent(identifier)}`, {
            method: 'DELETE',
            body: { reason },
        }),

    getUserComments: (identifier: string, page = 1) =>
        fetchClient(`/admin/users/${encodeURIComponent(identifier)}/comments?page=${page}`),

    getUserLikes: (identifier: string, page = 1) =>
        fetchClient(`/admin/users/${encodeURIComponent(identifier)}/likes?page=${page}`),

    getUserSessions: (identifier: string) =>
        fetchClient<{ sessions: AdminUserSession[] }>(
            `/admin/users/${encodeURIComponent(identifier)}/sessions`
        ),

    getUserReports: (identifier: string, page = 1) =>
        fetchClient<{ reports: AdminReportItem[]; meta?: PaginationMeta }>(
            `/admin/users/${encodeURIComponent(identifier)}/reports?page=${page}`
        ),

    /* ==================== POSTS ==================== */
    getUserPosts: (
        username = '',
        page = 1,
        isChecked: PostCheckFilter = 'all',
        dateFrom = '',
        dateTo = ''
    ) => {
        const params = new URLSearchParams();
        if (username.trim()) params.append('username', username.trim());
        params.append('page', String(page));
        if (isChecked !== 'all') params.append('is_checked', isChecked);
        if (dateFrom) params.append('date_from', dateFrom);
        if (dateTo) params.append('date_to', dateTo);

        return fetchClient<{ posts: PostEntity[]; meta?: PaginationMeta }>(
            `/admin/posts?${params.toString()}`
        );
    },

    getPostStats: (username = '', dateFrom = '', dateTo = '') => {
        const params = new URLSearchParams();
        if (username.trim()) params.append('username', username.trim());
        if (dateFrom) params.append('date_from', dateFrom);
        if (dateTo) params.append('date_to', dateTo);

        const qs = params.toString();
        return fetchClient<{ stats: AdminPostStats }>(
            qs ? `/admin/posts/stats?${qs}` : '/admin/posts/stats'
        );
    },

    togglePostCheck: (id: number | string) =>
        fetchClient<{ is_checked: boolean }>(`/admin/posts/${id}/toggle-check`, {
            method: 'POST',
        }),

    restorePost: (id: number | string, reason: string) =>
        fetchClient<{ post: PostEntity }>(`/admin/posts/${id}/restore`, {
            method: 'POST',
            body: { reason },
        }),

    /* ==================== REPORTS ==================== */
    getReports: (filters: AdminFilterParams = {}) => {
        const queryParams = new URLSearchParams();
        if (filters.status && filters.status !== 'all') queryParams.append('filter[status]', filters.status);
        if (filters.type && filters.type !== 'all') queryParams.append('filter[type]', filters.type);
        if (filters.date && filters.date !== 'all') queryParams.append('filter[date]', filters.date);
        if (filters.reason && filters.reason !== 'all') queryParams.append('filter[reason]', filters.reason);
        if (filters.search && filters.search.trim() !== '') {
            queryParams.append('filter[search]', filters.search.trim());
        }

        const queryString = queryParams.toString();
        return fetchClient<{ stats: ModerationStatusStats; reports: AdminReportItem[] }>(
            queryString ? `/admin/reports?${queryString}` : '/admin/reports'
        );
    },

    handleReport: (reportId: number | string, actionType: ReportActionType, adminResponse = '') =>
        fetchClient<{ code?: string }>(`/admin/reports/${reportId}/${actionType}`, {
            method: 'POST',
            body: { admin_response: adminResponse },
        }),

    /* ==================== APPEALS ==================== */
    getAppeals: (filters: AdminFilterParams = {}) => {
        const queryParams = new URLSearchParams();
        if (filters.status && filters.status !== 'all') queryParams.append('filter[status]', filters.status);
        if (filters.date && filters.date !== 'all') queryParams.append('filter[date]', filters.date);
        if (filters.search && filters.search.trim() !== '') {
            queryParams.append('filter[search]', filters.search.trim());
        }

        const queryString = queryParams.toString();
        return fetchClient<{ stats: ModerationStatusStats; appeals: AdminAppealItem[] }>(
            queryString ? `/admin/appeals?${queryString}` : '/admin/appeals'
        );
    },

    handleAppeal: (appealId: number | string, actionType: AppealActionType, adminResponse?: string) =>
        fetchClient<{ code?: string }>(`/admin/appeals/${appealId}/${actionType}`, {
            method: 'POST',
            body: { admin_response: adminResponse },
        }),

    /* ==================== TICKETS ==================== */
    getTickets: (filters: AdminFilterParams = {}) => {
        const queryParams = new URLSearchParams();
        if (filters.status && filters.status !== 'all') queryParams.append('status', filters.status);
        if (filters.search && filters.search.trim() !== '') {
            queryParams.append('search', filters.search.trim());
        }
        const queryString = queryParams.toString();
        return fetchClient<{ tickets: AdminTicketItem[]; meta?: PaginationMeta }>(
            queryString ? `/admin/tickets?${queryString}` : '/admin/tickets'
        );
    },

    getTicket: (id: number | string) =>
        fetchClient<{ ticket: AdminTicketItem }>(`/admin/tickets/${id}`),

    replyToTicket: (id: number | string, message: string, isInternal = false) =>
        fetchClient<{ code?: string }>(`/admin/tickets/${id}/reply`, {
            method: 'POST',
            body: { message, is_internal: isInternal },
        }),

    assignTicket: (id: number | string) =>
        fetchClient<{ ticket: AdminTicketItem }>(`/admin/tickets/${id}/assign`, {
            method: 'POST',
        }),

    closeTicket: (id: number | string, reason = '') =>
        fetchClient<{ code?: string }>(`/admin/tickets/${id}/close`, {
            method: 'POST',
            body: { reason },
        }),

    reopenTicket: (id: number | string) =>
        fetchClient<{ code?: string }>(`/admin/tickets/${id}/reopen`, {
            method: 'POST',
        }),

    /* ==================== STAFF LOGS ==================== */
    getStaffLogs: (page = 1) =>
        fetchClient<{ logs: AdminLogEntry[]; meta?: PaginationMeta }>(
            `/admin/staff-logs?page=${page}`
        ),

    getAdminLogs: (identifier: number | string, page = 1) =>
        fetchClient<{
            logs: AdminLogEntry[];
            charts?: StaffActionChartPoint[];
            meta?: PaginationMeta;
        }>(`/admin/staff-logs/${encodeURIComponent(String(identifier))}?page=${page}`),

    getStaffLogsSummary: () =>
        fetchClient<{ summary: StaffLogsSummary }>('/admin/staff-logs/summary'),

    getStaffLogsCharts: () =>
        fetchClient<{ charts?: StaffActionChartPoint[]; analytics?: StaffBiAnalytics }>(
            '/admin/staff-logs/charts'
        ),
};

export default AdminService;