'use client';

import { useState, useCallback, useMemo, Fragment, useEffect, useRef } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  Image as ImageIcon,
  Video,
  Volume2,
  Mic,
  UserRound,
  Play,
  Pause,
  Search,
  SlidersHorizontal,
  ChevronRight,
} from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { useI18n } from '@/lib/hooks/use-i18n';
import { resolveASRProviderName } from '@/lib/audio/provider-display';
import { useSettingsStore } from '@/lib/store/settings';
import { IMAGE_PROVIDERS } from '@/lib/media/image-providers';
import { VIDEO_PROVIDERS } from '@/lib/media/video-providers';
import { CUSTOM_ASR_DEFAULT_LANGUAGES } from '@/lib/audio/constants';
import { ASR_PROVIDERS, getASRSupportedLanguages } from '@/lib/audio/constants';
import type { ImageProviderId, VideoProviderId } from '@/lib/media/types';
import type { ASRProviderId } from '@/lib/audio/types';
import { isCustomASRProvider } from '@/lib/audio/types';
import type { SettingsSection } from '@/lib/types/settings';

interface MediaPopoverProps {
  onSettingsOpen: (section: SettingsSection) => void;
}

// ─── Provider icon maps ───
const IMAGE_PROVIDER_ICONS: Record<string, string> = {
  seedream: '/logos/doubao.svg',
  'openai-image': '/logos/openai.svg',
  'qwen-image': '/logos/bailian.svg',
  'nano-banana': '/logos/gemini.svg',
  'grok-image': '/logos/grok.svg',
  'comfyui-image': '/logos/comfyui.svg',
};
const VIDEO_PROVIDER_ICONS: Record<string, string> = {
  seedance: '/logos/doubao.svg',
  kling: '/logos/kling.svg',
  veo: '/logos/gemini.svg',
  sora: '/logos/openai.svg',
  'grok-video': '/logos/grok.svg',
};

type TabId = 'image' | 'video' | 'tts' | 'asr' | 'virtual-human';

const TABS: Array<{ id: TabId; icon: LucideIcon; label: string }> = [
  { id: 'image', icon: ImageIcon, label: 'Image' },
  { id: 'video', icon: Video, label: 'Video' },
  { id: 'tts', icon: Volume2, label: 'TTS' },
  { id: 'asr', icon: Mic, label: 'ASR' },
  { id: 'virtual-human', icon: UserRound, label: 'Digital human' },
];

function providerModels<T extends { id: string; name: string }>(
  builtInModels: T[],
  config?: { customModels?: T[]; replaceBuiltInModels?: boolean },
): T[] {
  const customModels = config?.customModels || [];
  if (config?.replaceBuiltInModels && customModels.length > 0) {
    return customModels;
  }
  return [...builtInModels, ...customModels];
}

