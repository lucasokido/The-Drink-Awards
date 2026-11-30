import { useCallback, useEffect, useRef, useState } from 'react';
import { api, clearSession, loadSession, saveSession } from '../services/api.js';

const POLL_INTERVAL_MS = 1200;

export function useRoomSync(roomCode, { onStateUpdate, onSessionLost } = {}) {
  const [session, setSession] = useState(() => loadSession(roomCode));
  const [state, setState] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const versionRef = useRef(0);

  const applyState = useCallback(
    (nextState) => {
      if (!nextState) return;
      versionRef.current = nextState.version;
      setState(nextState);
      onStateUpdate?.(nextState);
    },
    [onStateUpdate]
  );

  // Soft disconnect ao fechar aba/janela
  useEffect(() => {
    if (!session) return undefined;
    const handlePageHide = () => api.notifyWindowClosed(roomCode, session);
    window.addEventListener('pagehide', handlePageHide);
    return () => window.removeEventListener('pagehide', handlePageHide);
  }, [roomCode, session]);

  // Short Polling contínuo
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
          versionRef.current = 0;
          setSession(null);
          setState(null);
          onSessionLost?.();
        }
        setError(err.message);
      } finally {
        if (active) timerId = setTimeout(poll, POLL_INTERVAL_MS);
      }
    };

    poll();
    return () => {
      active = false;
      clearTimeout(timerId);
    };
  }, [roomCode, session, applyState, onSessionLost]);

  const runAction = useCallback(
    async (actionFn) => {
      setBusy(true);
      setError('');
      try {
        const res = await actionFn();
        if (res?.state) applyState(res.state);
        return true;
      } catch (err) {
        setError(err.message);
        return false;
      } finally {
        setBusy(false);
      }
    },
    [applyState]
  );

  const joinRoomDirect = useCallback(
    async (playerName, avatar) => {
      setBusy(true);
      setError('');
      try {
        const { session: newSession, state: initialState } = await api.joinRoom(
          roomCode,
          playerName,
          avatar
        );
        saveSession(roomCode, newSession);
        setSession(newSession);
        applyState(initialState);
        return true;
      } catch (err) {
        setError(err.message);
        return false;
      } finally {
        setBusy(false);
      }
    },
    [roomCode, applyState]
  );

  const leaveRoomExplicit = useCallback(async () => {
    if (session) {
      await api.leaveRoom(roomCode, session);
      clearSession(roomCode);
      onSessionLost?.();
    }
  }, [roomCode, session, onSessionLost]);

  return {
    session,
    state,
    error,
    busy,
    runAction,
    joinRoomDirect,
    leaveRoomExplicit
  };
}