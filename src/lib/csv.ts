/** Escapa uma célula CSV (aspas quando há `;`, `,`, `"` ou quebra de linha). */
export const csvCell = (v: string | number) => {
  const s = String(v);
  return /[;"\n,]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV com ponto e vírgula + BOM (abre corretamente no Excel em pt-BR); linhas separadas por CRLF. */
export function toCsv(rows: (string | number)[][]): string {
  return '﻿' + rows.map((l) => l.map(csvCell).join(';')).join('\r\n');
}
