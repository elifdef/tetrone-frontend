import type { UserRoleValue } from '@/config';
import type { PaginationMeta } from '@/types/api';
import type { PostEntity } from '@features/post/types/post';

export type AdminTabId =
    | 'dashboard'
    | 'reports'
    | 'appeals'
    | 'tickets'
    | 'posts'
    | 'users'
    | 'staff-logs';

export type ModeratorTabId = 'reports' | 'tickets' | 'posts' | 'users';
export type SupportTabId = 'tickets' | 'users';

export interface AdminFilterParams {
    status?: string;
    type?: string;
    date?: string;
    reason?: string;
    search?: string;
}

export interface AdminUserBrief {
    id?: number | string;
    username: string;
    first_name?: string | null;
    last_name?: string | null;
    avatar?: string | null;
    role?: UserRoleValue | number;
    gender?: number | null;
    is_verified?: boolean;
    personalization?: {
        username_color?: string | null;
        [key: string]: unknown;
    } | null;
}

export interface AdminOnlineUser extends AdminUserBrief {
    id: number | string;
}

/* ==================== DASHBOARD ==================== */

export interface RegistrationChartPoint {
    date: string;
    count: number;
}

export interface ContentActivityChartPoint {
    date: string;
    posts: number;
    comments: number;
    reposts: number;
}

export interface DemographicCountryItem {
    country: string;
    value: number;
}

export interface DemographicAgeItem {
    age_group: string;
    value: number;
}

export interface AdminServerMetrics {
    cpu_load: number | string;
    memory_percent: number | string;
    memory_total_gb?: number | string;
    disk_percent: number | string;
    disk_free_gb?: number | string;
    os: string;
    uptime?: string;
    php_version: string;
}

export interface AdminSocketServerStatsPayload {
    cpu_usage?: number | string;
    memory_usage?: number | string;
    memory_total_gb?: number | string;
    disk_percent?: number | string;
    disk_free_gb?: number | string;
    uptime?: string;
}

export interface AdminDashboardStats {
    summary: Record<string, number>;
    charts: {
        registrations: RegistrationChartPoint[];
        content_activity: ContentActivityChartPoint[];
    };
    realtime: {
        online_count: number;
        recent_users: AdminOnlineUser[];
    };
    audience: {
        active: number;
        toxicity_percent: number;
        churn_percent: number;
    };
    demographics: {
        countries: DemographicCountryItem[];
        age_cohorts: DemographicAgeItem[];
    };
    content_health: {
        engagement_rate: number;
        media_percent: number;
        avg_comments: number;
        unchecked_posts: number;
        pending_reports: number;
        ugc_index: number;
    };
    staff_activity: {
        today_summary: Record<string, number>;
        recent_actions: AdminLogEntry[];
    };
    today_support: {
        tickets: Record<string, number>;
        reports: Record<string, number>;
    };
    server: AdminServerMetrics;
}

/* ==================== REPORTS ==================== */

export interface ModerationStatusStats {
    total: number;
    pending: number;
    resolved: number;
    rejected: number;
}

export type ReportActionType = 'resolve' | 'reject' | 'revert';

export interface AdminReportTarget {
    id: number | string;
    type: 'Post' | 'Comment' | 'User' | 'StickerPack' | 'Space' | string;
    created_at?: string | null;
    is_deleted?: boolean;
    is_hard_deleted?: boolean;
    post_id?: number | string | null;
    username?: string;
    first_name?: string | null;
    last_name?: string | null;
}

export interface AdminReportItem {
    id: number | string;
    reason: string;
    details?: string | null;
    status: 'pending' | 'resolved' | 'rejected' | string;
    admin_response?: string | null;
    created_at: string;
    updated_at: string;
    reporter?: AdminUserBrief | null;
    moderator?: AdminUserBrief | null;
    target?: AdminReportTarget | null;
}

export interface AdminReportsFilters {
    status: string;
    date: string;
    reason: string;
    type: string;
    search: string;
}

/* ==================== APPEALS ==================== */

export type AppealActionType = 'resolve' | 'reject';

export interface AdminAppealMessage {
    id: number | string;
    message: string;
    is_internal_note?: boolean;
    created_at: string;
    user?: AdminUserBrief | null;
}

export interface AdminAppealItem {
    id: number | string;
    status: 'open' | 'in_progress' | 'resolved' | 'closed' | string;
    admin_response?: string | null;
    created_at: string;
    updated_at?: string | null;
    closed_at?: string | null;
    user?: AdminUserBrief | null;
    closed_by?: AdminUserBrief | null;
    messages?: AdminAppealMessage[];
}

