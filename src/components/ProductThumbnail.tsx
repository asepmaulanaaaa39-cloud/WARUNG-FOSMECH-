import { Image as ImageIcon } from 'lucide-react';
import { useEffect, useState } from 'react';

interface ProductThumbnailProps {
  src?: string;
  alt: string;
  className?: string;
  iconSize?: 'sm' | 'md';
  fit?: 'cover' | 'contain';
}

export function ProductThumbnail({
  src,
  alt,
  className = 'w-10 h-10 rounded-md',
  iconSize = 'sm',
  fit = 'cover',
}: ProductThumbnailProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const showImage = Boolean(src && src.trim() && !failed);

  return (
    <div
      className={`overflow-hidden bg-slate-100 flex items-center justify-center shrink-0 ${className}`}
    >
      {showImage ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={`w-full h-full ${fit === 'contain' ? 'object-contain' : 'object-cover'}`}
        />
      ) : (
        <ImageIcon
          className={`${iconSize === 'md' ? 'w-6 h-6' : 'w-4 h-4'} text-slate-400`}
          aria-hidden="true"
        />
      )}
    </div>
  );
}
