import { describe, expect, it } from 'vitest';
import {
  GROUP_COLORS,
  GROUP_COLOR_LABEL,
  KIND_LABEL,
  KIND_TONE,
  LEVEL_LABEL,
  LEVEL_TONE,
  PERIOD_LABEL,
  PERIOD_TONE,
  STATUS_LABEL,
  STATUS_TONE,
  TONES,
  groupColorVars,
  type Tone,
} from './colors';

describe('ui/colors', () => {
  it('cada tom tem classes coerentes com o nome', () => {
    for (const [name, c] of Object.entries(TONES)) {
      expect(c.soft).toBe(`tone-${name}`);
      expect(c.solid).toBe(`tone-${name}-solid`);
      expect(c.text).toBe(`text-${name}-fg`);
      expect(c.bg).toBe(`bg-${name}-soft`);
      expect(c.border).toBe(`border-${name}-border`);
      expect(c.dot).toBe(`bg-${name}`);
    }
  });
  it('mapas de tom apontam para tons existentes', () => {
    const all: (Tone | undefined)[] = [
      ...Object.values(PERIOD_TONE),
      ...Object.values(LEVEL_TONE),
      ...Object.values(KIND_TONE),
      ...Object.values(STATUS_TONE),
    ];
    for (const t of all) if (t) expect(TONES[t]).toBeDefined();
  });
  it('rótulos em pt-BR', () => {
    expect(PERIOD_LABEL.night).toBe('Noturno');
    expect(STATUS_LABEL.medical_leave).toBe('Atestado');
    expect(KIND_LABEL.extra).toBe('Extra');
    expect(LEVEL_LABEL.critical).toBe('Crítico');
  });
  it('cores de grupo têm rótulo e variáveis CSS', () => {
    for (const c of GROUP_COLORS) expect(GROUP_COLOR_LABEL[c]).toBeTruthy();
    expect(groupColorVars('teal')).toEqual({
      strong: 'var(--grp-teal)',
      soft: 'var(--grp-teal-soft)',
      fg: 'var(--grp-teal-fg)',
    });
  });
});
