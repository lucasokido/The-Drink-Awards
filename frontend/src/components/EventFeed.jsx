import React from 'react';

const TYPE_LABEL = {
  card: 'CARTA',
  shot: 'SHOT',
  marks: 'MARCA',
  score: 'BOLÃO',
  owner: 'DONO',
  cycle: 'CICLO',
  deck: 'BARALHO',
  join: 'SALA',
  system: 'SISTEMA'
};

export default function EventFeed({ events }) {
  return (
    <section className="panel feed-panel">
      <div className="panel-header">
        <h2>Feed de Eventos e Cartas Usadas</h2>
        <span className="muted">{events.length} registro(s)</span>
      </div>
      <div className="feed-list">
        {events.length === 0 ? (
          <p className="muted">Nenhum evento registrado ainda.</p>
        ) : (
          events.map((ev) => (
            <div key={ev.id} className={`feed-item type-${ev.type}`}>
              <div className="feed-meta">
                <span className={`feed-badge type-${ev.type}`}>
                  {TYPE_LABEL[ev.type] || 'INFO'}
                </span>
                <span className="muted">
                  R{ev.round} • C{ev.cycle} •{' '}
                  {new Date(ev.timestamp).toLocaleTimeString('pt-BR', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit'
                  })}
                </span>
              </div>
              <p>{ev.message}</p>
            </div>
          ))
        )}
      </div>
    </section>
  );
}