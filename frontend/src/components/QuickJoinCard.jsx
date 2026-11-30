import React, { useState } from 'react';
import {
  getAvatarEmoji,
  getRandomAvatar,
  generateRandomGamerName
} from '../data/avatars.js';

export default function QuickJoinCard({ roomCode, busy, error, onJoin, onBack }) {
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState(() => getRandomAvatar());

  const handleSubmit = (e) => {
    e.preventDefault();
    onJoin(name.trim() || generateRandomGamerName(), avatar);
  };

  return (
    <main className="home-arena-bg">
      <div className="home-card gartic-card">
        <h2>Entrar na Sala {roomCode}</h2>
        <div className="avatar-picker">
          <div className="avatar-preview-wrap">
            <div
              className="avatar-preview-circle"
              style={{ backgroundColor: avatar.bg }}
              onClick={() => setAvatar(getRandomAvatar())}
            >
              <span>{getAvatarEmoji(avatar.iconId)}</span>
            </div>
            <button
              type="button"
              className="avatar-reroll-btn"
              onClick={() => setAvatar(getRandomAvatar())}
            >
              🎲
            </button>
          </div>
        </div>

        <form className="stack" onSubmit={handleSubmit}>
          <input
            type="text"
            maxLength={24}
            placeholder="Seu apelido (vazio = aleatório)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={busy}
          />
          <button type="submit" className="btn-gold full-width" disabled={busy}>
            {busy ? 'Entrando...' : 'Entrar na Mesa'}
          </button>
          <button type="button" className="btn-ghost" onClick={onBack}>
            Voltar
          </button>
        </form>

        {error && <div className="alert-error">{error}</div>}
      </div>
    </main>
  );
}