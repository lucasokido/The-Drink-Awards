import React, { useState } from 'react';
import { api, saveSession } from '../services/api.js';
import {
  AVATAR_ICONS,
  AVATAR_COLORS,
  getAvatarEmoji,
  getRandomAvatar,
  generateRandomGamerName
} from '../data/avatars.js';

export default function Home({ onEnterRoom }) {
  const [avatar, setAvatar] = useState(() => getRandomAvatar());
  const [playerName, setPlayerName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const currentIconIdx = Math.max(
    0,
    AVATAR_ICONS.findIndex((i) => i.id === avatar.iconId)
  );

  const cycleIcon = (step) => {
    const nextIdx = (currentIconIdx + step + AVATAR_ICONS.length) % AVATAR_ICONS.length;
    setAvatar((prev) => ({ ...prev, iconId: AVATAR_ICONS[nextIdx].id }));
  };

  const cycleColor = () => {
    const idx = AVATAR_COLORS.indexOf(avatar.bg);
    const nextBg = AVATAR_COLORS[(idx + 1) % AVATAR_COLORS.length];
    setAvatar((prev) => ({ ...prev, bg: nextBg }));
  };

  const rollAvatar = () => setAvatar(getRandomAvatar());
  const rollName = () => setPlayerName(generateRandomGamerName());

  const getFinalName = () => playerName.trim() || generateRandomGamerName();

  const handleCreateRoom = async () => {
    setError('');
    setLoading(true);
    try {
      const { session } = await api.createRoom(getFinalName(), avatar);
      saveSession(session.roomCode, session);
      onEnterRoom(session.roomCode);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleJoinRoom = async (e) => {
    e.preventDefault();
    const cleanCode = roomCode.trim().toUpperCase();
    if (!cleanCode) {
      setError('Digite o código da sala para entrar.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const { session } = await api.joinRoom(cleanCode, getFinalName(), avatar);
      saveSession(session.roomCode, session);
      onEnterRoom(session.roomCode);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="home-arena-bg">
      <div className="home-card gartic-card">
        <div className="home-brand">
          <span className="brand-kicker">THE GAME AWARDS</span>
          <h1>O Jogo de Cartas</h1>
        </div>

        {/* Seletor / Roleta de Avatar estilo Gartic Phone */}
        <div className="avatar-picker">
          <button
            type="button"
            className="avatar-arrow"
            onClick={() => cycleIcon(-1)}
            aria-label="Ícone anterior"
          >
            ◀
          </button>

          <div className="avatar-preview-wrap">
            <div
              className="avatar-preview-circle"
              style={{ backgroundColor: avatar.bg }}
              onClick={cycleColor}
              title="Clique para trocar a cor de fundo"
            >
              <span>{getAvatarEmoji(avatar.iconId)}</span>
            </div>
            <button
              type="button"
              className="avatar-reroll-btn"
              onClick={rollAvatar}
              title="Roletar ícone e cor"
            >
              🎲
            </button>
          </div>

          <button
            type="button"
            className="avatar-arrow"
            onClick={() => cycleIcon(1)}
            aria-label="Próximo ícone"
          >
            ▶
          </button>
        </div>
        <p className="avatar-hint">
          Toque no ícone p/ mudar a cor ou em 🎲 para roletar
        </p>

        {/* Nome opcional com botão de nome semi-aleatório */}
        <div className="name-input-row">
          <input
            type="text"
            maxLength={24}
            placeholder="Seu apelido (vazio = aleatório)"
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            disabled={loading}
          />
          <button
            type="button"
            className="btn-secondary"
            onClick={rollName}
            title="Gerar nome aleatório"
            disabled={loading}
          >
            🎲
          </button>
        </div>

        <button
          className="btn-gold btn-lg full-width"
          onClick={handleCreateRoom}
          disabled={loading}
        >
          {loading ? 'Conectando...' : 'Criar Sala'}
        </button>

        <div className="divider">
          <span>ou entrar por código</span>
        </div>

        <form className="join-form" onSubmit={handleJoinRoom}>
          <input
            type="text"
            maxLength={8}
            placeholder="Código (ex.: K9P4X2)"
            value={roomCode}
            onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
            disabled={loading}
          />
          <button type="submit" className="btn-primary" disabled={loading}>
            Entrar
          </button>
        </form>

        {error && <div className="alert-error">{error}</div>}
      </div>
    </main>
  );
}