'use client';

import { useSyncExternalStore } from 'react';
import { Globe2, Network } from 'lucide-react';
import { useI18n } from '@/lib/hooks/use-i18n';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

const LAN_APP_URL = process.env.NEXT_PUBLIC_LAN_APP_URL?.trim();
const PUBLIC_APP_URL = process.env.NEXT_PUBLIC_PUBLIC_APP_URL?.trim();

type NetworkMode = 'lan' | 'public';

function resolvedOrigin(value: string | undefined): string | null {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

export function NetworkModeSwitcher() {
  const { t } = useI18n();
  const currentOrigin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => null,
  );

  const lanOrigin = resolvedOrigin(LAN_APP_URL);
  const publicOrigin = resolvedOrigin(PUBLIC_APP_URL);
  if (!lanOrigin && !publicOrigin) return null;

  const mode: NetworkMode = currentOrigin && lanOrigin === currentOrigin ? 'lan' : 'public';
  const targetFor = (nextMode: NetworkMode) => {
    const origin = nextMode === 'lan' ? lanOrigin : publicOrigin;
    if (!origin || origin === currentOrigin) return;
    const target = new URL(window.location.href);
    target.protocol = new URL(origin).protocol;
    target.host = new URL(origin).host;
    window.location.assign(target.toString());
  };

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          className="p-2 rounded-full text-gray-400 dark:text-gray-500 hover:bg-white dark:hover:bg-gray-700 hover:text-gray-800 dark:hover:text-gray-200 hover:shadow-sm transition-all"
          aria-label={t('networkMode.title')}
          title={t('networkMode.title')}
        >
          {mode === 'lan' ? <Network className="w-4 h-4" /> : <Globe2 className="w-4 h-4" />}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-64">
        <DropdownMenuLabel>{t('networkMode.title')}</DropdownMenuLabel>
        <DropdownMenuItem
          disabled={!lanOrigin}
          onSelect={() => targetFor('lan')}
          className={cn('cursor-pointer items-start gap-2', mode === 'lan' && 'bg-primary/10')}
        >
          <Network className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <span className="block">{t('networkMode.lan')}</span>
            <span className="block text-xs text-muted-foreground">{t('networkMode.lanHint')}</span>
          </span>
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={!publicOrigin}
          onSelect={() => targetFor('public')}
          className={cn('cursor-pointer items-start gap-2', mode === 'public' && 'bg-primary/10')}
        >
          <Globe2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <span className="block">{t('networkMode.public')}</span>
            <span className="block text-xs text-muted-foreground">{t('networkMode.publicHint')}</span>
          </span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <p className="px-2 py-1.5 text-xs leading-4 text-amber-700 dark:text-amber-300">
          {t('networkMode.lanAvatarWarning')}
        </p>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
