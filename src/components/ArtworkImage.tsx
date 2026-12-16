import React, { useState } from 'react';
import { AudioLines } from 'lucide-react';

interface ArtworkImageProps {
  src?: string;
  alt: string;
  title?: string;
  className?: string;
}

export const ArtworkImage: React.FC<ArtworkImageProps> = ({
  src,
  alt,
  title,
  className = 'w-full h-full object-cover',
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#202020] via-[#181818] to-[#101010] text-white/75 p-4 text-center select-none"
        aria-label={alt}
      >
        <AudioLines className="w-8 h-8 text-[#FACC15] mb-2 opacity-90" />
        {title && (
          <span className="text-xs font-medium tracking-tight line-clamp-2 text-white/80">
            {title}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
