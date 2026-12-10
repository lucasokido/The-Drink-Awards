import React, { useState } from 'react';
import { getAvatarEmoji } from '../data/avatars.js';
import OwnerPanel from './OwnerPanel.jsx';
import SidebarErrorBoundary from './SidebarErrorBoundary.jsx';

function formatEventTime(ev) {
  if (ev?.time) return ev.time;
  if (ev?.timestamp) {
    const parsed = new Date(ev.timestamp);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit'
      });
    }
  }
  return '';
}

export default function RightSidebar({
  state,
  isOwner,
  isOpen,
  onToggleOpen,
  busy,
  onSelectPlayer,
  onSetRound,
  onUpdateSettings,
  onSetMaxMarks,
  onCommand,
  onOpenDeckSidebar
}) {
  const [tab, setTab] = useState('feed'); // 'feed' | 'discard' | 'owner'

  const ranking = state?.ranking || [];
  const players = state?.players || [];
  const events = state?.events || [];
  const recentDiscard = state?.recentDiscard || [];

  // Garante funcionamento mesmo se o componente pai passar o handler antigo
  const handleUpdateSettings = (settings) => {
    if (typeof onUpdateSettings === 'function') {
      return onUpdateSettings(settings);
    }
    if (settings?.maxMarks !== undefined && typeof onSetMaxMarks === 'function') {
      return onSetMaxMarks(settings.maxMarks);
    }
    console.warn('[RightSidebar] onUpdateSettings não foi fornecido por Room.jsx');
    return null;
  };

  return (
    <aside className={`wb-sidebar ${isOpen ? 'open' : 'collapsed'}`}>
      <div className="wb-sidebar-tabs">
        <button
          type="button"
          className="tab-icon-btn"
          onClick={onToggleOpen}
          title="Recolher painel"
        >
          ❯
        </button>

        <button
          type="button"
          className={`tab-icon-btn ${tab === 'feed' ? 'active' : ''}`}
          onClick={() => setTab('feed')}
          title="Placar e Histórico"
        >
          📊
        </button>

        <button
          type="button"
          className={`tab-icon-btn ${tab === 'discard' ? 'active' : ''}`}
          onClick={() => setTab('discard')}
          title="Pilha de Descarte"
        >
          🃏
        </button>

        {isOwner && (
          <button
            type="button"
            className={`tab-icon-btn owner-tab ${tab === 'owner' ? 'active' : ''}`}
            onClick={() => setTab('owner')}
            title="Controles do Dono"
          >
            👑
          </button>
        )}

        {isOwner && (
          <button
            type="button"
            className="tab-icon-btn"
            onClick={() => onOpenDeckSidebar?.()}
            title="Configurar Baralho e Cópias"
          >
            ⚙️
          </button>
        )}
      </div>

      <SidebarErrorBoundary resetKey={tab} onRecover={() => setTab('feed')}>
        {tab === 'feed' && (
          <div className="wb-sidebar-body">
            <div className="wb-score-table">
              <div className="wb-score-head">
                <span>JOGADOR</span>
                <span>BOLÃO</span>
                <span>MARCAS</span>
                <span>SHOTS</span>
              </div>
              <div className="wb-score-rows">
                {ranking.map((r) => {
                  const fullPlayer = players.find((p) => p.id === r.id);
                  return (
                    <button
                      key={r.id}
                      type="button"
                      className="wb-score-row"
                      onClick={() => onSelectPlayer?.(r.id)}
                    >
                      <span className="wb-score-player">
                        <span
                          className="tiny-avatar"
                          style={{ backgroundColor: fullPlayer?.avatar?.bg || '#2563eb' }}
                        >
                          {getAvatarEmoji(fullPlayer?.avatar?.iconId)}
                        </span>
                        <span className="truncate">{r.name}</span>
                      </span>
                      <span className="col-ok">{r.correctPicks}</span>
                      <span className="col-warn">
                        {r.marks}/{state?.maxMarks ?? 5}
                      </span>
                      <span className="col-danger">{r.shots}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="wb-event-log">
              {events.map((ev) => {
                const formattedTime = formatEventTime(ev);
                return (
                  <div key={ev.id} className={`wb-log-line type-${ev.type}`}>
                    <span className="wb-log-msg">{ev.text ?? ev.message ?? ''}</span>
                    {formattedTime && (
                      <span className="wb-log-time">{formattedTime}</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'discard' && (
          <div className="wb-sidebar-body padded">
            <h3 className="sidebar-subhead">
              Descarte Recente ({state?.discardCount ?? 0})
            </h3>
            {recentDiscard.length === 0 ? (
              <p className="muted">Nenhuma carta descartada ainda.</p>
            ) : (
              <div className="wb-discard-list">
                {recentDiscard.map((card) => (
                  <div key={card.instanceId} className="wb-discard-row">
                    <span className={`cost-dot cost-${card.cost}`}>{card.cost}</span>
                    <div>
                      <strong>{card.name}</strong>
                      <p className="muted">{card.effect}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'owner' && isOwner && (
          <div className="wb-sidebar-body padded">
            <OwnerPanel
              state={state}
              busy={busy}
              onSetRound={onSetRound}
              onUpdateSettings={handleUpdateSettings}
              onCommand={onCommand}
              onOpenDeckSidebar={onOpenDeckSidebar}
            />
          </div>
        )}
      </SidebarErrorBoundary>
    </aside>
  );
}