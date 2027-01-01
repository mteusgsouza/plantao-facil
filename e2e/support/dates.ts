const WEEKDAY = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'] as const;

/** Hoje (meia-noite UTC com a data de São Paulo): só serve para somar dias e ler dia da semana. */
function todaySp(): Date {
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date()).split('-');
  return new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
}

/** Dia `n` dias depois de hoje em São Paulo, `yyyy-MM-dd` (para campos de data). */
export const spDay = (n: number) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(Date.now() + n * 86_400_000));

/**
 * Terça ou quinta de 8 a 14 dias à frente. Nesses dias só Ana e Carla trabalham (Bruno está de folga), então o diurno
 * fica com 2 de 3 e Bruno pode ser convocado para extra. Não usa a primeira semana: o fluxo 2 dá a Bruno o primeiro
 * plantão de terça/quinta da Carla (troca), e ele não pode ser convocado num dia em que já está escalado.
 */
export function nextBrunoOffDay(): { iso: string; label: string } {
  const day = todaySp();
  day.setUTCDate(day.getUTCDate() + 7);
  for (let i = 1; i <= 7; i++) {
    day.setUTCDate(day.getUTCDate() + 1);
    if ([2, 4].includes(day.getUTCDay())) break;
  }
  const iso = day.toISOString().slice(0, 10);
  const [, mm, dd] = iso.split('-');
  return { iso, label: `${WEEKDAY[day.getUTCDay()]}, ${dd}/${mm}` };
}
