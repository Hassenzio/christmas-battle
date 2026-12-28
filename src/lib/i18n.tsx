import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { getStageMeta, getThemeMeta, LEVEL_META, MANGA_SPECS, type MangaPowerSpec } from './constants';
import type { Character, CharacterId, QuizLevel } from './types';

export type Lang = 'it' | 'en';

const STORAGE_KEY = 'cb_lang';

function readInitialLang(): Lang {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v === 'en' || v === 'it') return v;
  } catch {
    /* ignore */
  }
  return 'it';
}

interface LangCtxValue {
  lang: Lang;
  setLang: (next: Lang) => void;
  t: (it: string, en: string) => string;
}

const LangContext = createContext<LangCtxValue>({
  lang: 'it',
  setLang: () => undefined,
  t: (it) => it,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(readInitialLang);

  const setLang = (next: Lang) => {
    setLangState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    document.documentElement.lang = lang === 'en' ? 'en-US' : 'it';
  }, [lang]);

  const t = (it: string, en: string) => (lang === 'en' ? en : it);

  return (
    <LangContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LangContext.Provider>
  );
}

export function useLang() {
  return useContext(LangContext);
}

export function LanguageToggle({
  compact = false,
  fullWidth = false,
}: {
  compact?: boolean;
  fullWidth?: boolean;
}) {
  const { lang, setLang } = useLang();

  if (compact) {
    return (
      <button
        type="button"
        className="hud-icon-btn"
        style={{ minInlineSize: 40, minBlockSize: 40, fontSize: '0.72rem', fontWeight: 800 }}
        onClick={() => setLang(lang === 'it' ? 'en' : 'it')}
        aria-label={lang === 'it' ? 'Switch to English (US)' : 'Passa ad Italiano'}
        title={lang === 'it' ? 'English (US)' : 'Italiano'}
      >
        <span style={{ fontSize: '1.05rem' }} aria-hidden="true">
          {lang === 'it' ? '🇮🇹' : '🇺🇸'}
        </span>
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label="Language / Lingua"
      style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: 6,
        inlineSize: fullWidth ? '100%' : undefined,
        background: 'rgba(6, 15, 34, 0.72)',
        border: '2.5px solid #0A1428',
        borderRadius: 14,
        padding: 4,
      }}
    >
      <button
        type="button"
        onClick={() => setLang('it')}
        className="pill"
        aria-pressed={lang === 'it'}
        style={{
          justifyContent: 'center',
          minBlockSize: 40,
          background: lang === 'it' ? '#F4C430' : 'transparent',
          color: lang === 'it' ? '#0A1428' : '#E6F0FF',
          borderColor: lang === 'it' ? '#0A1428' : 'transparent',
          fontSize: '0.82rem',
          fontWeight: 800,
        }}
      >
        🇮🇹 Italiano
      </button>
      <button
        type="button"
        onClick={() => setLang('en')}
        className="pill"
        aria-pressed={lang === 'en'}
        style={{
          justifyContent: 'center',
          minBlockSize: 40,
          background: lang === 'en' ? '#F4C430' : 'transparent',
          color: lang === 'en' ? '#0A1428' : '#E6F0FF',
          borderColor: lang === 'en' ? '#0A1428' : 'transparent',
          fontSize: '0.82rem',
          fontWeight: 800,
        }}
      >
        🇺🇸 English (US)
      </button>
    </div>
  );
}

// ===================== LOCALIZED CONTENT MAPS =====================

const THEME_EN: Record<string, string> = {
  cartoni_80_90: '80s–90s Cartoons',
  sigle_tv: 'TV Theme Songs',
  cantanti_usa: 'US Female Singers',
  cuccarini_parisi_carra: 'Cuccarini · Parisi · Carrà',
  friends: 'Friends',
  glee: 'Glee',
  modern_family: 'Modern Family',
  star_trek: 'Star Trek',
  big_bang_theory: 'The Big Bang Theory',
  classici_napoletani: 'Neapolitan Classics',
  cocktail_alcolici: 'Cocktails & Spirits',
  cucina_italiana: 'Italian Cuisine',
  cucina_cubana: 'Cuban Cuisine',
  musical: 'Musicals',
  citta_usa: 'US Cities',
  storia_arte: 'Art History',
  harry_potter: 'Harry Potter',
  barbie: 'Barbie',
  logica: 'Logic Puzzles',
  matematica: 'Math',
  grammatica: 'Grammar',
  fantozzi: 'Fantozzi',
  cartoni_tristi: 'Tearjerker Cartoons',
};

export function locTheme(theme: string, lang: Lang) {
  const base = getThemeMeta(theme);
  if (lang === 'en') {
    return { ...base, label: THEME_EN[theme] ?? base.label };
  }
  return base;
}

const STAGE_EN: Record<number, { name: string; corner: string }> = {
  1: { name: "Santa's Village", corner: 'Start & North Pole Box' },
  2: { name: 'Snowy Forest', corner: "Elves' Lodge" },
  3: { name: 'Frozen Lake', corner: 'Ice Skating Rink' },
  4: { name: 'Toy Factory', corner: 'Conveyor Belt' },
  5: { name: 'Northern Lights', corner: "Rudolph's Sleigh" },
  6: { name: 'FINALE — Guiding Star', corner: 'Finish Podium' },
};

