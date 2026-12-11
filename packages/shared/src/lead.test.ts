import { describe, expect, it } from 'vitest';
import { leadContactSchema, submitLeadSchema } from './lead';
import { formatPhone, isValidBrazilianPhone, normalizePhone } from './phone';

const valid = { name: 'Maria Silva', email: 'maria@email.com', phone: '(11) 98765-4321' };

describe('telefone', () => {
  it.each([
    '(11) 98765-4321', // celular com máscara
    '11987654321', // celular sem máscara
    '+55 11 98765-4321', // com código do país
    '(21) 3456-7890', // fixo
    '011 98765-4321', // com 0 antes do DDD
  ])('aceita %s', (phone) => {
    expect(isValidBrazilianPhone(phone)).toBe(true);
  });

  it.each([
    ['98765-4321', 'sem DDD'],
    ['(00) 98765-4321', 'DDD inexistente'],
    ['(20) 98765-4321', 'DDD inexistente (20)'],
    ['(11) 88765-4321', 'celular de 11 dígitos sem o 9'],
    ['(11) 9876-543', 'curto demais'],
    ['(11) 1234-5678', 'fixo começando com 1'],
    ['abc', 'texto'],
  ])('rejeita %s (%s)', (phone) => {
    expect(isValidBrazilianPhone(phone)).toBe(false);
  });

  it('normaliza para só dígitos, sem +55', () => {
    expect(normalizePhone('+55 (11) 98765-4321')).toBe('11987654321');
  });

  it('formata para exibição', () => {
    expect(formatPhone('11987654321')).toBe('(11) 98765-4321');
    expect(formatPhone('2134567890')).toBe('(21) 3456-7890');
  });
});

describe('leadContactSchema', () => {
  it('aceita um lead válido e normaliza e-mail e telefone', () => {
    const result = leadContactSchema.parse({ ...valid, email: '  Maria@Email.COM ' });
    expect(result).toEqual({ name: 'Maria Silva', email: 'maria@email.com', phone: '11987654321' });
  });

  it('remove espaços do nome antes de contar os caracteres', () => {
    expect(leadContactSchema.safeParse({ ...valid, name: '  Al  ' }).success).toBe(false);
  });

  it.each([
    ['name', 'Jo', 'pelo menos 3 caracteres'],
    ['name', 'João123', 'apenas letras'],
    ['email', 'maria@', 'e-mail válido'],
    ['email', 'maria.com', 'e-mail válido'],
    ['phone', '987654321', 'DDD'],
  ])('rejeita %s = "%s"', (field, value, message) => {
    const result = leadContactSchema.safeParse({ ...valid, [field]: value });
    expect(result.success).toBe(false);
    if (!result.success) {
      const errors = result.error.flatten().fieldErrors as Record<string, string[]>;
      expect(errors[field]?.[0]).toContain(message);
    }
  });

  it('aceita nomes com acento, apóstrofo e hífen', () => {
    expect(leadContactSchema.safeParse({ ...valid, name: "Ana-Lúcia D'Ávila" }).success).toBe(true);
  });

  it('exige todos os campos', () => {
    const result = leadContactSchema.safeParse({});
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(Object.keys(result.error.flatten().fieldErrors).sort()).toEqual(['email', 'name', 'phone']);
    }
  });
});

describe('submitLeadSchema', () => {
  it('exige ao menos uma resposta', () => {
    expect(submitLeadSchema.safeParse({ ...valid, answers: [] }).success).toBe(false);
  });

  it('rejeita ids que não são inteiros positivos', () => {
    const result = submitLeadSchema.safeParse({ ...valid, answers: [{ questionId: -1, optionId: 1.5 }] });
    expect(result.success).toBe(false);
  });
});
