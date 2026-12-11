import { Mail, MessageCircle, Phone } from 'lucide-react';
import { formatPhone } from '@quiz/shared';
import { ErrorState } from '@/components/ErrorState';
import { BandBadge, Skeleton } from '@/components/ui/misc';
import { Sheet } from '@/components/ui/sheet';
import { BAND_STYLE } from '@/lib/bands';
import { formatDateTime } from '@/lib/utils';
import { useLead } from './hooks';

export function LeadDetailSheet({ leadId, onClose }: { leadId: string | null; onClose: () => void }) {
  const { data: lead, isPending, isError, refetch } = useLead(leadId);

  return (
    <Sheet
      open={!!leadId}
      onOpenChange={(open) => !open && onClose()}
      title={lead?.name ?? 'Carregando…'}
      description={lead ? `Cadastrado em ${formatDateTime(lead.createdAt)}` : undefined}
    >
      {isError ? (
        <ErrorState message="Não foi possível abrir este lead." onRetry={() => refetch()} />
      ) : isPending || !lead ? (
        <div className="space-y-3">
          <Skeleton className="h-28 rounded-2xl" />
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Resumo */}
          <div className="flex items-center gap-5 rounded-2xl border border-line bg-white p-5">
            <div
              className="grid h-20 w-20 shrink-0 place-items-center rounded-full border-[6px] font-display text-2xl font-extrabold tabular-nums"
              style={{ borderColor: BAND_STYLE[lead.band].color }}
            >
              {lead.score}
            </div>
            <div className="min-w-0 space-y-1.5">
              <BandBadge band={lead.band} />
              <p className="text-sm text-ink-soft">
                {lead.attempts > 1
                  ? `Fez o quiz ${lead.attempts} vezes · última em ${formatDateTime(lead.updatedAt)}`
                  : 'Fez o quiz 1 vez'}
              </p>
            </div>
          </div>

          {/* Contato com ações rápidas para o time comercial */}
          <div className="grid gap-2 text-sm">
            <a href={`mailto:${lead.email}`} className="flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-ink/5">
              <Mail className="h-4 w-4 text-ink-muted" /> {lead.email}
            </a>
            <a href={`tel:+55${lead.phone}`} className="flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-ink/5">
              <Phone className="h-4 w-4 text-ink-muted" /> {formatPhone(lead.phone)}
            </a>
            <a
              href={`https://wa.me/55${lead.phone}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-3 rounded-xl px-3 py-2 font-semibold text-band-good hover:bg-band-good/10"
            >
              <MessageCircle className="h-4 w-4" /> Chamar no WhatsApp
            </a>
          </div>

          {/* Todas as respostas */}
          <div>
            <h3 className="mb-3 font-display text-lg font-extrabold">Respostas</h3>
            <ol className="space-y-2">
              {lead.answers.map((a) => (
                <li key={a.questionId} className="rounded-xl border border-line bg-white p-4">
                  <p className="text-sm text-ink-soft">
                    <span className="font-semibold text-ink">{a.position}.</span> {a.question}
                  </p>
                  <div className="mt-1.5 flex items-start justify-between gap-3">
                    <p className="font-semibold">{a.option}</p>
                    <span
                      className="shrink-0 rounded-md bg-ink/5 px-2 py-0.5 text-xs font-bold tabular-nums text-ink-soft"
                      title="Pontos desta resposta"
                    >
                      +{a.weight}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </Sheet>
  );
}
