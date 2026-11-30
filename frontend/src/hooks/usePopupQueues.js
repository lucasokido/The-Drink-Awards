import { useCallback, useRef, useState } from 'react';

export function usePopupQueues() {
  const [cardPopupQueue, setCardPopupQueue] = useState([]);
  const [shotPopupQueue, setShotPopupQueue] = useState([]);

  const seenPlayIdsRef = useRef(new Set());
  const seenShotIdsRef = useRef(new Set());
  const hasHydratedRef = useRef(false);

  const syncFromState = useCallback((nextState) => {
    if (!nextState) return;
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

  const resetQueues = useCallback(() => {
    hasHydratedRef.current = false;
    seenPlayIdsRef.current.clear();
    seenShotIdsRef.current.clear();
    setCardPopupQueue([]);
    setShotPopupQueue([]);
  }, []);

  const dismissCurrentCard = useCallback(() => {
    setCardPopupQueue((prev) => prev.slice(1));
  }, []);

  const dismissCurrentShot = useCallback(() => {
    setShotPopupQueue((prev) => prev.slice(1));
  }, []);

  return {
    currentCardPopup: cardPopupQueue[0] || null,
    currentShotPopup: shotPopupQueue[0] || null,
    syncFromState,
    resetQueues,
    dismissCurrentCard,
    dismissCurrentShot
  };
}