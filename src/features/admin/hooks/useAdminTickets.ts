import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { notifyError } from '@common/Notify';
import AdminService from '../services/admin.service';
import type { AdminTicketItem, AdminTicketsFilters } from '../types/admin';

export function useAdminTickets() {
    const { t } = useTranslation();
    const [searchParams, setSearchParams] = useSearchParams();

    const [filters, setFilters] = useState<AdminTicketsFilters>(() => ({
        status: searchParams.get('status') || 'all',
        search: searchParams.get('search') || '',
    }));
    const [searchInput, setSearchInput] = useState(filters.search);
    const [tickets, setTickets] = useState<AdminTicketItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedTicket, setSelectedTicket] = useState<AdminTicketItem | null>(null);

    useEffect(() => {
        const params = new URLSearchParams();
        const currentTab = searchParams.get('tab');
        if (currentTab) params.set('tab', currentTab);

        if (filters.search) params.set('search', filters.search);
        if (filters.status && filters.status !== 'all') params.set('status', filters.status);

        if (params.toString() !== searchParams.toString()) {
            setSearchParams(params, { replace: true });
        }
    }, [filters, searchParams, setSearchParams]);

    useEffect(() => {
        const timer = setTimeout(() => {
            setFilters((prev) => (prev.search === searchInput ? prev : { ...prev, search: searchInput }));
        }, 600);
        return () => clearTimeout(timer);
    }, [searchInput]);

    const loadTickets = useCallback(() => {
        setLoading(true);
        AdminService.getTickets(filters)
            .onSuccess((res) => {
                setTickets(res.tickets || []);
            })
            .onError((err) => {
                notifyError(t(`code.${err.code || 'ERR_UNKNOWN'}`));
            })
            .onFinally(() => {
                setLoading(false);
            });
    }, [filters, t]);

    useEffect(() => {
        if (!selectedTicket) {
            loadTickets();
        }
    }, [selectedTicket, loadTickets]);

    const selectTicket = useCallback(
        (id: number | string) => {
            setLoading(true);
            AdminService.getTicket(id)
                .onSuccess((res) => setSelectedTicket(res.ticket))
                .onError((err) => notifyError(t(`code.${err.code || 'ERR_UNKNOWN'}`)))
                .onFinally(() => setLoading(false));
        },
        [t]
    );

    const setStatusFilter = useCallback((status: string) => {
        setFilters((prev) => ({ ...prev, status }));
    }, []);

    return {
        filters,
        searchInput,
        setSearchInput,
        setStatusFilter,
        tickets,
        loading,
        selectedTicket,
        clearSelectedTicket: () => setSelectedTicket(null),
        selectTicket,
    };
}