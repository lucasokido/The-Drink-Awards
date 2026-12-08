import React, { useState } from 'react';
import { api } from '../services/api.js';
import { usePopupQueues } from '../hooks/usePopupQueues.js';
import { useRoomSync } from '../hooks/useRoomSync.js';
import QuickJoinCard from '../components/QuickJoinCard.jsx';
import RoomHud from '../components/RoomHud.jsx';
import PlayerCircle from '../components/PlayerCircle.jsx';
import PlayerHandFan from '../components/PlayerHandFan.jsx';
import RoomBottomDock from '../components/RoomBottomDock.jsx';
import RightSidebar from '../components/RightSidebar.jsx';
import RoomModals from '../components/RoomModals.jsx';

// Cartas do baralho atual cujo efeito exige escolher um jogador alvo único
const SINGLE_TARGET_CARDS = new Set([
  'ajuda_do_dono',
  'calado',
  'perdeu_no_argumento',
  'me_tira_da_boca',
  'juiz_ladrao',
  'soberba_precede_a_queda',
  'cair_atirando'
]);

export default function Room({ roomCode, onLeave }) {
  const {
    currentCardPopup,
    currentShotPopup,
    syncFromState,
    resetQueues,
    dismissCurrentCard,
    dismissCurrentShot
  } = usePopupQueues();

  const {
    session,
    state,
    error,
    busy,
    runAction,
    joinRoomDirect,
    leaveRoomExplicit
  } = useRoomSync(roomCode, {
    onStateUpdate: syncFromState,
    onSessionLost: resetQueues
  });

  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth >= 1024);
  const [deckSidebarOpen, setDeckSidebarOpen] = useState(false);
  const [inspectedPlayerId, setInspectedPlayerId] = useState(null);
  const [selectedHandCard, setSelectedHandCard] = useState(null);
  // targetPrompt: { card, candidates, fromModal } | null
  const [targetPrompt, setTargetPrompt] = useState(null);

  if (!session) {
    return (
      <QuickJoinCard
        roomCode={roomCode}
        busy={busy}
        error={error}
        onJoin={joinRoomDirect}
        onBack={onLeave}
      />
    );
  }

  if (!state) {
    return (
      <main className="home-arena-bg">
        <div className="home-card">
          <h2>Sincronizando sala {roomCode}...</h2>
          <p className="muted">Carregando mesa, cartas e jogadores.</p>
          {error && <div className="alert-error">{error}</div>}
        </div>
      </main>
    );
  }

  const me = state.players.find((p) => p.id === session.playerId);
  const isOwner = state.ownerId === session.playerId;
  const inspectedPlayer = inspectedPlayerId
    ? state.players.find((p) => p.id === inspectedPlayerId)
    : null;

  const getCandidatesForCard = (card) => {
    // Ajuda do Dono permite escolher qualquer jogador (inclusive você mesmo); demais miram outros jogadores
    if (card?.id === 'ajuda_do_dono') {
      return state.players;
    }
    const others = state.players.filter((p) => p.id !== me?.id);
    return others.length > 0 ? others : state.players;
  };

  const commitPlayCard = async (instanceId, targetId = null) => {
    return runAction(() => api.playCard(roomCode, session, instanceId, targetId));
  };

  const handleExitRoom = async () => {
    await leaveRoomExplicit();
    onLeave();
  };

  const handleToggleVote = (choice) => {
    if (busy || state.status === 'finished') return;
    const nextVote = me?.roundVote === choice ? null : choice;
    runAction(() => api.recordOutcome(roomCode, session, nextVote));
  };

  // Arrastar carta para cima
  const handleDragPlayCard = async (card) => {
    if (!card || me?.playedThisRound || state.status === 'finished') return;
    if (SINGLE_TARGET_CARDS.has(card.id)) {
      setTargetPrompt({
        card,
        candidates: getCandidatesForCard(card),
        fromModal: false
      });
      return;
    }
    await commitPlayCard(card.instanceId, null);
  };

  // Clicar em "Jogar Carta" dentro do modal de inspeção
  const handleRequestPlayFromModal = async (card, preselectedTargetId) => {
    if (!card || me?.playedThisRound || state.status === 'finished') return;
    if (SINGLE_TARGET_CARDS.has(card.id) && !preselectedTargetId) {
      setTargetPrompt({
        card,
        candidates: getCandidatesForCard(card),
        fromModal: true
      });
      return;
    }
    const ok = await commitPlayCard(card.instanceId, preselectedTargetId);
    if (ok) setSelectedHandCard(null);
  };

  // Confirmar alvo único -> lança a carta e aplica efeitos na engine
  const handleConfirmTargetPrompt = async (targetId) => {
    if (!targetPrompt?.card || !targetId) return;
    const { card, fromModal } = targetPrompt;
    setTargetPrompt(null);
    const ok = await commitPlayCard(card.instanceId, targetId);
    if (ok && fromModal) {
      setSelectedHandCard(null);
    }
  };

  // Cancelar alvo único -> desfaz o uso antes de registrar como jogada
  const handleCancelTargetPrompt = () => {
    setTargetPrompt(null);
  };

  const handleKickPlayer = async (targetPlayerId) => {
    const ok = await runAction(() => api.ownerKickPlayer(roomCode, session, targetPlayerId));
    if (ok) setInspectedPlayerId(null);
  };

  return (
    <div className="wb-shell">
      <main className="wb-arena">
        <RoomHud
          state={state}
          me={me}
          isOwner={isOwner}
          sidebarOpen={sidebarOpen}
          onExit={handleExitRoom}
          onOpenDeck={() => setDeckSidebarOpen(true)}
          onOpenSidebar={() => setSidebarOpen(true)}
        />

        {error && <div className="floating-toast error">{error}</div>}

        {state.isCycleEndRound && state.status === 'playing' && (
          <div className="floating-toast warn">
            Fim do Ciclo {state.cycle}!{' '}
            {state.autoResolveCycle
              ? 'Ao avançar para o próximo ciclo, os shots e novas cartas serão aplicados automaticamente.'
              : 'Cartas restantes valem 1 shot cada.'}
          </div>
        )}

        <div className="wb-arena-center">
          <PlayerCircle
            players={state.players}
            myId={session.playerId}
            isOwner={isOwner}
            busy={busy}
            status={state.status}
            round={state.round}
            maxRounds={state.maxRounds}
            roundModifiers={state.roundModifiers}
            cycle={state.cycle}
            maxCycles={state.maxCycles}
            isCycleEndRound={state.isCycleEndRound}
            roundCategory={state.roundCategory}
            autoResolveCycle={state.autoResolveCycle}
            maxMarks={state.maxMarks}
            deckCount={state.deckCount}
            discardCount={state.discardCount}
            revealHands={state.revealHands}
            onSelectPlayer={setInspectedPlayerId}
            onStepRound={(r) => runAction(() => api.ownerSetRound(roomCode, session, r))}
            onToggleCategory={(nextCat) =>
              runAction(() => api.ownerUpdateSettings(roomCode, session, { roundCategory: nextCat }))
            }
          />
        </div>

        <PlayerHandFan
          cards={me?.hand || []}
          playedThisRound={Boolean(me?.playedThisRound)}
          disabled={state.status === 'finished'}
          busy={busy}
          onPlayCard={handleDragPlayCard}
          onInspectCard={setSelectedHandCard}
        />

        <RoomBottomDock
          state={state}
          me={me}
          busy={busy}
          onToggleVote={handleToggleVote}
        />
      </main>

      <RightSidebar
        state={state}
        isOwner={isOwner}
        isOpen={sidebarOpen}
        onToggleOpen={() => setSidebarOpen((prev) => !prev)}
        busy={busy}
        onSelectPlayer={setInspectedPlayerId}
        onSetRound={(r) => runAction(() => api.ownerSetRound(roomCode, session, r))}
        onUpdateSettings={(s) => runAction(() => api.ownerUpdateSettings(roomCode, session, s))}
        onCommand={(cmd, payload) =>
          runAction(() => api.ownerCommand(roomCode, session, cmd, payload))
        }
        onOpenDeckSidebar={() => setDeckSidebarOpen(true)}
      />

      <RoomModals
        state={state}
        me={me}
        isOwner={isOwner}
        busy={busy}
        inspectedPlayer={inspectedPlayer}
        selectedHandCard={selectedHandCard}
        targetPrompt={targetPrompt}
        deckSidebarOpen={deckSidebarOpen}
        currentCardPopup={currentCardPopup}
        currentShotPopup={currentShotPopup}
        onCloseInspect={() => setInspectedPlayerId(null)}
        onCloseHandCard={() => setSelectedHandCard(null)}
        onCancelTargetPrompt={handleCancelTargetPrompt}
        onCloseDeckSidebar={() => setDeckSidebarOpen(false)}
        onRequestPlayFromModal={handleRequestPlayFromModal}
        onConfirmTargetPrompt={handleConfirmTargetPrompt}
        onOwnerMarks={(pid, p) => runAction(() => api.ownerSetPlayerMarks(roomCode, session, pid, p))}
        onOwnerStats={(pid, p) => runAction(() => api.ownerSetPlayerStats(roomCode, session, pid, p))}
        onOwnerKick={handleKickPlayer}
        onChangeDeckCopies={(u) => runAction(() => api.ownerUpdateDeckConfig(roomCode, session, u))}
        onRestartMatch={() => runAction(() => api.ownerCommand(roomCode, session, 'restart_match'))}
        onDismissCardPopup={dismissCurrentCard}
        onDismissShotPopup={dismissCurrentShot}
      />
    </div>
  );
}