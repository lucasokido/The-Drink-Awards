import React, { useEffect, useState } from 'react';
import InteractiveCard from './InteractiveCard.jsx';
import PlayerInspectModal from './PlayerInspectModal.jsx';
import PlayedCardPopup from './PlayedCardPopup.jsx';
import ShotPopup from './ShotPopup.jsx';
import DeckConfigSidebar from './DeckConfigSidebar.jsx';
import TargetSelectModal from './TargetSelectModal.jsx';

export default function RoomModals({
  state,
  me,
  isOwner,
  busy,
  inspectedPlayer,
  selectedHandCard,
  targetPrompt,
  deckSidebarOpen,
  currentCardPopup,
  currentShotPopup,
  onCloseInspect,
  onCloseHandCard,
  onCancelTargetPrompt,
  onCloseDeckSidebar,
  onRequestPlayFromModal,
  onConfirmTargetPrompt,
  onOwnerMarks,
  onOwnerStats,
  onOwnerKick,
  onChangeDeckCopies,
  onRestartMatch,
  onDismissCardPopup,
  onDismissShotPopup
}) {
  const [selectedTarget, setSelectedTarget] = useState('');

  useEffect(() => {
    if (!selectedHandCard) setSelectedTarget('');
  }, [selectedHandCard]);

  const handlePlayModalSubmit = () => {
    if (!selectedHandCard) return;
    onRequestPlayFromModal(selectedHandCard, selectedTarget || null);
  };

  return (
    <>
      {/* Placar Final */}
      {state.status === 'finished' && (
        <div className="victory-overlay">
          <div className="inspect-modal">
            <h2>🏆 Fim de Jogo — Ranking Final</h2>
            <p className="muted">Desempate: menos marcas no contador.</p>
            <div className="ranking-list">
              {state.ranking.map((r) => (
                <div key={r.id} className={`ranking-row pos-${r.position}`}>
                  <span>#{r.position}</span>
                  <strong>{r.name}</strong>
                  <span>{r.correctPicks} bolão</span>
                  <span>{r.marks}♥</span>
                  <span>{r.shots}🥃</span>
                </div>
              ))}
            </div>
            {isOwner && (
              <button
                type="button"
                className="btn-gold full-width"
                disabled={busy}
                onClick={onRestartMatch}
              >
                Iniciar Nova Partida
              </button>
            )}
          </div>
        </div>
      )}

      {/* Seleção de Alvo Único (ícone + nome abaixo, outline, Confirmar verde / Cancelar vermelho) */}
      <TargetSelectModal
        card={targetPrompt?.card || null}
        candidates={targetPrompt?.candidates || []}
        busy={busy}
        onConfirm={onConfirmTargetPrompt}
        onCancel={onCancelTargetPrompt}
      />

      {/* Modal de Análise Detalhada ao clicar em uma carta da mão */}
      {selectedHandCard && (
        <div className="modal-backdrop" onClick={onCloseHandCard}>
          <div className="play-modal" onClick={(e) => e.stopPropagation()}>
            <div className="inspect-header">
              <h3>{selectedHandCard.name}</h3>
              <button type="button" className="btn-ghost btn-sm" onClick={onCloseHandCard}>
                ✕
              </button>
            </div>

            <InteractiveCard card={selectedHandCard} size="lg" />

            <div className="play-modal-controls">
              <select
                value={selectedTarget}
                onChange={(e) => setSelectedTarget(e.target.value)}
              >
                <option value="">Alvo da carta (opcional / mesa)</option>
                {state.players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} {p.id === me?.id ? '(Você)' : ''}
                  </option>
                ))}
              </select>

              <button
                type="button"
                className="btn-gold btn-lg full-width"
                disabled={busy || me?.playedThisRound || state.status === 'finished'}
                onClick={handlePlayModalSubmit}
              >
                {me?.playedThisRound
                  ? 'Limite de 1 carta/rodada atingido'
                  : `Jogar Carta (Custo ${selectedHandCard.cost}♥)`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Inspeção de Jogador */}
      <PlayerInspectModal
        player={inspectedPlayer}
        maxMarks={state.maxMarks}
        isMe={inspectedPlayer?.id === me?.id}
        isOwner={isOwner}
        revealHands={state.revealHands}
        busy={busy}
        onClose={onCloseInspect}
        onOwnerMarks={onOwnerMarks}
        onOwnerStats={onOwnerStats}
        onOwnerKick={onOwnerKick}
      />

      {/* Popup Global de Carta Jogada */}
      {currentCardPopup && (
        <PlayedCardPopup
          key={currentCardPopup.playId}
          playData={currentCardPopup}
          onDismiss={onDismissCardPopup}
        />
      )}

      {/* Popup de Shots Obrigatórios */}
      {!currentCardPopup && currentShotPopup && (
        <ShotPopup
          key={currentShotPopup.alertId}
          alertData={currentShotPopup}
          onDismiss={onDismissShotPopup}
        />
      )}

      {/* Catálogo Amplo do Baralho (Apenas Dono) */}
      {isOwner && (
        <DeckConfigSidebar
          isOpen={deckSidebarOpen}
          onClose={onCloseDeckSidebar}
          catalog={state.catalog}
          deckConfig={state.deckConfig}
          totalConfiguredCards={state.totalConfiguredCards}
          busy={busy}
          onChangeCopies={onChangeDeckCopies}
        />
      )}
    </>
  );
}