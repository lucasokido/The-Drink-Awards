import React, { useEffect, useState } from 'react';
import Home from './pages/Home.jsx';
import Room from './pages/Room.jsx';
import { api, subscribeColdStart } from './services/api.js';

function getRoomCodeFromHash() {
  const match = window.location.hash.match(/^#\/room\/([A-Za-z0-9]+)/);
  return match ? match[1].toUpperCase() : null;
}

export default function App() {
  const [roomCode, setRoomCode] = useState(getRoomCodeFromHash);
  const [wakingServer, setWakingServer] = useState(false);

  useEffect(() => {
    const unsub = subscribeColdStart(setWakingServer);
    // Ping leve para acordar o Render logo na abertura
    api.wakeUp();

    const onHashChange = () => setRoomCode(getRoomCodeFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => {
      unsub();
      window.removeEventListener('hashchange', onHashChange);
    };
  }, []);

  const navigateToRoom = (code) => {
    const upper = code.toUpperCase();
    window.location.hash = `#/room/${upper}`;
    setRoomCode(upper);
  };

  const navigateHome = () => {
    window.location.hash = '#/';
    setRoomCode(null);
  };

  return (
    <>
      {wakingServer && (
        <div className="cold-start-banner">
          <span className="spinner" />
          Conectando ao servidor no Render... No plano gratuito, o primeiro acesso pode levar alguns segundos para acordar.
        </div>
      )}

      {roomCode ? (
        <Room roomCode={roomCode} onLeave={navigateHome} />
      ) : (
        <Home onEnterRoom={navigateToRoom} />
      )}
    </>
  );
}