#!/usr/bin/env node
/**
 * Validates the bilingual quiz bank (IT + EN-US) under content/quiz/*.json
 * (merging content/quiz/en/*.json when text_en/options_en are not inline) and generates:
 * - convex/quizBank.ts (all validated bilingual questions embedded for Convex)
 * - docs/BANCA_QUIZ.md
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const quizDir = resolve(root, 'content/quiz');
const enDir = resolve(quizDir, 'en');

const THEMES = [
  'cartoni_80_90',
  'sigle_tv',
  'cantanti_usa',
  'cuccarini_parisi_carra',
  'friends',
  'glee',
  'modern_family',
  'star_trek',
  'big_bang_theory',
  'classici_napoletani',
  'cocktail_alcolici',
  'cucina_italiana',
  'cucina_cubana',
  'musical',
  'citta_usa',
  'storia_arte',
  'harry_potter',
  'barbie',
  'logica',
  'matematica',
  'grammatica',
  'fantozzi',
  'cartoni_tristi',
];

const THEME_LABELS = {
  cartoni_80_90: 'Cartoni animati anni 80-90',
  sigle_tv: 'Sigle TV',
  cantanti_usa: 'Cantanti femminili americane',
  cuccarini_parisi_carra: 'Lorella Cuccarini / Heather Parisi / Raffaella Carrà',
  friends: 'Friends',
  glee: 'Glee',
  modern_family: 'Modern Family',
  star_trek: 'Star Trek',
  big_bang_theory: 'The Big Bang Theory',
  classici_napoletani: 'Classici Napoletani',
  cocktail_alcolici: 'Cocktail e Alcolici',
  cucina_italiana: 'Cucina Italiana',
  cucina_cubana: 'Cucina Cubana',
  musical: 'Musical',
  citta_usa: 'Città USA',
  storia_arte: "Storia dell'arte",
  harry_potter: 'Harry Potter',
  barbie: 'Barbie',
  logica: 'Logica',
  matematica: 'Matematica',
  grammatica: 'Grammatica',
  fantozzi: 'Fantozzi',
  cartoni_tristi: 'Cartoni Tristi',
};

const VALID_LEVELS = new Set(['basic', 'medium', 'advanced', 'extreme']);
const errors = [];
const allQuestions = [];
const seenIds = new Set();
const seenTexts = new Set();

function validateFile(filename, expectedTheme, isExtreme = false) {
  const fullPath = resolve(quizDir, filename);
  if (!existsSync(fullPath)) {
    errors.push(`File mancante: ${filename}`);
    return;
  }
  let data;
  try {
    data = JSON.parse(readFileSync(fullPath, 'utf8'));
  } catch (e) {
    errors.push(`JSON invalido in ${filename}: ${e.message}`);
    return;
  }
  if (!Array.isArray(data)) {
    errors.push(`${filename} deve essere un array JSON`);
    return;
  }

  let enMap = {};
  const enPath = resolve(enDir, filename);
  if (existsSync(enPath)) {
    try {
      enMap = JSON.parse(readFileSync(enPath, 'utf8'));
    } catch (e) {
      errors.push(`JSON EN invalido in en/${filename}: ${e.message}`);
      return;
    }
  }

  const counts = { basic: 0, medium: 0, advanced: 0, extreme: 0 };

  for (const [idx, q] of data.entries()) {
    const loc = `${filename}[${idx}] (${q?.id ?? 'no-id'})`;
    if (!q || typeof q !== 'object') {
      errors.push(`${loc}: voce non valida`);
      continue;
    }
    if (!q.id || typeof q.id !== 'string') errors.push(`${loc}: id mancante`);
    else if (seenIds.has(q.id)) errors.push(`${loc}: id duplicato ${q.id}`);
    else seenIds.add(q.id);

    if (!isExtreme && q.theme !== expectedTheme) {
      errors.push(`${loc}: theme '${q.theme}' diverso da '${expectedTheme}'`);
    }
    if (isExtreme && !THEMES.includes(q.theme)) {
      errors.push(`${loc}: theme extreme non valido '${q.theme}'`);
    }
    if (!VALID_LEVELS.has(q.level)) {
      errors.push(`${loc}: level non valido '${q.level}'`);
    } else {
      counts[q.level] += 1;
      if (isExtreme && q.level !== 'extreme') {
        errors.push(`${loc}: extreme.json deve avere solo level='extreme'`);
      }
      if (!isExtreme && q.level === 'extreme') {
        errors.push(`${loc}: level 'extreme' consentito solo in extreme.json`);
      }
    }

    if (typeof q.text !== 'string' || q.text.trim().length < 10) {
      errors.push(`${loc}: testo IT troppo corto o mancante`);
    } else {
      if (q.text.length > 140) errors.push(`${loc}: testo IT > 140 caratteri (${q.text.length})`);
      const norm = q.text.trim().toLowerCase();
      if (seenTexts.has(norm)) errors.push(`${loc}: domanda IT duplicata`);
      seenTexts.add(norm);
    }

    if (!Array.isArray(q.options) || q.options.length !== 4) {
      errors.push(`${loc}: options IT deve avere esattamente 4 voci`);
    } else {
      const optSet = new Set();
      for (const opt of q.options) {
        if (typeof opt !== 'string' || opt.trim().length === 0) {
          errors.push(`${loc}: opzione IT vuota`);
        } else {
          if (opt.length > 68) errors.push(`${loc}: opzione IT > 68 caratteri ("${opt}")`);
          const lo = opt.trim().toLowerCase();
          if (optSet.has(lo)) errors.push(`${loc}: opzione IT duplicata ("${opt}")`);
          optSet.add(lo);
        }
      }
    }

    const overlay = enMap[q.id] ?? {};
    const textEn = String(q.text_en ?? overlay.text_en ?? '').trim();
    const optsEn = q.options_en ?? overlay.options_en;

    if (textEn.length < 10) {
      errors.push(`${loc}: text_en mancante o troppo corto`);
    } else if (textEn.length > 150) {
      errors.push(`${loc}: text_en > 150 caratteri (${textEn.length})`);
    }

    if (!Array.isArray(optsEn) || optsEn.length !== 4) {
      errors.push(`${loc}: options_en deve avere esattamente 4 voci`);
    } else {
      const enSet = new Set();
      for (const opt of optsEn) {
        if (typeof opt !== 'string' || opt.trim().length === 0) {
          errors.push(`${loc}: opzione EN vuota`);
        } else {
          if (opt.length > 52) errors.push(`${loc}: opzione EN > 52 caratteri ("${opt}")`);
          const lo = opt.trim().toLowerCase();
          if (enSet.has(lo)) errors.push(`${loc}: opzione EN duplicata ("${opt}")`);
          enSet.add(lo);
        }
      }
    }

    if (!Number.isInteger(q.correct) || q.correct < 0 || q.correct > 3) {
      errors.push(`${loc}: correct deve essere intero 0..3`);
    }

    allQuestions.push({
      id: q.id,
      theme: q.theme,
      level: q.level,
      text: q.text.trim(),
      options: q.options.map((o) => o.trim()),
      text_en: textEn,
      options_en: Array.isArray(optsEn) ? optsEn.map((o) => String(o).trim()) : ['', '', '', ''],
      correct: q.correct,
      note: String(q.note ?? '').trim(),
    });
  }

  if (isExtreme) {
    if (counts.extreme < 20) errors.push(`${filename}: servono almeno 20 domande extreme (trovate ${counts.extreme})`);
  } else {
    if (counts.basic < 14 || counts.medium < 14 || counts.advanced < 16) {
      errors.push(
        `${filename}: conteggi insufficienti (basic=${counts.basic}/14, medium=${counts.medium}/14, advanced=${counts.advanced}/16)`,
      );
    }
  }
  console.log(`  ${filename}: basic=${counts.basic} medium=${counts.medium} advanced=${counts.advanced} extreme=${counts.extreme}`);
}

console.log('Validazione banca quiz bilingue (IT + EN-US) Christmas Battle...');
for (const theme of THEMES) validateFile(`${theme}.json`, theme, false);
validateFile('extreme.json', null, true);

if (errors.length > 0) {
  console.error(`\nERRORI DI VALIDAZIONE (${errors.length}):`);
  for (const e of errors.slice(0, 60)) console.error('  -', e);
  process.exit(1);
}

console.log(`\nTOTALE VALIDATE (IT + EN-US): ${allQuestions.length} domande su ${THEMES.length} temi!`);

const dist = [0, 0, 0, 0];
for (const q of allQuestions) dist[q.correct] += 1;
console.log(`Distribuzione correct (0..3): ${dist.join(' / ')}`);

// Generate convex/quizBank.ts
mkdirSync(resolve(root, 'convex'), { recursive: true });
const tsLines = [
  '// GENERATO AUTOMATICAMENTE da scripts/build-seed.mjs — NON modificare manualmente.',
  `// Totale domande bilingue validate (IT + EN-US): ${allQuestions.length} (${THEMES.length} temi)`,
  '',
  'export interface QuizQuestion {',
  '  id: string;',
  '  theme: string;',
  "  level: 'basic' | 'medium' | 'advanced' | 'extreme';",
  '  text: string;',
  '  options: [string, string, string, string];',
  '  text_en: string;',
  '  options_en: [string, string, string, string];',
  '  correct: number;',
  '  note: string;',
  '}',
  '',
  `export const QUIZ_BANK: QuizQuestion[] = ${JSON.stringify(allQuestions, null, 2)};`,
  '',
  'export const QUIZ_BY_ID: Record<string, QuizQuestion> = Object.fromEntries(',
  '  QUIZ_BANK.map((q) => [q.id, q]),',
  ');',
  '',
];
writeFileSync(resolve(root, 'convex/quizBank.ts'), tsLines.join('\n'), 'utf8');

// Generate readable docs/BANCA_QUIZ.md
const md = [
  '# CHRISTMAS BATTLE — Banca Quiz Bilingue (IT + EN-US)',
  '',
  `Totale domande validate: **${allQuestions.length}** (${THEMES.length} categorie + Extreme)`,
  `Distribuzione posizioni corrette (A/B/C/D): \`${dist.join(' / ')}\``,
  '',
];
for (const theme of THEMES) {
  const qs = allQuestions.filter((q) => q.theme === theme && q.level !== 'extreme');
  md.push(`## ${THEME_LABELS[theme]} (${qs.length})`);
  md.push('');
  for (const lvl of ['basic', 'medium', 'advanced']) {
    const lqs = qs.filter((q) => q.level === lvl);
    md.push(`### ${lvl.toUpperCase()} (${lqs.length})`);
    md.push('');
    for (const q of lqs) {
      const letters = ['A', 'B', 'C', 'D'];
      md.push(
        `- **\`${q.id}\`** ${q.text} — *Risposta:* **${letters[q.correct]}) ${q.options[q.correct]}** | EN: _${q.text_en}_`,
      );
    }
    md.push('');
  }
}
const ex = allQuestions.filter((q) => q.level === 'extreme');
md.push(`## EXTREME — Single-Shot Salvatore (${ex.length})`);
md.push('');
for (const q of ex) {
  const letters = ['A', 'B', 'C', 'D'];
  md.push(
    `- **\`${q.id}\`** [${THEME_LABELS[q.theme]}] ${q.text} — **${letters[q.correct]}) ${q.options[q.correct]}** | EN: _${q.text_en}_`,
  );
}
md.push('');
writeFileSync(resolve(root, 'docs/BANCA_QUIZ.md'), md.join('\n'), 'utf8');
console.log('Generati: convex/quizBank.ts, docs/BANCA_QUIZ.md');
