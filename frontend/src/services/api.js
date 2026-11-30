const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:3001').replace(/\/+$/, '');

let pendingSlowTimers = 0;
const coldStartListeners = new Set();

function notifyColdStart(isWaking) {
  coldStartListeners.forEach((cb) => cb(isWaking));
}

export function subscribeColdStart(listener) {
  coldStartListeners.add(listener);
  return () => coldStartListeners.delete(listener);
}

export function saveSession(roomCode, session) {
  sessionStorage.setItem(`tga_session_${roomCode.toUpperCase()}`, JSON.stringify(session));
}

export function loadSession(roomCode) {
  try {
    const raw = sessionStorage.getItem(`tga_session_${roomCode.toUpperCase()}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearSession(roomCode) {
  sessionStorage.removeItem(`tga_session_${roomCode.toUpperCase()}`);
}

async function request(path, { method = 'GET', body, session, silentColdStart = false, keepalive = false } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (session?.playerId && session?.playerToken) {
    headers['x-player-id'] = session.playerId;
    headers['x-player-token'] = session.playerToken;
  }

  let slowTriggered = false;
  const timer = !silentColdStart
    ? setTimeout(() => {
        slowTriggered = true;
        pendingSlowTimers += 1;
        notifyColdStart(true);
      }, 2500)
    : null;

  try {
    const response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      keepalive,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data.error || `Erro HTTP ${response.status}`);
      error.status = response.status;
      error.code = data.code || null;
      throw error;
    }
    return data;
  } catch (err) {
    if (err.name === 'TypeError') {
      throw new Error('Não foi possível conectar ao servidor. Verifique se o backend está online.');
    }
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
    if (slowTriggered) {
      pendingSlowTimers = Math.max(0, pendingSlowTimers - 1);
      if (pendingSlowTimers === 0) notifyColdStart(false);
    }
  }
}

export const api = {
  wakeUp: () => request('/api/health', { silentColdStart: false }).catch(() => null),

  createRoom: (playerName, avatar) =>
    request('/api/rooms', { method: 'POST', body: { playerName, avatar } }),

  joinRoom: (code, playerName, avatar) =>
    request(`/api/rooms/${encodeURIComponent(code.trim().toUpperCase())}/join`, {
      method: 'POST',
      body: { playerName, avatar }
    }),

  leaveRoom: (code, session) =>
    request(`/api/rooms/${encodeURIComponent(code)}/leave`, {
      method: 'POST',
      session,
      silentColdStart: true,
      keepalive: true
    }).catch(() => null),

  // Chamado ao fechar aba/navegador (keepalive garante envio mesmo após fechamento)
  notifyWindowClosed: (code, session) => {
    if (!session?.playerId || !session?.playerToken) return;
    fetch(`${API_BASE}/api/rooms/${encodeURIComponent(code)}/disconnect`, {
      method: 'POST',
      keepalive: true,
      headers: {
        'Content-Type': 'application/json',
        'x-player-id': session.playerId,
        'x-player-token': session.playerToken
      },
      body: JSON.stringify({
        playerId: session.playerId,
        playerToken: session.playerToken
      })
    }).catch(() => {});
  },

  getState: (code, session, version = 0) =>
    request(`/api/rooms/${encodeURIComponent(code)}/state?version=${version}`, {
      session,
      silentColdStart: version > 0
    }),

  playCard: (code, session, instanceId, targetPlayerId = null) =>
    request(`/api/rooms/${encodeURIComponent(code)}/play-card`, {
      method: 'POST',
      session,
      body: { instanceId, targetPlayerId }
    }),

  recordOutcome: (code, session, outcomeType, targetPlayerId = null) =>
    request(`/api/rooms/${encodeURIComponent(code)}/outcome`, {
      method: 'POST',
      session,
      body: { outcomeType, targetPlayerId }
    }),

  ownerSetRound: (code, session, round, resetPlayedFlags = true) =>
    request(`/api/rooms/${encodeURIComponent(code)}/owner/round`, {
      method: 'PATCH',
      session,
      body: { round, resetPlayedFlags }
    }),

  ownerUpdateSettings: (code, session, settings) =>
    request(`/api/rooms/${encodeURIComponent(code)}/owner/settings`, {
      method: 'PATCH',
      session,
      body: settings
    }),

  ownerKickPlayer: (code, session, targetPlayerId) =>
    request(`/api/rooms/${encodeURIComponent(code)}/owner/players/${targetPlayerId}`, {
      method: 'DELETE',
      session
    }),

  ownerSetPlayerMarks: (code, session, targetPlayerId, payload) =>
    request(`/api/rooms/${encodeURIComponent(code)}/owner/players/${targetPlayerId}/marks`, {
      method: 'PATCH',
      session,
      body: payload
    }),

  ownerSetPlayerStats: (code, session, targetPlayerId, payload) =>
    request(`/api/rooms/${encodeURIComponent(code)}/owner/players/${targetPlayerId}/stats`, {
      method: 'PATCH',
      session,
      body: payload
    }),

  ownerUpdateDeckConfig: (code, session, updates) =>
    request(`/api/rooms/${encodeURIComponent(code)}/owner/deck-config`, {
      method: 'PATCH',
      session,
      body: { updates }
    }),

  ownerCommand: (code, session, command, payload = {}) =>
    request(`/api/rooms/${encodeURIComponent(code)}/owner/commands`, {
      method: 'POST',
      session,
      body: { command, payload }
    })
};