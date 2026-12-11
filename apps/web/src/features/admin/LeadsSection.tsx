import { ChevronLeft, ChevronRight, Download, Inbox, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { BANDS, BAND_KEYS, formatPhone, type BandKey } from '@quiz/shared';
import { ErrorState } from '@/components/ErrorState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BandBadge, Card, Skeleton } from '@/components/ui/misc';
import { ApiError, downloadFile } from '@/lib/api';
import { cn, formatDateTime } from '@/lib/utils';
import { toQueryString, useDebouncedValue, useLeads, type LeadFilters } from './hooks';

export function LeadsSection({
  filters,
  onChange,
  onOpenLead,
}: {
  filters: LeadFilters;
  onChange: (patch: Partial<LeadFilters>) => void;
  onOpenLead: (id: string) => void;
}) {
  const { data, isPending, isError, isFetching, refetch, error } = useLeads(filters);
  const [exporting, setExporting] = useState(false);

  // Busca com debounce: digita à vontade, consulta 300 ms depois de parar.
  const [searchInput, setSearchInput] = useState(filters.search);
  const debouncedSearch = useDebouncedValue(searchInput);
  useEffect(() => {
    if (debouncedSearch !== filters.search) onChange({ search: debouncedSearch, page: 1 });
  }, [debouncedSearch]); // eslint-disable-line react-hooks/exhaustive-deps

  const exportCsv = async () => {
    setExporting(true);
    try {
      await downloadFile(`/api/admin/leads/export${toQueryString({ search: filters.search, band: filters.band })}`, 'leads.csv');
      toast.success('CSV exportado.');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Falha ao exportar.');
    } finally {
      setExporting(false);
    }
  };

  const hasFilters = !!filters.search || !!filters.band;

  return (
    <Card className="overflow-hidden">
      {/* Barra de filtros */}
      <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:p-5">
        <h2 className="font-display text-lg font-extrabold sm:mr-auto">
          Leads{' '}
          {data && <span className="text-base font-semibold text-ink-muted">({data.pagination.total})</span>}
        </h2>

        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <Input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Buscar por nome ou e-mail"
            aria-label="Buscar por nome ou e-mail"
            className="h-10 pl-10 text-sm"
          />
        </div>

        <select
          value={filters.band}
          onChange={(e) => onChange({ band: e.target.value as BandKey | '', page: 1 })}
          aria-label="Filtrar por faixa"
          className="h-10 rounded-xl border border-line bg-white px-3 text-sm font-medium focus:border-ink focus:outline-none focus:ring-2 focus:ring-marker"
        >
          <option value="">Todas as faixas</option>
          {BANDS.map((b) => (
            <option key={b.key} value={b.key}>
              {b.label} ({b.min}–{b.max})
            </option>
          ))}
        </select>

        <Button variant="outline" size="sm" className="h-10" onClick={exportCsv} loading={exporting}>
          {!exporting && <Download className="h-4 w-4" />} Exportar CSV
        </Button>
      </div>

      {/* Conteúdo */}
      {isError ? (
        <ErrorState message={(error as Error).message} onRetry={() => refetch()} />
      ) : isPending ? (
        <div className="space-y-2 p-5">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </div>
      ) : data.data.length === 0 ? (
        <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
          <Inbox className="h-8 w-8 text-ink-muted" />
          <p className="font-semibold">{hasFilters ? 'Nenhum lead encontrado com esses filtros.' : 'Nenhum lead ainda.'}</p>
          {hasFilters ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchInput('');
                onChange({ search: '', band: '', page: 1 });
              }}
            >
              <X className="h-4 w-4" /> Limpar filtros
            </Button>
          ) : (
            <p className="text-sm text-ink-muted">Assim que alguém concluir o quiz, aparece aqui.</p>
          )}
        </div>
      ) : (
        <div className={cn('transition-opacity', isFetching && 'opacity-60')}>
          {/* Desktop: tabela */}
          <table className="hidden w-full text-left text-sm md:table">
            <thead className="bg-paper text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th className="px-5 py-3 font-semibold">Nome</th>
                <th className="px-5 py-3 font-semibold">Contato</th>
                <th className="px-5 py-3 text-right font-semibold">Pontos</th>
                <th className="px-5 py-3 font-semibold">Faixa</th>
                <th className="px-5 py-3 font-semibold">Cadastro</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.data.map((lead) => (
                <tr
                  key={lead.id}
                  onClick={() => onOpenLead(lead.id)}
                  className="cursor-pointer transition-colors hover:bg-marker-soft/40"
                >
                  <td className="px-5 py-3.5 font-semibold">
                    <button type="button" className="text-left hover:underline" onClick={() => onOpenLead(lead.id)}>
                      {lead.name}
                    </button>
                  </td>
                  <td className="px-5 py-3.5">
                    <div>{lead.email}</div>
                    <div className="text-ink-muted">{formatPhone(lead.phone)}</div>
                  </td>
                  <td className="px-5 py-3.5 text-right font-display text-base font-extrabold tabular-nums">
                    {lead.score}
                  </td>
                  <td className="px-5 py-3.5">
                    <BandBadge band={lead.band} />
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-ink-soft">{formatDateTime(lead.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Celular: cartões */}
          <ul className="divide-y divide-line md:hidden">
            {data.data.map((lead) => (
              <li key={lead.id}>
                <button
                  type="button"
                  onClick={() => onOpenLead(lead.id)}
                  className="flex w-full items-center gap-4 px-4 py-4 text-left active:bg-marker-soft/40"
                >
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-ink font-display text-lg font-extrabold text-white">
                    {lead.score}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{lead.name}</span>
                    <span className="block truncate text-sm text-ink-soft">{lead.email}</span>
                    <span className="mt-1 flex items-center gap-2 text-xs text-ink-muted">
                      <BandBadge band={lead.band} /> {formatDateTime(lead.createdAt)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {/* Paginação */}
          {data.pagination.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-line px-5 py-3 text-sm">
              <span className="text-ink-soft">
                Página {data.pagination.page} de {data.pagination.totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={filters.page <= 1}
                  onClick={() => onChange({ page: filters.page - 1 })}
                  aria-label="Página anterior"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={filters.page >= data.pagination.totalPages}
                  onClick={() => onChange({ page: filters.page + 1 })}
                  aria-label="Próxima página"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

export function parseBand(value: string | null): BandKey | '' {
  return value && (BAND_KEYS as readonly string[]).includes(value) ? (value as BandKey) : '';
}
