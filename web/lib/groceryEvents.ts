'use client';

import {fetchAuthSession} from 'aws-amplify/auth';
import {useEffect, useRef, useState} from 'react';
import {env} from './env';

const RETRY_MAX_MS = 30_000;

type EventMessage = {
  type?: string;
  connectionTimeoutMs?: number;
  errors?: Array<{message?: string}>;
};

export function usePageVisible(): boolean {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const update = () => setVisible(document.visibilityState === 'visible');
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);
  return visible;
}

export function useGroceryListChanges(
  spaceId: string | null,
  listId: string | null,
  visible: boolean,
  refetch: () => Promise<unknown>,
) {
  const refetchRef = useRef(refetch);
  refetchRef.current = refetch;
  const wasHidden = useRef(false);

  useEffect(() => {
    if (!visible) {
      wasHidden.current = true;
      return;
    }
    if (wasHidden.current && spaceId && listId) {
      wasHidden.current = false;
      void refetchRef.current();
    }
    if (!spaceId || !listId) {
      return;
    }
    let timer: number | undefined;
    const stop = subscribeGroceryListChanges(spaceId, listId, () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void refetchRef.current();
      }, 1_000);
    });
    return () => {
      window.clearTimeout(timer);
      stop();
    };
  }, [visible, spaceId, listId]);
}

export function subscribeGroceryListChanges(spaceId: string, listId: string, onChange: () => void): () => void {
  const endpoint = env.NEXT_PUBLIC_GROCERY_EVENTS_HTTP_ENDPOINT;
  if (!endpoint || typeof window === 'undefined') {
    return () => {};
  }

  let stopped = false;
  let generation = 0;
  let socket: WebSocket | null = null;
  let retryTimer: number | undefined;
  let staleTimer: number | undefined;
  let attempt = 0;

  const clearTimers = () => {
    window.clearTimeout(retryTimer);
    window.clearTimeout(staleTimer);
    retryTimer = undefined;
    staleTimer = undefined;
  };

  const schedule = () => {
    if (stopped) {
      return;
    }
    attempt += 1;
    const cap = Math.min(RETRY_MAX_MS, 1_000 * 2 ** Math.min(attempt, 5));
    const delay = Math.round(cap * (0.5 + Math.random() * 0.5));
    retryTimer = window.setTimeout(() => {
      void connect();
    }, delay);
  };

  const connect = async () => {
    if (stopped) {
      return;
    }
    const gen = ++generation;
    clearTimers();
    socket?.close();
    socket = null;

    const token = await idToken();
    if (stopped || gen !== generation) {
      return;
    }
    if (!token) {
      schedule();
      return;
    }

    const httpUrl = new URL(endpoint);
    const realtimeHost = httpUrl.host.replace('.appsync-api.', '.appsync-realtime-api.');
    const authorization = {host: httpUrl.host, Authorization: token};
    const header = `header-${base64Url(JSON.stringify(authorization))}`;
    const next = new WebSocket(`wss://${realtimeHost}/event/realtime`, [header, 'aws-appsync-event-ws']);
    socket = next;
    let connectionTimeoutMs = 300_000;

    const armStale = (timeoutMs: number) => {
      window.clearTimeout(staleTimer);
      staleTimer = window.setTimeout(() => {
        if (socket === next) {
          next.close();
        }
      }, timeoutMs);
    };

    next.onopen = () => {
      if (gen !== generation) {
        next.close();
        return;
      }
      next.send(JSON.stringify({type: 'connection_init'}));
      armStale(10_000);
    };

    next.onmessage = (message) => {
      if (gen !== generation) {
        return;
      }
      const data = parseMessage(message.data);
      if (!data?.type) {
        return;
      }
      if (data.type === 'ka') {
        armStale(connectionTimeoutMs);
        return;
      }
      if (data.type === 'connection_ack') {
        connectionTimeoutMs = data.connectionTimeoutMs ?? connectionTimeoutMs;
        armStale(connectionTimeoutMs);
        next.send(JSON.stringify({
          type: 'subscribe',
          id: crypto.randomUUID(),
          channel: `/grocery/${spaceId}/${listId}`,
          authorization,
        }));
        return;
      }
      if (data.type === 'subscribe_success') {
        attempt = 0;
        return;
      }
      if (data.type === 'data') {
        onChange();
        return;
      }
      if (data.type.endsWith('_error')) {
        if (data.type === 'subscribe_error' && isForbidden(data)) {
          stopped = true;
        }
        next.close();
      }
    };

    next.onclose = () => {
      if (socket === next) {
        socket = null;
      }
      if (stopped || gen !== generation) {
        return;
      }
      schedule();
    };
  };

  void connect();

  return () => {
    stopped = true;
    generation += 1;
    clearTimers();
    socket?.close();
    socket = null;
  };
}

async function idToken(): Promise<string | null> {
  try {
    return await Promise.race([
      fetchAuthSession().then((session) => session.tokens?.idToken?.toString() ?? null),
      new Promise<null>((resolve) => {
        window.setTimeout(() => resolve(null), 5_000);
      }),
    ]);
  } catch {
    return null;
  }
}

function parseMessage(raw: unknown): EventMessage | null {
  if (typeof raw !== 'string') {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return null;
    }
    return parsed as EventMessage;
  } catch {
    return null;
  }
}

function isForbidden(message: EventMessage): boolean {
  return message.errors?.some((error) => error.message === 'Forbidden') ?? false;
}

function base64Url(value: string): string {
  return btoa(value).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}
