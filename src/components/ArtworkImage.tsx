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
        className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#0F6CBD]/20 via-[#252525] to-[#1C1C1C] text-[#F5F5F5]/80 p-4 text-center select-none"
        aria-label={alt}
      >
        <AudioLines className="w-8 h-8 text-[#50B0F0] mb-2 opacity-90" />
        {title && (
          <span className="text-xs font-medium tracking-tight line-clamp-2 text-[#F5F5F5]/85">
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
