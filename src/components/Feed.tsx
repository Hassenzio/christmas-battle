import type { Character, EventLogItem } from '../lib/types';

function describeEvent(ev: EventLogItem, chars: Character[]): { icon: string; text: string } {
  const cname = (id: unknown) => {
    const c = chars.find((x) => x.id === id);
    return c ? c.short_name : String(id ?? '');
  };
  const p = ev.payload;
  switch (ev.type) {
    case 'game_created':
      return { icon: '🎄', text: `Partita creata (codice ${String(p.code ?? '')})` };
    case 'player_joined':
      return { icon: '🧸', text: `${cname(p.character_id)} ha scelto la sua pedina!` };
    case 'slot_freed':
      return { icon: '🔄', text: `Slot ${cname(p.character_id)} liberato dal Master` };
    case 'slot_reset':
      return { icon: '🔑', text: `Sessione ${cname(p.character_id)} resettata` };
    case 'game_started':
      return { icon: '🚦', text: `Si parte con ${String(p.players ?? 0)} giocatori!` };
    case 'round_started':
      return {
        icon: '🏁',
        text: p.stage === 6 ? 'Tappa FINALE avviata!' : `Tappa ${p.stage} · Manche ${p.round} avviata`,
      };
    case 'question_redo':
      return { icon: '↩️', text: `Quiz ripetuto dal Master` };
    case 'round_finished':
      return {
        icon: '🎁',
        text: `Manche ${p.stage}.${p.round} conclusa! PREMIO e MANA assegnati${p.multiplier === 2 ? ' (×2!)' : ''}.`,
      };
    case 'reveal_winner':
      return { icon: '👑', text: 'Primo posto svelato!' };
    case 'overall_opened':
      return { icon: '📊', text: 'Classifica generale aperta dal Master' };
    case 'mana_window_opened':
      return { icon: '⚡', text: `Finestra MANA aperta (${p.seconds ?? 30} s)!` };
    case 'power_queued':
      return {
        icon: '✨',
        text: `${cname(p.caster_character)} ha caricato un potere${p.copied_power ? ` (copia ${cname(p.copied_power)})` : ''}!`,
      };
    case 'power_played':
      return {
        icon: '💥',
        text: `${cname(p.caster_character)}: ${String(p.summary ?? 'Potere attivato!')}`,
      };
    case 'shot_started':
      return {
        icon: '🎯',
        text: `${cname(p.caster_character)} ha lanciato un quiz single-shot EXTREME!`,
      };
    case 'shot_closed':
      return { icon: '⚡', text: String(p.summary ?? 'Single-shot concluso!') };
    case 'manual_adjust':
      return {
        icon: '🛠️',
        text: `${cname(p.character_id)}: ${Number(p.d_premio ?? 0) >= 0 ? '+' : ''}${p.d_premio ?? 0} PREMIO, ${Number(p.d_mana ?? 0) >= 0 ? '+' : ''}${p.d_mana ?? 0} MANA (${String(p.reason ?? '')})`,
      };
    case 'final_ceremony_started':
      return { icon: '🏆', text: 'Cerimonia Finale iniziata!' };
    case 'game_finished':
      return { icon: '🎉', text: 'Christmas Battle conclusa!' };
    default:
      return { icon: '✨', text: ev.type };
  }
}

export function Feed({ events, characters, onClose }: { events: EventLogItem[]; characters: Character[]; onClose?: () => void }) {
  return (
    <div className="toy-card col" style={{ gap: 10 }}>
      <div className="row-between">
        <h2 className="txt-outline" style={{ fontSize: '1.25rem', color: '#FFE98A' }}>
          📜 Cronaca live
        </h2>
        {onClose && (
          <button type="button" className="pill" onClick={onClose} aria-label="Chiudi feed">
            Chiudi ✕
          </button>
        )}
      </div>
      <div className="col scroll-box" style={{ maxBlockSize: '58dvh', gap: 6 }}>
        {events.length === 0 && <p className="muted center">Nessun evento ancora.</p>}
        {events.map((ev) => {
          const { icon, text } = describeEvent(ev, characters);
          const time = new Date(ev.created_at).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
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
