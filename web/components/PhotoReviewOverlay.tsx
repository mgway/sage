'use client';

import {useEffect, useRef, useState} from 'react';
import {Button} from '@/components/ui/button';
import type {RecipePhoto} from '@/lib/types';

export function PhotoReviewOverlay({photo, onClose}: {photo: RecipePhoto; onClose: () => void}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{dx: number; dy: number} | null>(null);
  const [position, setPosition] = useState({x: 24, y: 80});
  const [frame, setFrame] = useState<{width: number; height: number} | null>(null);

  useEffect(() => {
    const image = new Image();
    let cancelled = false;
    image.onload = () => {
      if (cancelled || !image.naturalWidth || !image.naturalHeight) {
        return;
      }
      const headerHeight = headerRef.current?.offsetHeight ?? 45;
      const ratio = image.naturalWidth / image.naturalHeight;
      const maxWidth = Math.min(640, window.innerWidth - 48);
      const maxImageHeight = Math.max(160, window.innerHeight - headerHeight - 96);
      let width = maxWidth;
      let imageHeight = width / ratio;
      if (imageHeight > maxImageHeight) {
        imageHeight = maxImageHeight;
        width = imageHeight * ratio;
      }
      width = Math.round(width);
      const height = Math.round(imageHeight + headerHeight);
      setFrame({width, height});
      setPosition({
        x: Math.max(16, window.innerWidth - width - 24),
        y: 80,
      });
    };
    image.src = photo.url;
    return () => {
      cancelled = true;
    };
  }, [photo.url]);

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel || !frame) {
      return;
    }
    const observer = new ResizeObserver(() => {
      const width = Math.round(panel.offsetWidth);
      const height = Math.round(panel.offsetHeight);
      setFrame((current) => current && current.width === width && current.height === height ? current : {width, height});
    });
    observer.observe(panel);
    return () => observer.disconnect();
  }, [frame]);

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest('button')) {
      return;
    }
    if (!panelRef.current) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {dx: event.clientX - position.x, dy: event.clientY - position.y};
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!drag.current) {
      return;
    }
    setPosition({
      x: event.clientX - drag.current.dx,
      y: event.clientY - drag.current.dy,
    });
  }

  function onPointerUp() {
    drag.current = null;
  }

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="Recipe photo"
      className="fixed z-40 flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl"
      style={{
        left: position.x,
        top: position.y,
        width: frame?.width ?? 320,
        height: frame?.height ?? 240,
        resize: 'both',
        minWidth: 240,
        minHeight: 180,
      }}
    >
      <div
        ref={headerRef}
        className="flex cursor-move items-center justify-between gap-3 border-b border-slate-200 px-3 py-2"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
      >
        <p className="text-sm font-medium">Recipe photo</p>
        <Button type="button" variant="outline" size="sm" onClick={onClose}>Close</Button>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photo.url} alt="" className="min-h-0 w-full flex-1 object-contain" />
    </div>
  );
}
