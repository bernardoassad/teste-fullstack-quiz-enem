import { describe, expect, it } from 'vitest';
import { BANDS, getBandForScore } from './bands';

describe('getBandForScore', () => {
  it.each([
    [0, 'PONTO_DE_PARTIDA'],
    [30, 'PONTO_DE_PARTIDA'],
    [31, 'EM_CONSTRUCAO'],
    [55, 'EM_CONSTRUCAO'],
    [56, 'BOM_CAMINHO'],
    [80, 'BOM_CAMINHO'],
    [81, 'RETA_FINAL'],
    [100, 'RETA_FINAL'],
  ])('pontuação %i cai na faixa %s (testando as bordas)', (score, expected) => {
    expect(getBandForScore(score).key).toBe(expected);
  });

  it('cobre todos os inteiros de 0 a 100 sem buracos nem sobreposição', () => {
    for (let score = 0; score <= 100; score++) {
      const matches = BANDS.filter((b) => score >= b.min && score <= b.max);
      expect(matches).toHaveLength(1);
    }
  });

  it.each([-1, 101, 50.5, Number.NaN])('rejeita pontuação inválida (%s)', (score) => {
    expect(() => getBandForScore(score)).toThrow(RangeError);
  });
});
