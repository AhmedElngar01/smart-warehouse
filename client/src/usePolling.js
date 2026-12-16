import { useEffect, useRef } from 'react';

export function usePolling(callback, onError, intervalMs = 5000, enabled = true) {
  const callbackRef = useRef(callback);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    callbackRef.current = callback;
    onErrorRef.current = onError;
  }, [callback, onError]);

  useEffect(() => {
    if (!enabled) return undefined;
    let running = false;
    const interval = window.setInterval(async () => {
      if (running || document.visibilityState !== 'visible') return;
      running = true;
      try {
        await callbackRef.current();
      } catch (error) {
        onErrorRef.current(error);
      } finally {
        running = false;
      }
    }, intervalMs);
    return () => window.clearInterval(interval);
  }, [enabled, intervalMs]);
}
