/**
 * Gera CSV pronto para abrir no Excel em português:
 * - separador ";" (o Excel pt-BR usa vírgula como decimal)
 * - BOM UTF-8 no início (senão o Excel estraga os acentos)
 * - proteção contra "CSV injection": célula começando com = + - @ vira texto
 */
const FORMULA_START = /^[=+\-@\t\r]/;

export function toCsvCell(value: unknown): string {
  let text = value === null || value === undefined ? '' : String(value);
  if (FORMULA_START.test(text)) text = `'${text}`;
  if (/[";\n\r]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers, ...rows].map((row) => row.map(toCsvCell).join(';'));
  return `﻿${lines.join('\r\n')}`;
}
