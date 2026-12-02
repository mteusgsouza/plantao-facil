/** Ambiente local de desenvolvimento (`next dev`). O Next troca `NODE_ENV` na compilação: `next build`/Vercel = produção. */
export const isLocalDev = process.env.NODE_ENV !== 'production';
