import type { BandKey } from '@quiz/shared';

/** Visual de cada faixa (os textos vêm do pacote compartilhado). */
export const BAND_STYLE: Record<BandKey, { color: string; badge: string; emoji: string }> = {
  PONTO_DE_PARTIDA: { color: '#E8634F', badge: 'bg-band-start/10 text-band-start ring-band-start/25', emoji: '🌱' },
  EM_CONSTRUCAO: { color: '#E89A1E', badge: 'bg-band-building/10 text-[#B87410] ring-band-building/30', emoji: '🧱' },
  BOM_CAMINHO: { color: '#139A6A', badge: 'bg-band-good/10 text-band-good ring-band-good/25', emoji: '🧭' },
  RETA_FINAL: { color: '#4656CF', badge: 'bg-band-final/10 text-band-final ring-band-final/25', emoji: '🏁' },
};
