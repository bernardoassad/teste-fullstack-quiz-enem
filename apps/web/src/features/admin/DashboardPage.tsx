import { LogOut } from 'lucide-react';
import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Logo } from '@/components/Logo';
import { Button } from '@/components/ui/button';
import { useAuth, useMe } from '@/lib/auth';
import type { LeadFilters } from './hooks';
import { LeadDetailSheet } from './LeadDetailSheet';
import { LeadsSection, parseBand } from './LeadsSection';
import { StatsSection } from './StatsSection';

/**
 * Filtros, página e lead aberto ficam na URL (?search=&band=&page=&lead=):
 * dá para dar F5, voltar no navegador ou mandar o link para um colega.
 */
export function DashboardPage() {
  const { signOut } = useAuth();
  const { data: me } = useMe();
  const [params, setParams] = useSearchParams();

  const filters: LeadFilters = {
    search: params.get('search') ?? '',
    band: parseBand(params.get('band')),
    page: Math.max(1, Number(params.get('page')) || 1),
  };
  const openLeadId = params.get('lead');

  const updateParams = useCallback(
    (patch: Record<string, string | number | null>) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(patch)) {
            if (value === null || value === '' || (key === 'page' && value === 1)) next.delete(key);
            else next.set(key, String(value));
          }
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-line bg-paper/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3">
          <Logo />
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-ink-soft sm:inline">{me?.name}</span>
            <Button variant="ghost" size="sm" onClick={signOut}>
              <LogOut className="h-4 w-4" /> Sair
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-5 py-6 sm:py-8">
        <div>
          <h1 className="font-display text-3xl font-extrabold">Leads do quiz</h1>
          <p className="text-ink-soft">Acompanhe quem fez o diagnóstico e em que faixa está.</p>
        </div>

        <StatsSection />

        <LeadsSection filters={filters} onChange={updateParams} onOpenLead={(id) => updateParams({ lead: id })} />
      </main>

      <LeadDetailSheet leadId={openLeadId} onClose={() => updateParams({ lead: null })} />
    </div>
  );
}
