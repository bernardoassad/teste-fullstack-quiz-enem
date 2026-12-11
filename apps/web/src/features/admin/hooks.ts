import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import type { BandKey, LeadDetailDTO, LeadListItemDTO, PaginatedDTO, StatsDTO } from '@quiz/shared';
import { api } from '@/lib/api';

export interface LeadFilters {
  search: string;
  band: BandKey | '';
  page: number;
}

export function toQueryString(filters: Partial<LeadFilters> & { pageSize?: number }) {
  const params = new URLSearchParams();
  if (filters.search) params.set('search', filters.search);
  if (filters.band) params.set('band', filters.band);
  if (filters.page && filters.page > 1) params.set('page', String(filters.page));
  if (filters.pageSize) params.set('pageSize', String(filters.pageSize));
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export const PAGE_SIZE = 15;

export function useLeads(filters: LeadFilters) {
  return useQuery({
    queryKey: ['admin', 'leads', filters],
    queryFn: ({ signal }) =>
      api<PaginatedDTO<LeadListItemDTO>>(`/api/admin/leads${toQueryString({ ...filters, pageSize: PAGE_SIZE })}`, {
        auth: true,
        signal,
      }),
    // Mantém a tabela anterior na tela enquanto a próxima página/busca carrega (sem "piscar").
    placeholderData: keepPreviousData,
  });
}

export function useLead(id: string | null) {
  return useQuery({
    queryKey: ['admin', 'lead', id],
    queryFn: ({ signal }) => api<LeadDetailDTO>(`/api/admin/leads/${id}`, { auth: true, signal }),
    enabled: !!id,
  });
}

export function useStats() {
  return useQuery({
    queryKey: ['admin', 'stats'],
    queryFn: ({ signal }) => api<StatsDTO>('/api/admin/stats', { auth: true, signal }),
    refetchInterval: 60_000, // dashboard atualiza sozinho a cada minuto
  });
}

/** Atrasa um valor (ex.: texto da busca) para não disparar uma requisição por tecla. */
export function useDebouncedValue<T>(value: T, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(id);
  }, [value, delay]);
  return debounced;
}
