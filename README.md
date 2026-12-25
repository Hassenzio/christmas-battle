# Christmas Battle

Gioco natalizio multiplayer in tempo reale **esclusivamente per smartphone**: **1 Master + 7 giocatori** con accesso via QR code, tabellone pista ovale × Monopoly a 7 corsie, pedine **Funko Pop**, barra **MANA POWER** con animazioni **manga 2D**, regia **Pathos** e banca quiz verificata da **465 domande** (zero ripetizioni nell'intera partita).

## Stack
- **Frontend**: Vite + TypeScript + React 18 + GSAP + `@fontsource/lilita-one` + `@fontsource/fredoka` + `qrcode` + Web Audio API sintetizzata
- **Backend / Realtime DB**: **Convex Free** (\$0/mese, nessuna carta richiesta, **non va in pausa** dopo 7 giorni, 1.000.000 chiamate/mese, mutazioni ACID serializzabili TypeScript, sottoscrizioni WebSocket reattive native)
- **Hosting**: GitHub Pages (`main` → deploy automatico tramite GitHub Actions)

## Avvio rapido in locale
```bash
npm install
cp .env.example .env.local   # compila VITE_CONVEX_URL
npm run dev
```

## Deploy del backend Convex (una tantum, ~2 minuti)
Tutti i **465 quiz** sono già incorporati in `convex/quizBank.ts` — non serve alcun import manuale nel database!
```bash
cd output/christmas-battle-v1
npx convex login
npx convex deploy --yes
```
Copia l'URL stampato (`https://<slug>.convex.cloud`) in `.env.local` (`VITE_CONVEX_URL=...`) e nelle variabili del repository GitHub (`VITE_CONVEX_URL`).

## Comandi utili
- `npm test` — Esegue la suite unitaria del motore Convex (`convex-test` + Vitest)
- `npm run build:seed` — Valida `content/quiz/*.json` e rigenera `convex/quizBank.ts` e `docs/BANCA_QUIZ.md`
- `npm run build` — Typecheck + build di produzione in `dist/`
- `npm run e2e:visual` — Cattura screenshot mobile (390×844 e 360×780) delle schermate demo in DEV
- `npm run e2e:bots` — Simulazione E2E reale (1 Master + 7 bot + WebSocket push) contro il deployment Convex

## Guida rapida per la serata del 27 dicembre (Master)
1. Apri l'URL pubblicato su smartphone e tocca **SONO IL MASTER**.
2. Crea una nuova partita scegliendo un PIN di almeno 4 cifre (protetto da rate-limit anti brute-force).
3. Mostra la schermata **Lobby / QR**: i 7 amici inquadrano il QR, scelgono la propria pedina Funko e vengono riportati sul tabellone.
4. Premi **AVVIA PARTITA** e pilota ogni quiz con **PREPARA → VIA → CHIUDI** (auto-chiusura allo scadere del timer + 1,8 s di grace). Le risposte corrette restano nascoste finché il quiz non viene chiuso.
5. A fine manche premi **CALCOLA CLASSIFICA MANCHE**, usa **SVELA** dal 7° al 1° posto (i punteggi in Top HUD restano congelati finché non vieni svelato!) e poi **APRI MANA (30 s)** per far scatenare i poteri!
6. In caso di disconnessione di un giocatore, basta riaprire il link QR o ricaricare la pagina: il telefono conserva automaticamente la sessione.

## Sicurezza & QA
- Audit completo statico completato con **MASTER VIGOR CODING** (`ALTA` A1–A6, `MEDIA` M1–M8 e `BASSA` B2–B9 risolti).
- Le credenziali Master (`master_token`, `pin_salt`, `pin_hash`, `failed_attempts`, `locked_until`) e i token dei giocatori restano esclusivamente lato server su Convex e non vengono mai restituiti dalle query pubbliche.
- Le mutazioni Convex sono transazioni serializzabili ACID: niente doppi accrediti, doppi poteri o race condition.
