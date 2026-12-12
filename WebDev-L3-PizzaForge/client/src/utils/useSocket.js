import { useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { getToken } from './api.js';

/**
 * Subscribes to real-time events from the server.
 *   useSocket('user',  { 'order:updated': (order) => ... })
 *   useSocket('admin', { 'order:new': ..., 'inventory:updated': ... })
 * Pages also poll every ~15s as a fallback, so updates arrive even if WebSockets are blocked.
 */
export function useSocket(scope, handlers, enabled = true) {
  const ref = useRef(handlers);
  ref.current = handlers;

  useEffect(() => {
    const token = getToken(scope);
    if (!enabled || !token) return undefined;
    const socket = io({ auth: { token }, transports: ['websocket', 'polling'] });
    const events = Object.keys(ref.current);
    events.forEach((ev) => socket.on(ev, (payload) => ref.current[ev]?.(payload)));
    return () => socket.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, enabled]);
}

/** Runs `fn` every `ms` while the tab is visible. */
export function usePolling(fn, ms, enabled = true) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    if (!enabled) return undefined;
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') ref.current();
    }, ms);
    return () => clearInterval(id);
  }, [ms, enabled]);
}
