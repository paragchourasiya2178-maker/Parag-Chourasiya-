import { useState, useEffect, useCallback } from 'react';
import { pingOnlineServer } from '../services/api';

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isChecking, setIsChecking] = useState<boolean>(false);

  const recheckConnection = useCallback(async (): Promise<boolean> => {
    setIsChecking(true);
    try {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setIsOnline(false);
        return false;
      }
      const reachable = await pingOnlineServer();
      setIsOnline(reachable);
      return reachable;
    } finally {
      setIsChecking(false);
    }
  }, []);

  useEffect(() => {
    void recheckConnection();

    const handleOnline = () => {
      void recheckConnection();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const interval = window.setInterval(() => {
      void recheckConnection();
    }, 20000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.clearInterval(interval);
    };
  }, [recheckConnection]);

  return { isOnline, isChecking, recheckConnection };
}
