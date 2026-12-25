import { useLang, type Lang } from '../lib/i18n';
import type { Character, EventLogItem } from '../lib/types';

function describeEvent(ev: EventLogItem, chars: Character[], lang: Lang): { icon: string; text: string } {
  const en = lang === 'en';
  const cname = (id: unknown) => {
    const c = chars.find((x) => x.id === id);
    return c ? c.short_name : String(id ?? '');
  };
  const p = ev.payload;
  switch (ev.type) {
    case 'game_created':
      return { icon: '🎄', text: en ? `Game created (code ${String(p.code ?? '')})` : `Partita creata (codice ${String(p.code ?? '')})` };
    case 'player_joined':
      return { icon: '🧸', text: en ? `${cname(p.character_id)} picked their pawn!` : `${cname(p.character_id)} ha scelto la sua pedina!` };
    case 'slot_freed':
      return { icon: '🔄', text: en ? `${cname(p.character_id)} slot freed by host` : `Slot ${cname(p.character_id)} liberato dal Master` };
    case 'slot_reset':
      return { icon: '🔑', text: en ? `${cname(p.character_id)} session reset` : `Sessione ${cname(p.character_id)} resettata` };
    case 'game_started':
      return { icon: '🚦', text: en ? `Game started with ${String(p.players ?? 0)} players!` : `Si parte con ${String(p.players ?? 0)} giocatori!` };
    case 'round_started':
      return {
        icon: '🏁',
        text: p.stage === 6
          ? en ? 'FINAL Stage started!' : 'Tappa FINALE avviata!'
          : en ? `Stage ${p.stage} · Round ${p.round} started` : `Tappa ${p.stage} · Manche ${p.round} avviata`,
      };
    case 'question_redo':
      return { icon: '↩️', text: en ? 'Question restarted by host' : 'Quiz ripetuto dal Master' };
    case 'round_finished':
      return {
        icon: '🎁',
        text: en
          ? `Round ${p.stage}.${p.round} complete! PRIZE & MANA awarded${p.multiplier === 2 ? ' (×2!)' : ''}.`
          : `Manche ${p.stage}.${p.round} conclusa! PREMIO e MANA assegnati${p.multiplier === 2 ? ' (×2!)' : ''}.`,
      };
    case 'reveal_winner':
      return { icon: '👑', text: en ? '1st place revealed!' : 'Primo posto svelato!' };
    case 'overall_opened':
      return { icon: '📊', text: en ? 'Overall standings opened by host' : 'Classifica generale aperta dal Master' };
    case 'mana_window_opened':
      return { icon: '⚡', text: en ? `MANA window opened (${p.seconds ?? 30}s)!` : `Finestra MANA aperta (${p.seconds ?? 30} s)!` };
    case 'power_queued':
      return {
        icon: '✨',
        text: en
          ? `${cname(p.caster_character)} queued a power${p.copied_power ? ` (copying ${cname(p.copied_power)})` : ''}!`
          : `${cname(p.caster_character)} ha caricato un potere${p.copied_power ? ` (copia ${cname(p.copied_power)})` : ''}!`,
      };
    case 'power_played':
      return {
        icon: '💥',
        text: `${cname(p.caster_character)}: ${String(p.summary ?? (en ? 'Power activated!' : 'Potere attivato!'))}`,
      };
    case 'shot_started':
      return {
        icon: '🎯',
        text: en
          ? `${cname(p.caster_character)} launched an EXTREME single-shot quiz!`
          : `${cname(p.caster_character)} ha lanciato un quiz single-shot EXTREME!`,
      };
    case 'shot_closed':
      return { icon: '⚡', text: String(p.summary ?? (en ? 'Single-shot closed!' : 'Single-shot concluso!')) };
    case 'manual_adjust':
      return {
        icon: '🛠️',
        text: `${cname(p.character_id)}: ${Number(p.d_premio ?? 0) >= 0 ? '+' : ''}${p.d_premio ?? 0} ${en ? 'PRIZE' : 'PREMIO'}, ${Number(p.d_mana ?? 0) >= 0 ? '+' : ''}${p.d_mana ?? 0} MANA (${String(p.reason ?? '')})`,
      };
    case 'final_ceremony_started':
      return { icon: '🏆', text: en ? 'Final Ceremony started!' : 'Cerimonia Finale iniziata!' };
    case 'game_finished':
      return { icon: '🎉', text: en ? 'Christmas Battle complete!' : 'Christmas Battle conclusa!' };
    default:
      return { icon: '✨', text: ev.type };
  }
}

export function Feed({ events, characters, onClose }: { events: EventLogItem[]; characters: Character[]; onClose?: () => void }) {
  const { lang, t } = useLang();
  return (
    <div className="toy-card col" style={{ gap: 10 }}>
      <div className="row-between">
        <h2 className="txt-outline" style={{ fontSize: '1.25rem', color: '#FFE98A' }}>
          📜 {t('Cronaca live', 'Live Feed')}
        </h2>
        {onClose && (
          <button type="button" className="pill" onClick={onClose} aria-label={t('Chiudi feed', 'Close feed')}>
            {t('Chiudi ✕', 'Close ✕')}
          </button>
        )}
      </div>
      <div className="col scroll-box" style={{ maxBlockSize: '58dvh', gap: 6 }}>
        {events.length === 0 && <p className="muted center">{t('Nessun evento ancora.', 'No events yet.')}</p>}
        {events.map((ev) => {
          const { icon, text } = describeEvent(ev, characters, lang);
          const time = new Date(ev.created_at).toLocaleTimeString(lang === 'en' ? 'en-US' : 'it-IT', { hour: '2-digit', minute: '2-digit' });
          return (
            <div
              key={ev.id}
              className="row"
              style={{
                background: 'rgba(6, 15, 34, 0.72)',
                border: '2px solid rgba(255,255,255,0.14)',
                borderRadius: 12,
                padding: '8px 10px',
                alignItems: 'flex-start',
              }}
            >
              <span style={{ fontSize: '1.1rem' }} aria-hidden="true">{icon}</span>
              <div className="grow" style={{ fontSize: '0.88rem' }}>{text}</div>
              <span style={{ fontSize: '0.7rem', opacity: 0.65, whiteSpace: 'nowrap' }}>{time}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
