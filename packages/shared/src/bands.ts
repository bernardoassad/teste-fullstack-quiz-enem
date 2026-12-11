/**
 * Faixas de diagnóstico. Fonte única da verdade: o backend usa para classificar
 * o lead e o frontend usa para rótulos, cores e o filtro do admin.
 */
export const BAND_KEYS = ['PONTO_DE_PARTIDA', 'EM_CONSTRUCAO', 'BOM_CAMINHO', 'RETA_FINAL'] as const;

export type BandKey = (typeof BAND_KEYS)[number];

export interface Band {
  key: BandKey;
  label: string;
  min: number;
  max: number;
  message: string;
}

export const BANDS: readonly Band[] = [
  {
    key: 'PONTO_DE_PARTIDA',
    label: 'Ponto de partida',
    min: 0,
    max: 30,
    message: 'Você está começando. Uma rotina estruturada faz a maior diferença agora.',
  },
  {
    key: 'EM_CONSTRUCAO',
    label: 'Em construção',
    min: 31,
    max: 55,
    message: 'Você já tem base, mas falta consistência para chegar na nota de corte.',
  },
  {
    key: 'BOM_CAMINHO',
    label: 'Bom caminho',
    min: 56,
    max: 80,
    message: 'Sua preparação está sólida. O ganho agora vem de ajuste fino.',
  },
  {
    key: 'RETA_FINAL',
    label: 'Reta final',
    min: 81,
    max: 100,
    message: 'Você está muito bem posicionado. O foco é manter o ritmo e não perder pontos bobos.',
  },
] as const;

/** Retorna a faixa de uma pontuação inteira entre 0 e 100. */
export function getBandForScore(score: number): Band {
  if (!Number.isInteger(score) || score < 0 || score > 100) {
    throw new RangeError(`Pontuação inválida: ${score}. Esperado inteiro entre 0 e 100.`);
  }
  // As faixas cobrem 0–100 sem buracos, então sempre há uma.
  return BANDS.find((band) => score >= band.min && score <= band.max)!;
}

export function getBandByKey(key: BandKey): Band {
  return BANDS.find((band) => band.key === key)!;
}
