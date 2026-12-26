import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { ALL_MINIGAMES, localizeMinigame, type UnoCard } from '../../src/data/minigames';
import { buildGrid } from '../../src/components/minigames/CrucipuzzleGame';

const FULL_ALPHA = new Set('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''));
const VALID_CHARS = new Set(['giovanni', 'elvira', 'roberto', 'angelo', 'salvatore', 'marco', 'humberto']);

function canSolveUno(top: UnoCard, hand: UnoCard[], need: number): boolean {
  if (need <= 0) return true;
  for (let i = 0; i < hand.length; i++) {
    const card = hand[i];
    if (card.color === top.color || card.value === top.value) {
      if (canSolveUno(card, hand.filter((_, j) => j !== i), need - 1)) {
        return true;
      }
    }
  }
  return false;
}

describe('Integrità completa dei 48 mini-game (IT + EN-US)', () => {
  const all = Object.values(ALL_MINIGAMES);

  it('contiene esattamente 48 mini-game', () => {
    expect(all.length).toBe(48);
  });

  for (const lang of ['it', 'en'] as const) {
    it(`valida tutti i puzzle e la risolvibilità in lingua ${lang.toUpperCase()}`, () => {
      for (const raw of all) {
        const m = localizeMinigame(raw, lang);

        if (m.type === 'impiccato') {
          for (const lvl of ['basic', 'medium', 'advanced'] as const) {
            const word = m.words[lvl].word.toUpperCase();
            for (const ch of word) {
              if (ch === ' ') continue;
              expect(FULL_ALPHA.has(ch), `${m.id} ${lang} ${lvl}: '${ch}' in '${word}' mancante sulla tastiera`).toBe(true);
            }
          }
        } else if (m.type === 'crucipuzzle') {
          const filler = lang === 'en' ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' : 'ABCDEFGHILMNOPRSTUVZ';
          for (const lvl of ['basic', 'medium', 'advanced'] as const) {
            const cfg = m.words[lvl];
            const { grid, wordCoords } = buildGrid(cfg.size, cfg.list, m.seed + lvl.length * 13, filler);
            for (const w of cfg.list) {
              expect(w.length, `${m.id} ${lang} ${lvl}: '${w}' troppo lunga per griglia ${cfg.size}`).toBeLessThanOrEqual(cfg.size);
              const coords = wordCoords[w];
              expect(coords, `${m.id} ${lang} ${lvl}: '${w}' non piazzata`).toBeDefined();
              const read = coords.map((k) => {
                const [r, c] = k.split('-').map(Number);
                return grid[r][c];
              }).join('');
              expect(read, `${m.id} ${lang} ${lvl}: '${w}' corrotta in griglia (${read})`).toBe(w);
            }
          }
        } else if (m.type === 'sudoku') {
          const sol = m.solution;
          for (let i = 0; i < 4; i++) {
            expect(new Set(sol[i]).size, `${m.id} row ${i}`).toBe(4);
            expect(new Set([sol[0][i], sol[1][i], sol[2][i], sol[3][i]]).size, `${m.id} col ${i}`).toBe(4);
          }
          for (const br of [0, 2]) {
            for (const bc of [0, 2]) {
              const box = [sol[br][bc], sol[br][bc + 1], sol[br + 1][bc], sol[br + 1][bc + 1]];
              expect(new Set(box).size, `${m.id} box ${br},${bc}`).toBe(4);
            }
          }
        } else if (m.type === 'uno') {
          for (const lvl of ['basic', 'medium', 'advanced'] as const) {
            expect(
              canSolveUno(m.topCard, m.hand, m.needPlays[lvl]),
              `${m.id} ${lang} ${lvl}: irrisolvibile per needPlays=${m.needPlays[lvl]}`,
            ).toBe(true);
          }
        } else if (m.type === 'puzzle') {
          const assetPath = path.resolve(process.cwd(), 'public', 'assets', m.image);
          expect(fs.existsSync(assetPath), `${m.id}: asset mancante ${assetPath}`).toBe(true);
        } else if (m.type === 'trova_differenza') {
          expect(m.items.length, `${m.id}: meno di 4 differenze`).toBeGreaterThanOrEqual(4);
          for (const it of m.items) {
            expect(it.x, `${m.id} ${it.id} x`).toBeGreaterThanOrEqual(10);
            expect(it.x, `${m.id} ${it.id} x`).toBeLessThanOrEqual(90);
            expect(it.y, `${m.id} ${it.id} y`).toBeGreaterThanOrEqual(14);
            expect(it.y, `${m.id} ${it.id} y`).toBeLessThanOrEqual(88);
          }
        } else if (m.type === 'indovina_chi') {
          expect(VALID_CHARS.has(m.answer), `${m.id}: risposta non valida ${m.answer}`).toBe(true);
          for (const lvl of ['basic', 'medium', 'advanced'] as const) {
            expect(m.clues[lvl].length, `${m.id} ${lang} ${lvl} clues`).toBeGreaterThan(0);
          }
        } else if (m.type === 'sequenza') {
          for (const lvl of ['basic', 'medium', 'advanced'] as const) {
            const items = m.items[lvl];
            expect(new Set(items).size, `${m.id} ${lang} ${lvl} duplicati`).toBe(items.length);
            expect(items.length, `${m.id} ${lang} ${lvl} length`).toBeGreaterThanOrEqual(2);
          }
        }
      }
    });
  }
});