export function locStage(stage: number, lang: Lang) {
  const base = getStageMeta(stage);
  if (lang === 'en') {
    const ov = STAGE_EN[base.stage];
    if (ov) return { ...base, ...ov };
  }
  return base;
}

const LEVEL_EN: Record<QuizLevel, { points: string; desc: string }> = {
  basic: { points: '+2 🎁', desc: '+2 PRIZE + speed bonus' },
  medium: { points: '+4 🎁', desc: '+4 PRIZE + speed bonus' },
  advanced: { points: '+7 🎁', desc: '+7 PRIZE + speed bonus' },
};

export function locLevel(lvl: QuizLevel, lang: Lang) {
  const base = LEVEL_META[lvl];
  if (lang === 'en') {
    return { ...base, ...LEVEL_EN[lvl] };
  }
  return base;
}

const CHAR_EN: Record<string, { power_name: string; power_desc: string }> = {
  giovanni: {
    power_name: 'Spirit of Celestial Fire: Vortex of Total Sangiovanniarchism',
    power_desc: 'Gifts 10 PRIZE points to 1 chosen player and restores 5 PRIZE + 7 MANA to himself.',
  },
  elvira: {
    power_name: 'Extreme Hug Koala Violence: Astral Soul Extraction',
    power_desc: 'Steals up to 10 PRIZE points from 1 chosen player and restores 5 MANA to herself.',
  },
  roberto: {
    power_name: 'Arrow of Cosmic Void: Total Destruction of Dreams',
    power_desc: 'Erases up to 10 PRIZE points from 3 chosen players (or all opponents) and gains 5 PRIZE + 5 MANA.',
  },
  angelo: {
    power_name: 'Mighty Strangle of the Sacred Chiffon Ribbon of Kathmandu',
    power_desc: 'Steals up to 2 PRIZE points from every other player.',
  },
  salvatore: {
    power_name: 'Devastating MacGyver Energy of a Thousand Digital Displays',
    power_desc: 'Launches an extreme single-shot quiz: wrong answers give up to 3 PRIZE to Salvatore; right answers gift him 1 MANA.',
  },
  marco: {
    power_name: 'Mega Global Exasperation of the Howling Lone Wolf Sun Salutation',
    power_desc: 'Next round others get 5s per question while Marco gets 15s (scaled by timer). Also restores 5 MANA.',
  },
  humberto: {
    power_name: 'Caribbean Conversion of the Swaying Hip of the Bearded Cuban',
    power_desc: 'Duplicates any other active power in the match and applies all of its bonuses to himself.',
  },
  bepi: {
    power_name: 'Global Deterioration of Alchemical Tolerance: Erosion of Mariamangiafagiolinelbarattolo',
    power_desc: 'Steals up to 4 PRIZE points each from the top 2 opponents in standings (up to +8 🎁) and restores 5 MANA.',
  },
  enzo: {
    power_name: 'Total Apotheosis of Extreme Nitpicking: Final Denial of the Desperate Waiter. Universal Erasure',
    power_desc: 'Erases 14 PRIZE from #1 opponent and proportionally by % from all others, drains up to 6 MANA from 3 chosen rivals (up to +4 ⚡) + 3 MANA base recharge.',
  },
};

export function scaledManaRefund(base: number, threshold = 10): number {
  const th = Math.max(6, Math.min(25, Math.floor(threshold)));
  return Math.max(1, Math.min(Math.round((base * th) / 10), th - 2));
}

