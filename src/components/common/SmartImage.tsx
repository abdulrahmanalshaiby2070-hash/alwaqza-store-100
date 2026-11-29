import React, { useState, useEffect } from 'react';
import { Package } from 'lucide-react';

interface SmartImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export const SmartImage: React.FC<SmartImageProps> = ({
  src,
  alt,
  className = '',
  fallbackLabel,
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-rose-50 via-gray-100 to-amber-50 text-rose-800/60 p-3 text-center select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <Package className="w-7 h-7 mb-1 stroke-1.5" />
        <span className="text-[10px] font-bold text-gray-500 line-clamp-2 max-w-[90%]">
          {fallbackLabel || alt || 'متجر الوقزة'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
};
