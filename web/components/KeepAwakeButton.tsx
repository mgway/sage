'use client';

import {Lightbulb} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {Button} from '@/components/ui/button';

export function KeepAwakeButton() {
  const [supported, setSupported] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const sentinelRef = useRef<WakeLockSentinel | null>(null);

  useEffect(() => {
    setSupported(typeof navigator !== 'undefined' && 'wakeLock' in navigator);
  }, []);

  useEffect(() => {
    if (!supported || !enabled) {
      return;
    }
    let cancelled = false;

    async function acquire() {
      if (cancelled || sentinelRef.current) {
        return;
      }
      try {
        const sentinel = await navigator.wakeLock.request('screen');
        if (cancelled) {
          void sentinel.release();
          return;
        }
        sentinelRef.current = sentinel;
        sentinel.addEventListener('release', () => {
          if (sentinelRef.current === sentinel) {
            sentinelRef.current = null;
          }
        });
      } catch {
        if (!cancelled) {
          setEnabled(false);
        }
      }
    }

    function onVisibilityChange() {
      if (document.visibilityState === 'visible') {
        void acquire();
      }
    }

    void acquire();
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      const sentinel = sentinelRef.current;
      sentinelRef.current = null;
      if (sentinel) {
        void sentinel.release();
      }
    };
  }, [supported, enabled]);

  if (!supported) {
    return null;
  }

  return (
    <Button
      type="button"
      variant={enabled ? 'default' : 'ghost'}
      size="sm"
      className="px-2"
      aria-pressed={enabled}
      aria-label={enabled ? 'Allow screen to sleep' : 'Keep screen awake'}
      title={enabled ? 'Screen awake' : 'Keep screen awake'}
      onClick={() => setEnabled((value) => !value)}
    >
      <Lightbulb className="h-5 w-5" aria-hidden />
    </Button>
  );
}