export function locCharacter(ch: Character, lang: Lang, manaThreshold = 10): Character {
  const r7 = scaledManaRefund(7, manaThreshold);
  const r5 = scaledManaRefund(5, manaThreshold);
  const r3 = scaledManaRefund(3, manaThreshold);
  const itDesc: Record<string, string> = {
    giovanni: `Regala 10 punti PREMIO a 1 giocatore a scelta e ricarica 5 PREMIO + ${r7} MANA a sé stesso.`,
    elvira: `Ruba fino a 10 punti PREMIO a 1 giocatore a scelta e ricarica ${r5} MANA a sé stessa.`,
    roberto: `Cancella fino a 10 punti PREMIO a 3 giocatori a scelta (o tutti gli avversari se meno) e guadagna 5 PREMIO + ${r5} MANA.`,
    angelo: 'Ruba fino a 2 punti PREMIO da ciascuno degli altri giocatori.',
    salvatore: 'Lancia un quiz single-shot difficilissimo: chi sbaglia perde fino a 3 PREMIO a favore di Salvatore; chi risponde giusto si difende senza perdere MANA (+1 MANA a Salvatore per sfidante corretto).',
    marco: `Nella manche corrente o successiva gli altri hanno −5 s per domanda e Marco +5 s. Inoltre ricarica ${r5} MANA.`,
    humberto: 'Duplica a scelta uno degli altri poteri in partita applicando a sé tutti i bonus del potere copiato.',
    bepi: `Preleva fino a 4 punti PREMIO ciascuno dai primi 2 avversari in classifica (fino a +8 🎁) e ricarica ${r5} MANA.`,
    enzo: `Cancella 14 PREMIO al 1° avversario in classifica e a scalare in percentuale agli altri, drena fino a 6 MANA da 3 avversari a scelta (fino a +4 ⚡) + ${r3} MANA base.`,
  };
  const enDesc: Record<string, string> = {
    giovanni: `Gifts 10 PRIZE points to 1 chosen player and restores 5 PRIZE + ${r7} MANA to himself.`,
    elvira: `Steals up to 10 PRIZE points from 1 chosen player and restores ${r5} MANA to herself.`,
    roberto: `Erases up to 10 PRIZE points from 3 chosen players (or all opponents) and gains 5 PRIZE + ${r5} MANA.`,
    angelo: 'Steals up to 2 PRIZE points from every other player.',
    salvatore: 'Launches an extreme single-shot quiz: wrong answers give up to 3 PRIZE to Salvatore; right answers defend with 0 MANA lost (+1 MANA to Salvatore per correct rival).',
    marco: `In the current or next round others get −5s per question and Marco gets +5s. Also restores ${r5} MANA.`,
    humberto: 'Duplicates any other active power in the match and applies all of its bonuses to himself.',
    bepi: `Steals up to 4 PRIZE points each from the top 2 opponents (up to +8 🎁) and restores ${r5} MANA.`,
    enzo: `Erases 14 PRIZE from #1 opponent and proportionally by % from all others, drains up to 6 MANA from 3 chosen rivals (up to +4 ⚡) + ${r3} MANA base.`,
  };
  if (lang === 'en' && CHAR_EN[ch.id]) {
    return { ...ch, power_name: CHAR_EN[ch.id].power_name, power_desc: enDesc[ch.id] };
  }
  return { ...ch, power_desc: itDesc[ch.id] ?? ch.power_desc };
}

const MANGA_EN: Record<string, { cry: string; subCry: string; tagline: string }> = {
  giovanni: {
    cry: '🔥 LET THE CELESTIAL FIRE BURN!! 🔥',
    subCry: 'VORTEX FOOOOM!!',
    tagline: 'CELESTIAL FIRE',
  },
  elvira: {
    cry: '🐨 ASTRAL HUG… NO ESCAPE!! 💜',
    subCry: 'CRUSH GYUUU!!',
    tagline: 'ASTRAL HUG',
  },
  roberto: {
    cry: '🏹 ARROW OF THE VOID… DREAMS SHATTERED!! 🌌',
    subCry: 'PIERCE ZDOOOOM!!',
    tagline: 'COSMIC VOID',
  },
  angelo: {
    cry: '🎀 SACRED RIBBON OF KATHMANDU… BIND THEM ALL!! ✨',
    subCry: 'SWISH SHUUT!!',
    tagline: 'CHIFFON RIBBON',
  },
  salvatore: {
    cry: '💻 THOUSAND-DISPLAY OVERLOAD… EXTREME QUIZ!! ⚡',
    subCry: 'GLITCH BZZZZT!!',
    tagline: 'SINGLE-SHOT EXTREME',
  },
  marco: {
    cry: '🐺 SUN SALUTATION… STEALING YOUR TIME!! ☀️',
    subCry: 'HOWL AWOOOOO!!',
    tagline: 'TIME STEAL',
  },
  humberto: {
    cry: '🌴 CARIBBEAN RHYTHM… COPYING YOUR POWER!! 💃',
    subCry: 'SALSA CHA-CHA!!',
    tagline: 'CARIBBEAN COPY',
  },
  bepi: {
    cry: '🧪 ALCHEMICAL EROSION… BEAN JAR OVERFLOW!! ✨',
    subCry: 'EROSION FZZZ!!',
    tagline: 'ALCHEMICAL EROSION',
  },
  enzo: {
    cry: '🍽️ DESPERATE WAITER… UNIVERSAL ERASURE!! 💥',
    subCry: 'ERASE BAAAANG!!',
    tagline: 'UNIVERSAL ERASURE',
  },
};

export function locMangaSpec(id: CharacterId, lang: Lang): MangaPowerSpec {
  const base = MANGA_SPECS[id] ?? {
    kanji: '特別',
    onomatopoeia: 'BOOM!!',
    cry: lang === 'en' ? '⚡ CUSTOM POWER UNLEASHED!! ⚡' : '⚡ POTERE SPECIALE SCATENATO!! ⚡',
    subCry: 'POWER BOOM!!',
    accentA: '#8B5CF6',
    accentB: '#FDE047',
    bgDark: '#1E1B4B',
    motif: 'cosmic' as const,
    targetCount: 0,
    tagline: lang === 'en' ? 'CUSTOM POWER' : 'POTERE CUSTOM',
  };
  if (lang === 'en' && MANGA_EN[id]) {
    return { ...base, ...MANGA_EN[id] };
  }
  return base;
}
