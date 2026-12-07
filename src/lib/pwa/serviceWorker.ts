/**
 * URL com que o service worker é registrado. Em produção leva `?offline=1`, que liga o cache de assets e a página
 * offline (A-05); em desenvolvimento fica só o push, para o cache não esconder os chunks do `next dev`.
 */
export const serviceWorkerUrl = (production: boolean): string => (production ? '/sw.js?offline=1' : '/sw.js');
