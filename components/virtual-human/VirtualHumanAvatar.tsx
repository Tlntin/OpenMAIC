'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';
import { useSettingsStore } from '@/lib/store/settings';

export function VirtualHumanAvatar({
  src,
  fallback,
  alt = '',
  className,
  enabled = true,
}: {
  src?: string;
  fallback: string;
  alt?: string;
  className?: string;
  enabled?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const zoom = useSettingsStore((s) => s.virtualHumanAvatarZoom);
  const positionY = useSettingsStore((s) => s.virtualHumanAvatarPositionY);
  const avatarId = useSettingsStore((s) => s.virtualHumanAvatarId);
  const crop = useSettingsStore((s) => s.virtualHumanAvatarCrops[avatarId]);
  const effectiveZoom = crop?.zoom ?? zoom;
  const effectivePositionY = crop?.positionY ?? positionY;
  const imageSrc = enabled && src && !failed ? src : fallback;

  return (
    <img
      src={imageSrc}
      alt={alt}
      onError={() => setFailed(true)}
      className={cn('size-full object-cover', enabled && src && !failed && 'transition-transform', className)}
      style={
        enabled && src && !failed
          ? { transform: `scale(${effectiveZoom})`, objectPosition: `center ${effectivePositionY}%` }
          : undefined
      }
    />
  );
}
