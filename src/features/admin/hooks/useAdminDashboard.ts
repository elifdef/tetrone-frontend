import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useSocket } from '@/app/providers/socket-context';
import { notifyError } from '@common/Notify';
import AdminService from '../services/admin.service';
import type {
    AdminDashboardStats,
    AdminOnlineUser,
    AdminSocketServerStatsPayload,
} from '../types/admin';

export function useAdminDashboard() {
    const { t } = useTranslation();
    const { socket } = useSocket();
    const [stats, setStats] = useState<AdminDashboardStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [ping, setPing] = useState(0);

    const fetchStats = useCallback(() => {
        setLoading(true);
        AdminService.getDashboardStats()
            .onSuccess((res) => {
                setStats(res.data);
            })
            .onError((err) => {
                notifyError(t(`code.${err.code || 'ERR_UNKNOWN'}`));
            })
            .onFinally(() => {
                setLoading(false);
            });
    }, [t]);

    useEffect(() => {
        fetchStats();
    }, [fetchStats]);

    useEffect(() => {
        if (!socket) return;
        const pingInterval = setInterval(() => {
            const start = Date.now();
            socket.emit('admin_ping', () => setPing(Date.now() - start));
        }, 2000);
        return () => clearInterval(pingInterval);
    }, [socket]);

    useEffect(() => {
        if (!socket) return;

        const handleServerStats = (metrics: AdminSocketServerStatsPayload) => {
            setStats((prev) => {
                if (!prev) return prev;
                return {
                    ...prev,
                    server: {
                        ...prev.server,
                        cpu_load: parseFloat(String(metrics.cpu_usage ?? 0)).toFixed(1),
                        memory_percent: parseFloat(String(metrics.memory_usage ?? 0)).toFixed(1),
                        memory_total_gb: metrics.memory_total_gb,
                        disk_percent: parseFloat(String(metrics.disk_percent ?? 0)).toFixed(1),
                        disk_free_gb: metrics.disk_free_gb,
                        uptime: metrics.uptime,
                    },
                };
            });
        };

        const handleUserOnline = (user: AdminOnlineUser) => {
            setStats((prev) => {
                if (!prev) return prev;
                if (prev.realtime.recent_users.some((u) => u.username === user.username)) {
                    return prev;
                }
                return {
                    ...prev,
                    realtime: {
                        online_count: prev.realtime.online_count + 1,
                        recent_users: [user, ...prev.realtime.recent_users],
                    },
                };
            });
        };

        const handleUserOffline = (data: { user_id: number | string }) => {
            setStats((prev) => {
                if (!prev) return prev;
                return {
                    ...prev,
                    realtime: {
                        online_count: Math.max(0, prev.realtime.online_count - 1),
                        recent_users: prev.realtime.recent_users.filter((u) => u.id !== data.user_id),
                    },
                };
            });
        };

        socket.on('admin_server_stats', handleServerStats);
        socket.on('admin_user_online', handleUserOnline);
        socket.on('admin_user_offline', handleUserOffline);

        return () => {
            socket.off('admin_server_stats', handleServerStats);
            socket.off('admin_user_online', handleUserOnline);
            socket.off('admin_user_offline', handleUserOffline);
        };
    }, [socket]);

    return { stats, loading, ping, refetch: fetchStats };
}