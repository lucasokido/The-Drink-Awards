import React, { useEffect, useState, useRef, useCallback } from 'react';
import { api, loadSession, saveSession, clearSession } from '../services/api.js';
import {
  getAvatarEmoji,
  getRandomAvatar,
  generateRandomGamerName
} from '../data/avatars.js';
import PlayerCircle from '../components/PlayerCircle.jsx';
import PlayerHandFan from '../components/PlayerHandFan.jsx';
import PlayerInspectModal from '../components/PlayerInspectModal.jsx';
import PlayedCardPopup from '../components/PlayedCardPopup.jsx';
import ShotPopup from '../components/ShotPopup.jsx';
import InteractiveCard from '../components/InteractiveCard.jsx';
import RightSidebar from '../components/RightSidebar.jsx';
import DeckConfigSidebar from '../components/DeckConfigSidebar.jsx';

const POLL_INTERVAL_MS = 1200;
// Cartas cujo efeito automático no servidor depende de escolher um alvo específico
const TARGET_REQUIRED_CARDS = new Set(['troca', 'crash', 'roubo']);

export default function Room({ roomCode, onLeave }) {
  const [session, setSession] = useState(() => loadSession(roomCode));
  const [joinName, setJoinName] = useState('');
  const [joinAvatar, setJoinAvatar] = useState(() => getRandomAvatar());

  const [state, setState] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth >= 1024);
  const [deckSidebarOpen, setDeckSidebarOpen] = useState(false);
  const [inspectedPlayerId, setInspectedPlayerId] = useState(null);
  const [selectedHandCard, setSelectedHandCard] = useState(null);
  const [quickTargetCard, setQuickTargetCard] = useState(null);
  const [selectedTarget, setSelectedTarget] = useState('');
  const [pendingVote, setPendingVote] = useState(null); // null | 'correct' | 'miss'
  const [copiedCode, setCopiedCode] = useState(false);

  const [cardPopupQueue, setCardPopupQueue] = useState([]);
  const [shotPopupQueue, setShotPopupQueue] = useState([]);

  const versionRef = useRef(0);
  const seenPlayIdsRef = useRef(new Set());
  const seenShotIdsRef = useRef(new Set());
  const hasHydratedRef = useRef(false);

  const applyState = useCallback((nextState) => {
    if (!nextState) return;
    versionRef.current = nextState.version;
    setState(nextState);

    const plays = nextState.recentPlays || [];
    const shots = nextState.myShotAlerts || [];

    if (!hasHydratedRef.current) {
      hasHydratedRef.current = true;
      plays.forEach((p) => seenPlayIdsRef.current.add(p.playId));
      shots.forEach((s) => seenShotIdsRef.current.add(s.alertId));
      return;
    }

    const newPlays = plays.filter((p) => !seenPlayIdsRef.current.has(p.playId));
    if (newPlays.length > 0) {
      newPlays.forEach((p) => seenPlayIdsRef.current.add(p.playId));
      setCardPopupQueue((prev) => [...prev, ...newPlays]);
    }

    const newShots = shots.filter((s) => !seenShotIdsRef.current.has(s.alertId));
    if (newShots.length > 0) {
      newShots.forEach((s) => seenShotIdsRef.current.add(s.alertId));
      setShotPopupQueue((prev) => [...prev, ...newShots]);
    }
  }, []);

  useEffect(() => {
    setPendingVote(null);
  }, [state?.round, state?.status]);

  // Notifica fechamento da aba/janela para saída automática
  useEffect(() => {
    if (!session) return undefined;
    const handlePageHide = () => {
      api.notifyWindowClosed(roomCode, session);
    };
    window.addEventListener('pagehide', handlePageHide);
    return () => window.removeEventListener('pagehide', handlePageHide);
  }, [roomCode, session]);

  // Polling contínuo
  useEffect(() => {
    if (!session) return undefined;
    let active = true;
    let timerId;

    const poll = async () => {
      try {
        const res = await api.getState(roomCode, session, versionRef.current);
        if (!active) return;
        if (!res.unchanged && res.state) {
          applyState(res.state);
        }
        setError('');
      } catch (err) {
        if (!active) return;
        if (err.code === 'KICKED' || err.status === 401 || err.status === 404) {
          clearSession(roomCode);
          setSession(null);
          setState(null);
        }
        setError(err.message);
      } finally {
        if (active) {
          timerId = setTimeout(poll, POLL_INTERVAL_MS);
        }
      }
    };

    poll();
    return () => {
      active = false;
      clearTimeout(timerId);
    };
  }, [roomCode, session, applyState]);

  const runAction = async (fn) => {
    setBusy(true);
    setError('');
    try {
      const res = await fn();
      if (res?.state) applyState(res.state);
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleExitRoom = async () => {
    if (session) {
      await api.leaveRoom(roomCode, session);
      clearSession(roomCode);
    }
    onLeave();
  };

  if (!session) {
    const handleQuickJoin = async (e) => {
      e.preventDefault();
      setBusy(true);
      setError('');
      try {
        const finalName = joinName.trim() || generateRandomGamerName();
        const { session: newSession, state: initialState } = await api.joinRoom(
          roomCode,
          finalName,
          joinAvatar
        );
        saveSession(roomCode, newSession);
        setSession(newSession);
        applyState(initialState);
      } catch (err) {
        setError(err.message);
      } finally {
        setBusy(false);
      }
    };

    return (
      <main className="home-arena-bg">
        <div className="home-card gartic-card">
          <h2>Entrar na Sala {roomCode}</h2>
          <div className="avatar-picker">
            <div className="avatar-preview-wrap">
              <div
                className="avatar-preview-circle"
                style={{ backgroundColor: joinAvatar.bg }}
                onClick={() => setJoinAvatar(getRandomAvatar())}
              >
                <span>{getAvatarEmoji(joinAvatar.iconId)}</span>
              </div>
              <button
                type="button"
                className="avatar-reroll-btn"
                onClick={() => setJoinAvatar(getRandomAvatar())}
              >
                🎲
              </button>
            </div>
          </div>
          <form className="stack" onSubmit={handleQuickJoin}>
            <input
              type="text"
              maxLength={24}
              placeholder="Seu apelido (vazio = aleatório)"
              value={joinName}
              onChange={(e) => setJoinName(e.target.value)}
            />
            <button type="submit" className="btn-gold full-width" disabled={busy}>
              {busy ? 'Entrando...' : 'Entrar na Mesa'}
            </button>
            <button type="button" className="btn-ghost" onClick={onLeave}>
              Voltar
            </button>
          </form>
          {error && <div className="alert-error">{error}</div>}
        </div>
      </main>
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

  const isImportantRound = state.roundCategory === 'important';
  const confirmedVote = me?.roundVote || null;
  const activeVote = confirmedVote || pendingVote;
  const voteLocked = Boolean(confirmedVote) || state.status === 'finished';

  const currentCardPopup = cardPopupQueue[0] || null;
  const currentShotPopup = shotPopupQueue[0] || null;

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(state.code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1600);
  };

  // Jogar carta arrastando para cima
  const handleDragPlayCard = async (card) => {
    if (!card || me?.playedThisRound || state.status === 'finished') return;
    const otherPlayers = state.players.filter((p) => p.id !== me?.id);
    if (TARGET_REQUIRED_CARDS.has(card.id) && otherPlayers.length > 0) {
      setQuickTargetCard(card);
      return;
    }
    await runAction(() => api.playCard(roomCode, session, card.instanceId, null));
  };

  const handleConfirmQuickTarget = async (targetId) => {
    if (!quickTargetCard) return;
    const cardToPlay = quickTargetCard;
    setQuickTargetCard(null);
    await runAction(() => api.playCard(roomCode, session, cardToPlay.instanceId, targetId));
  };

  const handlePlaySelectedCard = async () => {
    if (!selectedHandCard) return;
    const ok = await runAction(() =>
      api.playCard(roomCode, session, selectedHandCard.instanceId, selectedTarget || null)
    );
    if (ok) {
      setSelectedHandCard(null);
      setSelectedTarget('');
    }
  };

  const handleConfirmVote = async () => {
    if (!pendingVote || voteLocked || busy) return;
    const ok = await runAction(() => api.recordOutcome(roomCode, session, pendingVote));
    if (ok) setPendingVote(null);
  };

  const handleKickPlayer = async (targetPlayerId) => {
    const ok = await runAction(() => api.ownerKickPlayer(roomCode, session, targetPlayerId));
    if (ok) setInspectedPlayerId(null);
  };

  return (
    <div className="wb-shell">
      <main className="wb-arena">
        {/* HUD Superior */}
        <header className="wb-top-hud">
          <div className="hud-group">
            <button
              className="hud-icon-btn leave-btn"
              onClick={handleExitRoom}
              title="Sair da sala"
              aria-label="Sair da sala"
            >
              ✕
            </button>
            <button
              className="hud-pill code-pill"
              onClick={handleCopyCode}
              title="Copiar código da sala"
            >
              <span>SALA</span>
              <strong>{state.code}</strong>
              <small>{copiedCode ? '✓' : '⧉'}</small>
            </button>
            <div className="hud-pill" title="Jogadores na sala">
              👥 <strong>{state.players.length}</strong>
            </div>
            <div className="hud-pill" title="Seus acertos no bolão">
              🏆 <strong>{me?.correctPicks ?? 0}</strong>
            </div>
            <div className="hud-pill" title="Seus shots tomados">
              🥃 <strong>{me?.shots ?? 0}</strong>
            </div>
          </div>

          <div className="hud-group">
            <div className="hud-pill subtle" title="Cartas padrão por mão">
              Mão: <strong>{state.defaultHandSize}🃏</strong>
            </div>
            <div className="hud-pill subtle" title="Limite de marcas para estourar">
              Limite: <strong>{state.maxMarks}♥</strong>
            </div>
            {isOwner && (
              <button
                className="hud-pill owner-pill"
                onClick={() => setDeckSidebarOpen(true)}
              >
                👑 Baralho ({state.totalConfiguredCards})
              </button>
            )}
            {!sidebarOpen && (
              <button
                className="hud-icon-btn"
                onClick={() => setSidebarOpen(true)}
                title="Abrir Placar, Histórico e Controles"
              >
                ❮
              </button>
            )}
          </div>
        </header>

        {error && <div className="floating-toast error">{error}</div>}

        {state.isCycleEndRound && state.status === 'playing' && (
          <div className="floating-toast warn">
            Fim do Ciclo {state.cycle}!{' '}
            {state.autoResolveCycle
              ? 'Ao avançar para o próximo ciclo, os shots e novas cartas serão aplicados automaticamente.'
              : 'Cartas restantes valem 1 shot cada.'}
          </div>
        )}

        {/* Palco Central: Oponentes com leques de cartas + Núcleo de Rodadas + Seu Perfil */}
        <div className="wb-arena-center">
          <PlayerCircle
            players={state.players}
            myId={session.playerId}
            isOwner={isOwner}
            busy={busy}
            status={state.status}
            round={state.round}
            maxRounds={state.maxRounds}
            cycle={state.cycle}
            maxCycles={state.maxCycles}
            isCycleEndRound={state.isCycleEndRound}
            roundCategory={state.roundCategory}
            autoResolveCycle={state.autoResolveCycle}
            maxMarks={state.maxMarks}
            deckCount={state.deckCount}
            discardCount={state.discardCount}
            revealHands={state.revealHands}
            onSelectPlayer={(id) => setInspectedPlayerId(id)}
            onStepRound={(nextRound) =>
              runAction(() => api.ownerSetRound(roomCode, session, nextRound))
            }
            onToggleCategory={(nextCat) =>
              runAction(() => api.ownerUpdateSettings(roomCode, session, { roundCategory: nextCat }))
            }
          />
        </div>

        {/* Leque Interativo da Sua Mão (arraste p/ cima p/ jogar, clique p/ analisar) */}
        <PlayerHandFan
          cards={me?.hand || []}
          playedThisRound={Boolean(me?.playedThisRound)}
          disabled={state.status === 'finished'}
          busy={busy}
          onPlayCard={handleDragPlayCard}
          onInspectCard={(card) => setSelectedHandCard(card)}
        />

        {/* Doca Inferior Compacta: Toggle exclusivo Acertei/Errei + Confirmar + Dica */}
        <footer className="wb-bottom-dock">
          <div className="dock-outcomes">
            <div
              className={`vote-toggle-group ${voteLocked ? 'is-locked' : ''}`}
              role="radiogroup"
              aria-label="Resultado do bolão na rodada"
            >
              <button
                type="button"
                role="radio"
                aria-checked={activeVote === 'correct'}
                className={`vote-toggle-opt hit ${activeVote === 'correct' ? 'selected' : ''}`}
                disabled={busy || voteLocked}
                onClick={() => setPendingVote('correct')}
              >
                ✓ Acertei
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={activeVote === 'miss'}
                className={`vote-toggle-opt miss ${activeVote === 'miss' ? 'selected' : ''}`}
                disabled={busy || voteLocked}
                onClick={() => setPendingVote('miss')}
                title={
                  isImportantRound
                    ? 'Errei (‼️ Importante = 1 shot)'
                    : 'Errei (⭕ Rápida = +1 marca)'
                }
              >
                ✕ Errei <span className="vote-cat-tag">{isImportantRound ? '‼️' : '⭕'}</span>
              </button>
            </div>

            <button
              type="button"
              className={`vote-confirm-btn ${confirmedVote ? 'confirmed' : ''}`}
              disabled={busy || voteLocked || !pendingVote}
              onClick={handleConfirmVote}
            >
              {confirmedVote ? '🔒 Confirmado' : 'Confirmar'}
            </button>
          </div>

          <span className="dock-gesture-hint">
            ⬆ Arraste uma carta p/ jogar • Clique p/ analisar
          </span>

          <div className="dock-status">
            <span className={`status-chip ${me?.playedThisRound ? 'used' : 'ready'}`}>
              {me?.playedThisRound ? 'Carta usada' : '1 carta livre'}
            </span>
          </div>
        </footer>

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
                  className="btn-gold full-width"
                  disabled={busy}
                  onClick={() => runAction(() => api.ownerCommand(roomCode, session, 'restart_match'))}
                >
                  Iniciar Nova Partida
                </button>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Painel Lateral Direito */}
      <RightSidebar
        state={state}
        isOwner={isOwner}
        isOpen={sidebarOpen}
        onToggleOpen={() => setSidebarOpen((prev) => !prev)}
        busy={busy}
        onSelectPlayer={(id) => setInspectedPlayerId(id)}
        onSetRound={(r) => runAction(() => api.ownerSetRound(roomCode, session, r))}
        onUpdateSettings={(settings) =>
          runAction(() => api.ownerUpdateSettings(roomCode, session, settings))
        }
        onCommand={(cmd, payload) =>
          runAction(() => api.ownerCommand(roomCode, session, cmd, payload))
        }
        onOpenDeckSidebar={() => setDeckSidebarOpen(true)}
      />

      {/* Seletor Rápido de Alvo ao arrastar cartas como Crash / Roubo! / Troca */}
      {quickTargetCard && (
        <div className="modal-backdrop" onClick={() => setQuickTargetCard(null)}>
          <div className="quick-target-modal" onClick={(e) => e.stopPropagation()}>
            <div className="inspect-header">
              <h3>Escolha o alvo de {quickTargetCard.name}</h3>
              <button className="btn-ghost btn-sm" onClick={() => setQuickTargetCard(null)}>
                ✕
              </button>
            </div>
            <p className="muted">{quickTargetCard.effect}</p>
            <div className="quick-target-list">
              {state.players
                .filter((p) => p.id !== me?.id)
                .map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="quick-target-btn"
                    disabled={busy}
                    onClick={() => handleConfirmQuickTarget(p.id)}
                  >
                    <span
                      className="tiny-avatar"
                      style={{ backgroundColor: p.avatar?.bg || '#2563eb' }}
                    >
                      {getAvatarEmoji(p.avatar?.iconId)}
                    </span>
                    <strong>{p.name}</strong>
                    <span className="muted">{p.marks}/{state.maxMarks}♥</span>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal de Análise Detalhada ao clicar em uma carta da mão */}
      {selectedHandCard && (
        <div className="modal-backdrop" onClick={() => setSelectedHandCard(null)}>
          <div className="play-modal" onClick={(e) => e.stopPropagation()}>
            <div className="inspect-header">
              <h3>{selectedHandCard.name}</h3>
              <button className="btn-ghost btn-sm" onClick={() => setSelectedHandCard(null)}>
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
                className="btn-gold btn-lg full-width"
                disabled={busy || me?.playedThisRound || state.status === 'finished'}
                onClick={handlePlaySelectedCard}
              >
                {me?.playedThisRound
                  ? 'Limite de 1 carta/rodada atingido'
                  : `Jogar Carta (Custo ${selectedHandCard.cost}♥)`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Inspeção do Jogador */}
      <PlayerInspectModal
        player={inspectedPlayer}
        maxMarks={state.maxMarks}
        isMe={inspectedPlayer?.id === me?.id}
        isOwner={isOwner}
        revealHands={state.revealHands}
        busy={busy}
        onClose={() => setInspectedPlayerId(null)}
        onOwnerMarks={(pid, payload) =>
          runAction(() => api.ownerSetPlayerMarks(roomCode, session, pid, payload))
        }
        onOwnerStats={(pid, payload) =>
          runAction(() => api.ownerSetPlayerStats(roomCode, session, pid, payload))
        }
        onOwnerKick={handleKickPlayer}
      />

      {/* Popup Global de Carta Jogada */}
      {currentCardPopup && (
        <PlayedCardPopup
          key={currentCardPopup.playId}
          playData={currentCardPopup}
          onDismiss={() => setCardPopupQueue((prev) => prev.slice(1))}
        />
      )}

      {/* Popup de Shots Obrigatórios */}
      {!currentCardPopup && currentShotPopup && (
        <ShotPopup
          key={currentShotPopup.alertId}
          alertData={currentShotPopup}
          onDismiss={() => setShotPopupQueue((prev) => prev.slice(1))}
        />
      )}

      {/* Catálogo Amplo do Baralho (Apenas Dono) */}
      {isOwner && (
        <DeckConfigSidebar
          isOpen={deckSidebarOpen}
          onClose={() => setDeckSidebarOpen(false)}
          catalog={state.catalog}
          deckConfig={state.deckConfig}
          totalConfiguredCards={state.totalConfiguredCards}
          busy={busy}
          onChangeCopies={(updates) =>
            runAction(() => api.ownerUpdateDeckConfig(roomCode, session, updates))
          }
        />
      )}
    </div>
  );
}