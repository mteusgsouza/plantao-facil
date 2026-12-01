import { describe, expect, it } from 'vitest';
import { csvCell, toCsv } from './csv';

describe('csv', () => {
  it('escapa células com separadores, aspas e quebras de linha', () => {
    expect(csvCell('abc')).toBe('abc');
    expect(csvCell(12)).toBe('12');
    expect(csvCell('a;b')).toBe('"a;b"');
    expect(csvCell('diz "oi"')).toBe('"diz ""oi"""');
    expect(csvCell('a\nb')).toBe('"a\nb"');
  });

  it('gera linhas com ; e CRLF precedidas de BOM', () => {
    expect(
      toCsv([
        ['Nome', 'Horas'],
        ['Ana; B', 12],
      ]),
    ).toBe('﻿Nome;Horas\r\n"Ana; B";12');
  });
});