export interface AdminAppealsFilters {
    status: string;
    date: string;
    search: string;
}

/* ==================== TICKETS ==================== */

export interface AdminTicketAttachment {
    id: number | string;
    url?: string;
    file_url?: string;
    file_name: string;
}

export interface AdminTicketMessage {
    id: number | string;
    message: string;
    is_internal_note?: boolean;
    created_at: string;
    user?: AdminUserBrief | null;
    attachments?: AdminTicketAttachment[];
}

export interface AdminTicketItem {
    id: number | string;
    subject: string;
    category: string;
    subcategory?: string | null;
    status: 'open' | 'in_progress' | 'waiting_for_user' | 'resolved' | 'closed' | string;
    created_at: string;
    updated_at?: string | null;
    closed_at?: string | null;
    user?: AdminUserBrief | null;
    assigned_to?: AdminUserBrief | null;
    closed_by?: AdminUserBrief | null;
    meta_data?: {
        user_agent?: string;
        steps_to_reproduce?: string;
        browser?: string;
        os?: string;
        [key: string]: unknown;
    } | null;
    messages?: AdminTicketMessage[];
}

export interface AdminTicketsFilters {
    status: string;
    search: string;
}

/* ==================== USERS ==================== */

export interface AdminUserStats {
    total: number;
    banned: number;
    shadow_banned: number;
    muted: number;
    today: number;
}

export interface AdminUserWarning {
    id: number | string;
    reason: string;
    created_at: string;
    admin?: AdminUserBrief | null;
}

export interface AdminUserSession {
    id: number | string;
    name?: string;
    last_used_at?: string | null;
    created_at: string;
}

export interface AdminLoginHistory {
    id: number | string;
    ip_address?: string | null;
    user_agent?: string | null;
    created_at: string;
}

export interface AdminUserRecord extends AdminUserBrief {
    id: number | string;
    email: string;
    role: UserRoleValue | number;
    created_at: string;
    is_banned?: boolean;
    is_shadow_banned?: boolean;
    is_muted?: boolean;
    is_verified?: boolean;
    is_deleted?: boolean;
    ban_reason?: string | null;
    posts_count?: number;
    reposts_count?: number;
    comments_count?: number;
    likes_count?: number;
    spaces_owned_count?: number;
    created_sticker_packs_count?: number;
    reports_from_count?: number;
    reports_from_pending_count?: number;
    reports_from_resolved_count?: number;
    reports_from_rejected_count?: number;
    reports_against_count?: number;
    reports_against_pending_count?: number;
    reports_against_resolved_count?: number;
    reports_against_rejected_count?: number;
    tickets_count?: number;
    tickets_open_count?: number;
    tickets_closed_count?: number;
    appeals_count?: number;
    appeals_pending_count?: number;
    appeals_resolved_count?: number;
    appeals_rejected_count?: number;
    warnings_count?: number;
    mutes_count?: number;
    bans_count?: number;
    login_histories?: AdminLoginHistory[];
}

/* ==================== POSTS ==================== */

export interface AdminPostStats {
    total: number;
    today: number;
    week: number;
    month: number;
    unchecked: number;
    checked: number;
    reposts: number;
}

export type PostCheckFilter = 'all' | 'true' | 'false';

export interface AdminPostsResponse {
    posts: PostEntity[];
    meta?: PaginationMeta;
}

/* ==================== STAFF LOGS ==================== */

export interface AdminLogMetaObject {
    reason?: string;
    old_role?: number;
    new_role?: number;
    is_checked?: boolean;
    appeal_id?: number | string;
    [key: string]: unknown;
}

export type AdminLogMeta = AdminLogMetaObject | string | unknown[] | null | undefined;

export interface AdminLogEntry {
    id: number | string;
    action: string;
    entity_type?: string | null;
    entity_id?: number | string | null;
    meta?: AdminLogMeta;
    ip_address?: string | null;
    created_at: string;
    admin?: AdminUserBrief | null;
}

export interface StaffActionChartPoint {
    date: string;
    action: string;
    count: number;
}

export interface StaffBiProfile {
    admin: AdminUserBrief & { id: number | string; role: number };
    total_actions: number;
    severity_index: number;
    mttr_minutes: number;
    reverts_count: number;
    anomaly_detected?: boolean;
}

export interface StaffBiAnalytics {
    profiles?: StaffBiProfile[];
    heatmap?: Record<string, number>;
}

export interface StaffLogsSummary {
    actions?: Record<string, number>;
    closed_tickets_today?: unknown;
    top_moderators?: unknown[];
}