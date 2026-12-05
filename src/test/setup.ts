import { setClock } from '@/lib/clock';
import { SEED_NOW } from '@/lib/mock/seed';

// Todo teste começa com o relógio central em SEED_NOW (2026-12-01 09:00); quem precisa de outra data usa `setClock`.
setClock(SEED_NOW);