export function MediaPopover({ onSettingsOpen }: MediaPopoverProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>('image');
  const [avatarPreviewOpen, setAvatarPreviewOpen] = useState(false);

  // ─── Store ───
  const imageGenerationEnabled = useSettingsStore((s) => s.imageGenerationEnabled);
  const videoGenerationEnabled = useSettingsStore((s) => s.videoGenerationEnabled);
  const ttsEnabled = useSettingsStore((s) => s.ttsEnabled);
  const asrEnabled = useSettingsStore((s) => s.asrEnabled);
  const virtualHumanEnabled = useSettingsStore((s) => s.virtualHumanEnabled);
  const setImageGenerationEnabled = useSettingsStore((s) => s.setImageGenerationEnabled);
  const setVideoGenerationEnabled = useSettingsStore((s) => s.setVideoGenerationEnabled);
  const setTTSEnabled = useSettingsStore((s) => s.setTTSEnabled);
  const setASREnabled = useSettingsStore((s) => s.setASREnabled);
  const setVirtualHumanEnabled = useSettingsStore((s) => s.setVirtualHumanEnabled);
  const selectedAvatarId = useSettingsStore((s) => s.virtualHumanAvatarId);
  const setVirtualHumanAvatarThumbUrl = useSettingsStore((s) => s.setVirtualHumanAvatarThumbUrl);
  const selectedVoiceId = useSettingsStore((s) => s.virtualHumanVoiceId);
  const virtualHumanAvatarSource = useSettingsStore((s) => s.virtualHumanAvatarSource);
  const virtualHumanCustomAvatar = useSettingsStore((s) => s.virtualHumanCustomAvatar);

  const imageProviderId = useSettingsStore((s) => s.imageProviderId);
  const imageModelId = useSettingsStore((s) => s.imageModelId);
  const imageProvidersConfig = useSettingsStore((s) => s.imageProvidersConfig);
  const setImageProvider = useSettingsStore((s) => s.setImageProvider);
  const setImageModelId = useSettingsStore((s) => s.setImageModelId);

  const videoProviderId = useSettingsStore((s) => s.videoProviderId);
  const videoModelId = useSettingsStore((s) => s.videoModelId);
  const videoProvidersConfig = useSettingsStore((s) => s.videoProvidersConfig);
  const setVideoProvider = useSettingsStore((s) => s.setVideoProvider);
  const setVideoModelId = useSettingsStore((s) => s.setVideoModelId);

  const asrProviderId = useSettingsStore((s) => s.asrProviderId);
  const asrLanguage = useSettingsStore((s) => s.asrLanguage);
  const asrProvidersConfig = useSettingsStore((s) => s.asrProvidersConfig);
  const setASRProvider = useSettingsStore((s) => s.setASRProvider);
  const setASRLanguage = useSettingsStore((s) => s.setASRLanguage);

  const [comfyWorkflows, setComfyWorkflows] = useState<Array<{ id: string; name: string }>>([]);
  const [virtualHumanInfo, setVirtualHumanInfo] = useState<{
    avatarId?: string;
    vcn?: string;
    avatarName?: string;
    voiceName?: string;
    voiceLanguage?: string;
    avatars?: Array<{ id: string; name: string; thumbUrl?: string; sex?: number }>;
    voices?: Array<{ id: string; name: string; language: string; audioUrl?: string; sex?: number }>;
  } | null>(null);
  const formatVoiceLanguage = useCallback(
    (language: string) =>
      /^(en|英语|英文|english)$/i.test(language) ? t('media.languageEnglish') : language,
    [t],
  );
  const displayedAvatarName =
    virtualHumanInfo?.avatars?.find((avatar) => avatar.id === selectedAvatarId)?.name ||
    virtualHumanInfo?.avatarName;
  const displayedVoice = virtualHumanInfo?.voices?.find((voice) => voice.id === selectedVoiceId);
  const displayedAvatarUrl =
    virtualHumanAvatarSource === 'custom'
      ? virtualHumanCustomAvatar
      : virtualHumanAvatarSource === 'default'
        ? '/avatars/teacher.png'
        : virtualHumanInfo?.avatars?.find(
            (avatar) => avatar.id === (selectedAvatarId || virtualHumanInfo.avatarId),
          )?.thumbUrl;
  useEffect(() => {
    fetch('/api/comfyui-workflows')
      .then((r) => r.json())
      .then((d) => setComfyWorkflows(d.workflows || []))
      .catch(() => setComfyWorkflows([]));
  }, []);

  useEffect(() => {
    fetch('/api/xfyun/avatar-config')
      .then((r) => r.json())
      .then((data) => {
        setVirtualHumanInfo(data.enabled ? data : null);
        const selectedId = selectedAvatarId || data.avatarId;
        const selected = data.avatars?.find((avatar: { id: string }) => avatar.id === selectedId);
        if (selected?.thumbUrl) setVirtualHumanAvatarThumbUrl(selected.thumbUrl);
      })
      .catch(() => setVirtualHumanInfo(null));
  }, [selectedAvatarId, setVirtualHumanAvatarThumbUrl]);

  const enabledMap: Record<TabId, boolean> = {
    image: imageGenerationEnabled,
    video: videoGenerationEnabled,
    tts: ttsEnabled && !virtualHumanEnabled,
    asr: asrEnabled,
    'virtual-human': virtualHumanEnabled,
  };

  const enabledCount = [
    imageGenerationEnabled,
    videoGenerationEnabled,
    ttsEnabled && !virtualHumanEnabled,
    asrEnabled,
    virtualHumanEnabled,
  ].filter(Boolean).length;

  const cfgOk = useCallback(
    (
      configs: Record<string, { apiKey?: string; isServerConfigured?: boolean }>,
      id: string,
      needsKey: boolean,
    ) => !needsKey || !!configs[id]?.apiKey || !!configs[id]?.isServerConfigured,
    [],
  );

  // ─── Grouped select data (only available providers) ───
  const imageGroups = useMemo(
    () =>
      Object.values(IMAGE_PROVIDERS)
        .filter((p) => cfgOk(imageProvidersConfig, p.id, p.requiresApiKey))
        .map((p) => {
          const items =
            p.id === 'comfyui-image'
              ? comfyWorkflows
              : providerModels(p.models, imageProvidersConfig[p.id]);

          return {
            groupId: p.id,
            groupName: p.name,
            groupIcon: IMAGE_PROVIDER_ICONS[p.id],
            available: true,
            // Map to a consistent format here
            items: items.map((m) => ({
              id: m.id,
              name: m.name,
            })),
          };
        }),
    [cfgOk, imageProvidersConfig, comfyWorkflows],
  );

  const videoGroups = useMemo(
    () =>
      Object.values(VIDEO_PROVIDERS)
        .filter((p) => cfgOk(videoProvidersConfig, p.id, p.requiresApiKey))
        .map((p) => ({
          groupId: p.id,
          groupName: p.name,
          groupIcon: VIDEO_PROVIDER_ICONS[p.id],
          available: true,
          items: providerModels(p.models, videoProvidersConfig[p.id]).map((m) => ({
            id: m.id,
            name: m.name,
          })),
        })),
    [cfgOk, videoProvidersConfig],
  );

  // ASR: built-in + custom providers
  const asrGroups = useMemo(() => {
    const groups: SelectGroupData[] = [];

    // Built-in providers
    for (const p of Object.values(ASR_PROVIDERS)) {
      if (!cfgOk(asrProvidersConfig, p.id, p.requiresApiKey)) continue;
      groups.push({
        groupId: p.id,
        // `p.name` is the registry label, which is Chinese for several
        // providers; resolve it the way the settings dialog does.
        groupName: resolveASRProviderName(p.id, t, p.name),
        groupIcon: p.icon,
        available: true,
        items: getASRSupportedLanguages(p.id).map((l) => ({
          id: l,
          name: l,
        })),
      });
    }

    // Custom providers — only show if at least one model is configured
    for (const [id, cfg] of Object.entries(asrProvidersConfig)) {
      if (!isCustomASRProvider(id)) continue;
      const customModels = cfg.customModels || [];
      if (customModels.length === 0) continue;
      const providerName = cfg.customName || id;
      groups.push({
        groupId: id,
        groupName: providerName,
        available: true,
        items: CUSTOM_ASR_DEFAULT_LANGUAGES.map((l) => ({ id: l, name: l })),
      });
    }

    return groups;
  }, [asrProvidersConfig, cfgOk, t]);

  // Auto-select first enabled tab on open
  const handleOpenChange = (isOpen: boolean) => {
    setOpen(isOpen);
    if (isOpen) {
      const first = (['image', 'video', 'tts', 'asr', 'virtual-human'] as TabId[]).find(
        (id) => enabledMap[id],
      );
      setActiveTab(first || 'image');
    }
  };

  return (
    <>
      <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-all cursor-pointer select-none whitespace-nowrap border',
            enabledCount > 0
              ? 'bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 border-violet-200/60 dark:border-violet-700/50'
              : 'text-muted-foreground/70 hover:text-foreground hover:bg-muted/60 border-border/50',
          )}
        >
          <SlidersHorizontal className="size-3.5" />
          {imageGenerationEnabled && <ImageIcon className="size-3.5" />}
          {videoGenerationEnabled && <Video className="size-3.5" />}
          {ttsEnabled && !virtualHumanEnabled && <Volume2 className="size-3.5" />}
          {asrEnabled && <Mic className="size-3.5" />}
          {virtualHumanEnabled && <UserRound className="size-3.5" />}
        </button>
      </PopoverTrigger>

      <PopoverContent
        align="center"
        side="bottom"
        collisionPadding={8}
        className="w-[min(34rem,calc(100vw-2rem))] max-h-[min(32rem,calc(100dvh-7rem))] overflow-y-auto p-0"
      >
        {/* ── Tab bar (segmented control) ── */}
        <div className="p-2 pb-0">
          <div className="grid grid-cols-5 gap-0.5 p-0.5 bg-muted/60 rounded-lg">
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              const isEnabled = enabledMap[tab.id];
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'min-w-0 flex items-center justify-center gap-1 py-1.5 rounded-md text-[10px] leading-tight font-medium transition-all relative text-center',
                    isActive
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground/80',
                  )}
                >
                  <Icon className="size-3.5" />
                  <span className="min-w-0 whitespace-normal">
                    {tab.id === 'virtual-human'
                      ? t('media.virtualHumanCapability')
                      : tab.id === 'image'
                        ? t('media.imageCapability')
                        : tab.id === 'video'
                          ? t('media.videoCapability')
                          : tab.id === 'tts'
                            ? t('media.ttsCapability')
                            : t('media.asrCapability')}
                  </span>
                  {isEnabled && !isActive && (
                    <span className="absolute top-1 right-1 size-1.5 rounded-full bg-violet-500" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Tab content ── */}
        <div className="p-3 pt-2.5">
          {activeTab === 'image' && (
            <TabPanel
              icon={ImageIcon}
              label={t('media.imageCapability')}
              enabled={imageGenerationEnabled}
              onToggle={setImageGenerationEnabled}
            >
              <GroupedSelect
                groups={imageGroups}
                selectedGroupId={imageProviderId}
                selectedItemId={imageModelId}
                onSelect={(gid, iid) => {
                  setImageProvider(gid as ImageProviderId);
                  setImageModelId(iid);
                }}
              />
            </TabPanel>
          )}

          {activeTab === 'video' && (
            <TabPanel
              icon={Video}
              label={t('media.videoCapability')}
              enabled={videoGenerationEnabled}
              onToggle={setVideoGenerationEnabled}
            >
              <GroupedSelect
                groups={videoGroups}
                selectedGroupId={videoProviderId}
                selectedItemId={videoModelId}
                onSelect={(gid, iid) => {
                  setVideoProvider(gid as VideoProviderId);
                  setVideoModelId(iid);
                }}
              />
            </TabPanel>
          )}

          {activeTab === 'tts' && (
            <TabPanel
              icon={Volume2}
              label={t('media.ttsCapability')}
              enabled={ttsEnabled && !virtualHumanEnabled}
              disabled={virtualHumanEnabled}
              onToggle={setTTSEnabled}
            />
          )}

          {activeTab === 'virtual-human' && (
            <TabPanel
              icon={UserRound}
              label={t('media.virtualHumanCapability')}
              enabled={virtualHumanEnabled}
              onToggle={setVirtualHumanEnabled}
            >
              {virtualHumanInfo && (
                <div className="flex items-stretch gap-3 rounded-md border border-border/40 bg-muted/20 px-3 py-2 text-xs">
                  <dl className="min-w-0 flex-1 grid grid-cols-[auto_1fr] content-center gap-x-3 gap-y-1">
                    <dt className="text-muted-foreground">{t('media.avatar')}</dt>
                    <dd className="truncate font-medium">{displayedAvatarName}</dd>
                    <dt className="text-muted-foreground">{t('media.voice')}</dt>
                    <dd className="truncate font-medium">
                      {displayedVoice?.name || virtualHumanInfo.voiceName}
                    </dd>
                    <dt className="text-muted-foreground">{t('media.language')}</dt>
                    <dd className="truncate font-medium">
                      {formatVoiceLanguage(
                        displayedVoice?.language || virtualHumanInfo.voiceLanguage || '',
                      )}
                    </dd>
                  </dl>
                  <HoverCard openDelay={180} closeDelay={80}>
                    <HoverCardTrigger asChild>
                      <button
                        type="button"
                        onClick={() => setAvatarPreviewOpen(true)}
                        className="size-14 shrink-0 overflow-hidden rounded-md border border-border/50 bg-background transition-colors hover:border-primary/60"
                        aria-label={t('media.previewAvatar')}
                      >
                        <img
                          src={displayedAvatarUrl}
                          alt={displayedAvatarName || ''}
                          className="size-full object-contain p-1"
                        />
                      </button>
                    </HoverCardTrigger>
                    <HoverCardContent side="right" align="center" className="w-64 p-2">
                      <img
                        src={displayedAvatarUrl}
                        alt={displayedAvatarName || ''}
                        className="max-h-80 w-full object-contain"
                      />
                    </HoverCardContent>
                  </HoverCard>
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onSettingsOpen('virtual-human');
                }}
                className="mt-2 w-full rounded-md border border-border/50 px-3 py-2 text-left text-xs text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
              >
                {t('toolbar.advancedSettings')}
              </button>
            </TabPanel>
          )}

          {activeTab === 'asr' && (
            <TabPanel
              icon={Mic}
              label={t('media.asrCapability')}
              enabled={asrEnabled}
              onToggle={setASREnabled}
            >
              <GroupedSelect
                groups={asrGroups}
                selectedGroupId={asrProviderId}
                selectedItemId={asrLanguage}
                onSelect={(gid, iid) => {
                  setASRProvider(gid as ASRProviderId);
                  setASRLanguage(iid);
                }}
              />
            </TabPanel>
          )}
        </div>

        {/* ── Footer ── */}
        {activeTab !== 'virtual-human' && (
          <div className="border-t border-border/40">
            <button
              onClick={() => {
                setOpen(false);
                onSettingsOpen(activeTab);
              }}
              className="w-full flex items-center justify-between px-3.5 py-2.5 text-[11px] text-muted-foreground/60 hover:text-muted-foreground transition-colors"
            >
              <span>{t('toolbar.advancedSettings')}</span>
              <ChevronRight className="size-3" />
            </button>
          </div>
        )}
      </PopoverContent>
      </Popover>
      <Dialog open={avatarPreviewOpen} onOpenChange={setAvatarPreviewOpen}>
        <DialogContent className="max-w-3xl">
          <DialogTitle>{displayedAvatarName || t('media.avatar')}</DialogTitle>
          <div className="flex max-h-[75vh] items-center justify-center overflow-hidden rounded-md bg-muted/30 p-4">
            <img
              src={displayedAvatarUrl}
              alt={displayedAvatarName || ''}
              className="max-h-[70vh] max-w-full object-contain"
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ─── Tab panel: header (label + switch) + optional body ───
function formatResourceName(name: string, locale: string): string {
  if (locale.startsWith('zh')) return name;
  return name
    .replaceAll('美式英语', 'American English')
    .replaceAll('英式英语', 'British English')
    .replaceAll('台湾普通话', 'Taiwan Mandarin')
    .replaceAll('英语', 'English')
    .replaceAll('普通话', 'Mandarin')
    .replaceAll('香港粤语', 'Hong Kong Cantonese')
    .replaceAll('粤语', 'Cantonese')
    .replaceAll('超拟人', 'Hyperreal')
    .replaceAll('卡通女老师', 'Cartoon teacher')
    .replaceAll('卡通男老师', 'Cartoon teacher')
    .replaceAll('老师', 'Teacher')
    .replaceAll('男声', 'Male voice')
    .replaceAll('女声', 'Female voice')
    .replaceAll('口播', 'Broadcast')
    .replaceAll('直播', 'Live stream')
    .replaceAll('纪录片', 'Documentary');
}

function TabPanel({
  icon: Icon,
  label,
  enabled,
  onToggle,
  children,
  disabled = false,
}: {
  icon: LucideIcon;
  label: string;
  enabled: boolean;
  onToggle: (v: boolean) => void;
  children?: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-2.5">
        <Icon
          className={cn(
            'size-4 shrink-0 transition-colors',
            enabled ? 'text-violet-600 dark:text-violet-400' : 'text-muted-foreground/50',
          )}
        />
        <span
          className={cn(
            'flex-1 text-sm font-medium transition-colors',
            !enabled && 'text-muted-foreground',
          )}
        >
          {label}
        </span>
        <Switch
          checked={enabled}
          disabled={disabled}
          onCheckedChange={onToggle}
          className="scale-[0.85] origin-right"
        />
      </div>
      {enabled && children}
    </div>
  );
}

export function VirtualHumanResourcePicker({
  avatars,
  voices,
  selectedAvatarId,
  selectedVoiceId,
  selectedAvatarSex,
  onAvatarSelect,
  onVoiceSelect,
  formatLanguage,
  defaultLanguage,
  expanded = false,
}: {
  avatars: Array<{ id: string; name: string; thumbUrl?: string; sex?: number }>;
  voices: Array<{ id: string; name: string; language: string; audioUrl?: string; sex?: number }>;
  selectedAvatarId: string;
  selectedVoiceId: string;
  selectedAvatarSex?: number;
  onAvatarSelect: (id: string) => void;
  onVoiceSelect: (id: string) => void;
  formatLanguage: (language: string) => string;
  defaultLanguage?: string;
  expanded?: boolean;
}) {
  const { t, locale } = useI18n();
  const [kind, setKind] = useState<'avatar' | 'voice'>('avatar');
  const [query, setQuery] = useState('');
  const initialLanguage = defaultLanguage || 'all';
  const [language, setLanguage] = useState(initialLanguage);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const languages = useMemo(
    () =>
      Array.from(
        new Set(voices.flatMap((voice) => voice.language.split(/[,，]/).map((x) => x.trim()))),
      ).filter(Boolean),
    [voices],
  );
  const filteredAvatars = avatars.filter((avatar) =>
    `${avatar.name} ${avatar.id}`.toLowerCase().includes(query.toLowerCase()),
  );
  const filteredVoices = voices.filter((voice) => {
    // XFYun's resource catalog uses 1 = male and 2 = female. When an avatar
    // has a known sex, only voices with the same known sex are valid for it.
    // Keep the comparison strict so an incomplete catalog entry cannot leak
    // into the list as a seemingly compatible option.
    if (selectedAvatarSex !== undefined && voice.sex !== selectedAvatarSex) return false;
    const matchesQuery = `${voice.name} ${voice.id} ${voice.language}`
      .toLowerCase()
      .includes(query.toLowerCase());
    const matchesLanguage = language === 'all' || voice.language.includes(language);
    return matchesQuery && matchesLanguage;
  });

  const togglePreview = (voice: (typeof voices)[number]) => {
    if (!voice.audioUrl) return;
    if (playingId === voice.id) {
      audioRef.current?.pause();
      setPlayingId(null);
      return;
    }
    audioRef.current?.pause();
    const audio = new Audio(voice.audioUrl);
    audio.onended = () => setPlayingId(null);
    audioRef.current = audio;
    setPlayingId(voice.id);
    void audio.play().catch(() => setPlayingId(null));
  };

  useEffect(() => () => audioRef.current?.pause(), []);

  return (
    <div
      className={cn(
        'mt-2 space-y-2 border-t border-border/40 pt-2',
        expanded && 'mt-0 border-t-0 pt-0',
      )}
    >
      <div className="flex items-center gap-1 rounded-md bg-muted/50 p-0.5">
        <button
          className={cn(
            'flex-1 rounded px-2 py-1 text-xs',
            kind === 'avatar' && 'bg-background font-medium shadow-sm',
          )}
          onClick={() => {
            setKind('avatar');
            setQuery('');
          }}
        >
          {t('media.avatar')} ({avatars.length})
        </button>
        <button
          className={cn(
            'flex-1 rounded px-2 py-1 text-xs',
            kind === 'voice' && 'bg-background font-medium shadow-sm',
          )}
          onClick={() => {
            setKind('voice');
            setQuery('');
          }}
        >
          {t('media.voice')} ({voices.length})
        </button>
      </div>
      <div className="flex items-center gap-1.5 rounded-md border border-border/50 px-2">
        <Search className="size-3.5 text-muted-foreground" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('media.searchResources')}
          className="h-8 min-w-0 flex-1 bg-transparent text-xs outline-none"
        />
      </div>
      {kind === 'voice' && (
        <div className="space-y-1.5">
          <Select value={language} onValueChange={setLanguage}>
            <SelectTrigger className="h-8 text-xs">
              <SelectValue placeholder={t('media.language')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('media.allLanguages')}</SelectItem>
              {languages.map((item) => (
                <SelectItem key={item} value={item}>
                  {formatLanguage(item)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {selectedAvatarSex !== undefined && (
            <p className="text-[10px] text-muted-foreground">
              {t('media.virtualHumanSexMatchHint', {
                sex:
                  selectedAvatarSex === 1
                    ? t('media.virtualHumanMale')
                    : t('media.virtualHumanFemale'),
              })}
            </p>
          )}
        </div>
      )}
      <div className={cn('max-h-56 overflow-y-auto pr-0.5', expanded && 'max-h-[520px]')}>
        {kind === 'avatar' ? (
          <div className={cn('grid grid-cols-3 gap-2', expanded && 'sm:grid-cols-4')}>
            {filteredAvatars.map((avatar) => (
              <button
                key={avatar.id}
                onClick={() => onAvatarSelect(avatar.id)}
                className={cn(
                  'overflow-hidden rounded-md border text-left transition-colors',
                  selectedAvatarId === avatar.id
                    ? 'border-primary ring-1 ring-primary'
                    : 'border-border/50 hover:border-primary/50',
                )}
              >
                <div className="aspect-[3/4] bg-muted">
                  <img
                    src={avatar.thumbUrl}
                    alt={formatResourceName(avatar.name, locale)}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                </div>
                <div className="truncate px-1.5 py-1 text-[11px]">
                  {formatResourceName(avatar.name, locale)}
                </div>
                {avatar.sex !== undefined && (
                  <div className="px-1.5 pb-1 text-[10px] text-muted-foreground">
                    {avatar.sex === 1
                      ? t('media.virtualHumanMale')
                      : t('media.virtualHumanFemale')}
                  </div>
                )}
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-1">
            {filteredVoices.map((voice) => (
              <div
                key={voice.id}
                className={cn(
                  'flex items-center gap-1 rounded-md border px-2 py-1.5',
                  selectedVoiceId === voice.id ? 'border-primary bg-primary/5' : 'border-border/40',
                )}
              >
                <button
                  onClick={() => onVoiceSelect(voice.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="truncate text-xs font-medium">
                    {formatResourceName(voice.name, locale)}
                  </div>
                  <div className="truncate text-[10px] text-muted-foreground">
                    {formatLanguage(voice.language)}
                  </div>
                  {voice.sex !== undefined && (
                    <div className="truncate text-[10px] text-muted-foreground/80">
                      {t('media.virtualHumanSexLabel')}:{' '}
                      {voice.sex === 1
                        ? t('media.virtualHumanMale')
                        : t('media.virtualHumanFemale')}
                    </div>
                  )}
                </button>
                <button
                  type="button"
                  disabled={!voice.audioUrl}
                  onClick={() => togglePreview(voice)}
                  className="shrink-0 rounded p-1 text-muted-foreground hover:bg-muted disabled:opacity-30"
                  aria-label={playingId === voice.id ? 'Pause preview' : 'Play preview'}
                >
                  {playingId === voice.id ? (
                    <Pause className="size-3.5" />
                  ) : (
                    <Play className="size-3.5" />
                  )}
                </button>
              </div>
            ))}
          </div>
        )}
        {((kind === 'avatar' && filteredAvatars.length === 0) ||
          (kind === 'voice' && filteredVoices.length === 0)) && (
          <p className="py-5 text-center text-xs text-muted-foreground">
            {t('media.noResourcesFound')}
          </p>
        )}
      </div>
    </div>
  );
}

// ─── Grouped provider+model select ───
interface SelectGroupData {
  groupId: string;
  groupName: string;
  groupIcon?: string;
  available: boolean;
  items: Array<{ id: string; name: string }>;
}

function GroupedSelect({
  groups,
  selectedGroupId,
  selectedItemId,
  onSelect,
}: {
  groups: SelectGroupData[];
  selectedGroupId: string;
  selectedItemId: string;
  onSelect: (groupId: string, itemId: string) => void;
}) {
  const composite = `${selectedGroupId}::${selectedItemId}`;
  // When multiple groups share the same groupId (e.g. browser-native-tts split by language),
  // find the sub-group that actually contains the selected item.
  const selectedGroup =
    groups.find(
      (g) => g.groupId === selectedGroupId && g.items.some((item) => item.id === selectedItemId),
    ) || groups.find((g) => g.groupId === selectedGroupId);

  return (
    <Select
      value={composite}
      onValueChange={(v) => {
        const sep = v.indexOf('::');
        if (sep === -1) return;
        onSelect(v.slice(0, sep), v.slice(sep + 2));
      }}
    >
      <SelectTrigger className="h-8 w-full rounded-lg border-border/40 bg-background/80 hover:bg-muted/40 shadow-none text-xs focus:ring-1 focus:ring-ring/30 px-2.5">
        <span className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
          {selectedGroup?.groupIcon && (
            <img src={selectedGroup.groupIcon} alt="" className="size-4 rounded-sm shrink-0" />
          )}
          <span className="font-medium truncate">{selectedGroup?.groupName}</span>
          <span className="text-muted-foreground/40">/</span>
          <span className="text-muted-foreground truncate">
            <SelectValue />
          </span>
        </span>
      </SelectTrigger>
      <SelectContent>
        {groups.map((group, i) => (
          <Fragment key={`${group.groupId}-${i}`}>
            {i > 0 && <SelectSeparator />}
            <SelectGroup>
              <SelectLabel className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider">
                {group.groupIcon && (
                  <img
                    src={group.groupIcon}
                    alt=""
                    className={cn('size-3.5 rounded-sm', !group.available && 'opacity-40')}
                  />
                )}
                {group.groupName}
              </SelectLabel>
              {group.items.map((item) => (
                <SelectItem
                  key={`${group.groupId}::${item.id}`}
                  value={`${group.groupId}::${item.id}`}
                  disabled={!group.available}
                  className="text-xs"
                >
                  {item.name}
                </SelectItem>
              ))}
            </SelectGroup>
          </Fragment>
        ))}
      </SelectContent>
    </Select>
  );
}
