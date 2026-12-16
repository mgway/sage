'use client';

import {useEffect, useState} from 'react';

export function RecipeImage({
  src,
  fallback,
  alt,
  className,
}: {
  src: string;
  fallback?: string | null;
  alt: string;
  className?: string;
}) {
  const [current, setCurrent] = useState(src);

  useEffect(() => {
    setCurrent(src);
  }, [src]);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={current}
      alt={alt}
      className={className}
      onError={() => {
        if (fallback && current !== fallback) {
          setCurrent(fallback);
        }
      }}
    />
  );
}
