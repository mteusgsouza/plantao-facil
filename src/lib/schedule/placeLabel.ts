/** Onde fica um plantão: num grupo de equipe ou numa escala pessoal (P-09). */
export interface Place {
  name: string;
  personal?: boolean;
}

/**
 * "no grupo UTI", "nos grupos UTI e PS", "na escala pessoal Hospital X", "nas escalas pessoais A e B" ou, misturando
 * os dois, "em UTI e Hospital X". Sem nenhum nome: "em outro grupo".
 */
export function whereLabel(places: Place[]): string {
  const named = places.filter((p) => p.name);
  const names = [...new Set(named.map((p) => p.name))];
  if (names.length === 0) return 'em outro grupo';
  const list = names.join(' e ');
  const one = names.length === 1;
  if (named.every((p) => !p.personal)) return `${one ? 'no grupo ' : 'nos grupos '}${list}`;
  if (named.every((p) => p.personal)) return `${one ? 'na escala pessoal ' : 'nas escalas pessoais '}${list}`;
  return `em ${list}`;
}
