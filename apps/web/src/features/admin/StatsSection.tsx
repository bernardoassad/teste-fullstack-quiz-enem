import { CalendarDays, Gauge, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { getBandByKey } from '@quiz/shared';
import { Card, Skeleton } from '@/components/ui/misc';
import { BAND_STYLE } from '@/lib/bands';
import { formatDay } from '@/lib/utils';
import { useStats } from './hooks';

export function StatsSection() {
  const { data, isPending, isError } = useStats();

  if (isError) return null; // a tabela abaixo já mostra o erro; o dashboard é complementar

  if (isPending) {
    return (
      <div className="grid gap-4 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-24 rounded-2xl" />
        ))}
        <Skeleton className="h-64 rounded-2xl md:col-span-2" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  const today = data.byDay.at(-1)?.count ?? 0;
  const lastWeek = data.byDay.slice(-7).reduce((sum, d) => sum + d.count, 0);
  const byDay = data.byDay.map((d) => ({ ...d, label: formatDay(d.date) }));
  const maxBand = Math.max(1, ...data.byBand.map((b) => b.count));

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Kpi icon={<Users className="h-5 w-5" />} label="Leads capturados" value={data.total} />
      <Kpi icon={<CalendarDays className="h-5 w-5" />} label="Hoje" value={today} hint={`${lastWeek} nos últimos 7 dias`} />
      <Kpi icon={<Gauge className="h-5 w-5" />} label="Pontuação média" value={data.averageScore} hint="de 100" />

      <Card className="p-5 md:col-span-2">
        <h3 className="font-display font-extrabold">Leads por dia</h3>
        <p className="text-sm text-ink-muted">Últimos 14 dias</p>
        <div className="mt-4 h-48">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byDay} margin={{ top: 4, right: 4, bottom: 0, left: -28 }}>
              <CartesianGrid vertical={false} stroke="#E4E1D8" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} interval="preserveStartEnd" />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={11} />
              <Tooltip
                cursor={{ fill: 'rgba(20,22,31,0.05)' }}
                formatter={(value: number) => [value, 'Leads']}
                labelFormatter={(label: string) => `Dia ${label}`}
                contentStyle={{ borderRadius: 12, border: '1px solid #E4E1D8' }}
              />
              <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={28}>
                {byDay.map((d, i) => (
                  <Cell key={d.date} fill={i === byDay.length - 1 ? '#14161F' : '#F5C800'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card className="p-5">
        <h3 className="font-display font-extrabold">Distribuição por faixa</h3>
        <p className="text-sm text-ink-muted">Todos os leads</p>
        <ul className="mt-5 space-y-4">
          {data.byBand.map(({ band, count }) => {
            const pct = data.total ? Math.round((count / data.total) * 100) : 0;
            return (
              <li key={band}>
                <div className="mb-1.5 flex items-baseline justify-between text-sm">
                  <span className="font-semibold">{getBandByKey(band).label}</span>
                  <span className="tabular-nums text-ink-soft">
                    {count} <span className="text-ink-muted">({pct}%)</span>
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-ink/[0.06]">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{ width: `${(count / maxBand) * 100}%`, backgroundColor: BAND_STYLE[band].color }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}

function Kpi({ icon, label, value, hint }: { icon: ReactNode; label: string; value: number; hint?: string }) {
  return (
    <Card className="flex items-center gap-4 p-5">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-marker-soft text-ink">{icon}</span>
      <div>
        <p className="text-sm font-medium text-ink-soft">{label}</p>
        <p className="font-display text-3xl font-extrabold tabular-nums leading-tight">{value}</p>
        {hint && <p className="text-xs text-ink-muted">{hint}</p>}
      </div>
    </Card>
  );
}
