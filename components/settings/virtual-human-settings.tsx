'use client';

import { useEffect, useState, useRef } from 'react';
import { ImageIcon, RotateCcw, Upload, UserRound } from 'lucide-react';
import { useI18n } from '@/lib/hooks/use-i18n';
import { useSettingsStore } from '@/lib/store/settings';
import { VirtualHumanResourcePicker } from '@/components/generation/media-popover';
import { VirtualHumanAvatar } from '@/components/virtual-human/VirtualHumanAvatar';
import { Switch } from '@/components/ui/switch';

type VirtualHumanConfig = {
  avatarId: string;
  vcn: string;
  avatarName?: string;
  voiceName?: string;
  voiceLanguage?: string;
  avatars?: Array<{ id: string; name: string; thumbUrl?: string; sex?: number }>;
  voices?: Array<{ id: string; name: string; language: string; audioUrl?: string; sex?: number }>;
};

export function VirtualHumanSettings() {
  const { t, locale } = useI18n();
  const avatarId = useSettingsStore((s) => s.virtualHumanAvatarId);
  const voiceId = useSettingsStore((s) => s.virtualHumanVoiceId);
  const bilingual = useSettingsStore((s) => s.virtualHumanBilingual);
  const chineseVoiceId = useSettingsStore((s) => s.virtualHumanChineseVoiceId);
  const englishVoiceId = useSettingsStore((s) => s.virtualHumanEnglishVoiceId);
  const configLanguage = useSettingsStore((s) => s.virtualHumanConfigLanguage);
  const chineseAvatarId = useSettingsStore((s) => s.virtualHumanChineseAvatarId);
  const englishAvatarId = useSettingsStore((s) => s.virtualHumanEnglishAvatarId);
  const setAvatarId = useSettingsStore((s) => s.setVirtualHumanAvatarId);
  const setAvatarThumbUrl = useSettingsStore((s) => s.setVirtualHumanAvatarThumbUrl);
  const avatarThumbUrl = useSettingsStore((s) => s.virtualHumanAvatarThumbUrl);
  const avatarZoom = useSettingsStore((s) => s.virtualHumanAvatarZoom);
  const avatarPositionY = useSettingsStore((s) => s.virtualHumanAvatarPositionY);
  const setAvatarZoom = useSettingsStore((s) => s.setVirtualHumanAvatarZoom);
  const setAvatarPositionY = useSettingsStore((s) => s.setVirtualHumanAvatarPositionY);
  const cropDragRef = useRef(false);
  const avatarSource = useSettingsStore((s) => s.virtualHumanAvatarSource);
  const playbackScope = useSettingsStore((s) => s.virtualHumanPlaybackScope);
  const backgroundMode = useSettingsStore((s) => s.virtualHumanBackgroundMode);
  const customBackground = useSettingsStore((s) => s.virtualHumanCustomBackground);
  const backgroundZoom = useSettingsStore((s) => s.virtualHumanBackgroundZoom);
  const backgroundPositionX = useSettingsStore((s) => s.virtualHumanBackgroundPositionX);
  const backgroundPositionY = useSettingsStore((s) => s.virtualHumanBackgroundPositionY);
  const setPlaybackScope = useSettingsStore((s) => s.setVirtualHumanPlaybackScope);
  const setBackgroundMode = useSettingsStore((s) => s.setVirtualHumanBackgroundMode);
  const setCustomBackground = useSettingsStore((s) => s.setVirtualHumanCustomBackground);
  const setBackgroundZoom = useSettingsStore((s) => s.setVirtualHumanBackgroundZoom);
  const setBackgroundPosition = useSettingsStore((s) => s.setVirtualHumanBackgroundPosition);
  const setAvatarSource = useSettingsStore((s) => s.setVirtualHumanAvatarSource);
  const setCustomAvatar = useSettingsStore((s) => s.setVirtualHumanCustomAvatar);
  const setVoiceId = useSettingsStore((s) => s.setVirtualHumanVoiceId);
  const setBilingual = useSettingsStore((s) => s.setVirtualHumanBilingual);
  const setChineseVoiceId = useSettingsStore((s) => s.setVirtualHumanChineseVoiceId);
  const setEnglishVoiceId = useSettingsStore((s) => s.setVirtualHumanEnglishVoiceId);
  const setConfigLanguage = useSettingsStore((s) => s.setVirtualHumanConfigLanguage);
  const setChineseAvatarId = useSettingsStore((s) => s.setVirtualHumanChineseAvatarId);
  const setEnglishAvatarId = useSettingsStore((s) => s.setVirtualHumanEnglishAvatarId);
  const [config, setConfig] = useState<VirtualHumanConfig | null>(null);
  const backgroundInputRef = useRef<HTMLInputElement>(null);
  const backgroundDragRef = useRef<{
    pointerId: number;
    x: number;
    y: number;
  } | null>(null);
  const languageAvatarId = configLanguage === 'zh' ? chineseAvatarId : englishAvatarId;
  const languageVoiceId = configLanguage === 'zh' ? chineseVoiceId : englishVoiceId;
  const activeAvatarId = bilingual
    ? languageAvatarId
    : languageAvatarId || avatarId || config?.avatarId || '';
  const activeVoiceId = bilingual ? languageVoiceId : languageVoiceId || voiceId || config?.vcn || '';
  const selectedAvatar = config?.avatars?.find((item) => item.id === activeAvatarId);
  const chineseAvatar = config?.avatars?.find((item) => item.id === (chineseAvatarId || ''));
  const englishAvatar = config?.avatars?.find((item) => item.id === (englishAvatarId || ''));
  const chineseVoice = config?.voices?.find((item) => item.id === chineseVoiceId);
  const englishVoice = config?.voices?.find((item) => item.id === englishVoiceId);
  const currentAvatarName = selectedAvatar?.name || config?.avatarName || avatarId || config?.avatarId;
  const [activeTab, setActiveTab] = useState<'resources' | 'crop' | 'background'>('resources');

  useEffect(() => {
    fetch('/api/xfyun/avatar-config')
      .then((response) => response.json())
      .then((value) => {
        if (!value.enabled) {
          setConfig(null);
          return;
        }
        setConfig(value);
        const selectedId = avatarId || value.avatarId;
        const selected = value.avatars?.find((avatar: { id: string }) => avatar.id === selectedId);
        if (selected?.thumbUrl) setAvatarThumbUrl(selected.thumbUrl);
      })
      .catch(() => setConfig(null));
  }, [avatarId, setAvatarThumbUrl]);

  // Older persisted settings may contain a voice selected before sex matching
  // was enforced. Clear those incompatible pairs when the catalog is loaded
  // so the runtime never starts with a voice hidden by the picker.
  useEffect(() => {
    if (!config) return;
    const pairs = bilingual
      ? [
          { avatarId: chineseAvatarId, voiceId: chineseVoiceId, clearVoice: setChineseVoiceId },
          { avatarId: englishAvatarId, voiceId: englishVoiceId, clearVoice: setEnglishVoiceId },
        ]
      : [
          {
            avatarId: activeAvatarId,
            voiceId: activeVoiceId,
            clearVoice: configLanguage === 'zh' ? setChineseVoiceId : setEnglishVoiceId,
          },
        ];

    for (const pair of pairs) {
      if (!pair.avatarId || !pair.voiceId) continue;
      const avatar = config.avatars?.find((item) => item.id === pair.avatarId);
      const voice = config.voices?.find((item) => item.id === pair.voiceId);
      if (avatar?.sex !== undefined && voice?.sex !== undefined && avatar.sex !== voice.sex) {
        pair.clearVoice('');
        if (!bilingual) setVoiceId('');
      }
    }
  }, [
    activeAvatarId,
    activeVoiceId,
    bilingual,
    chineseAvatarId,
    chineseVoiceId,
    config,
    configLanguage,
    englishAvatarId,
    englishVoiceId,
    setChineseVoiceId,
    setEnglishVoiceId,
    setVoiceId,
  ]);

  if (!config) {
    return (
      <p className="text-sm text-muted-foreground">{t('media.virtualHumanResourcesPending')}</p>
    );
  }

  const formatLanguage = (language: string) => {
    if (locale.startsWith('zh')) return language;
    return language
      .replaceAll('普通话', 'Mandarin')
      .replaceAll('英语', 'English')
      .replaceAll('日语', 'Japanese')
      .replaceAll('法语', 'French')
      .replaceAll('阿拉伯语', 'Arabic')
      .replaceAll('香港粤语', 'Hong Kong Cantonese')
      .replaceAll('粤语', 'Cantonese')
      .replaceAll('韩语', 'Korean')
      .replaceAll('俄语', 'Russian');
  };

  return (
    <div className="flex max-w-3xl flex-col space-y-5">
      <div className="flex items-start gap-3 rounded-lg border bg-muted/20 p-4">
        <UserRound className="mt-0.5 size-5 text-primary" />
        <div>
          <h3 className="font-medium">{t('media.virtualHumanCapability')}</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {t('media.virtualHumanResourcesPending')}
          </p>
        </div>
      </div>
      <div className="order-2 flex gap-1 rounded-lg border bg-muted/20 p-1">
        <button
          type="button"
          onClick={() => setActiveTab('resources')}
          className={`flex-1 rounded-md px-3 py-2 text-sm ${activeTab === 'resources' ? 'bg-background font-medium shadow-sm' : 'text-muted-foreground'}`}
        >
          {t('media.virtualHumanResourcesTab')}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('crop')}
          className={`flex-1 rounded-md px-3 py-2 text-sm ${activeTab === 'crop' ? 'bg-background font-medium shadow-sm' : 'text-muted-foreground'}`}
        >
          {t('media.avatarCropTab')}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('background')}
          className={`flex-1 rounded-md px-3 py-2 text-sm ${activeTab === 'background' ? 'bg-background font-medium shadow-sm' : 'text-muted-foreground'}`}
        >
          {t('media.virtualHumanBackgroundTab')}
        </button>
      </div>
      {activeTab === 'resources' && <div className="order-3">
        <VirtualHumanResourcePicker
        key={configLanguage}
        avatars={config.avatars || []}
        voices={config.voices || []}
        selectedAvatarId={activeAvatarId}
        selectedVoiceId={activeVoiceId}
        selectedAvatarSex={selectedAvatar?.sex}
        onAvatarSelect={(id) => {
          (configLanguage === 'zh' ? setChineseAvatarId : setEnglishAvatarId)(id);
          if (!bilingual) setAvatarId(id);
          const selected = config.avatars?.find((avatar) => avatar.id === id);
          if (selected?.thumbUrl) setAvatarThumbUrl(selected.thumbUrl);
          const currentVoiceId = languageVoiceId || (!bilingual ? voiceId || config.vcn : '');
          const currentVoice = config.voices?.find((voice) => voice.id === currentVoiceId);
          if (selected?.sex !== undefined && currentVoice?.sex !== undefined && selected.sex !== currentVoice.sex) {
            (configLanguage === 'zh' ? setChineseVoiceId : setEnglishVoiceId)('');
            if (!bilingual) setVoiceId('');
          }
        }}
        onVoiceSelect={(id) => {
          (configLanguage === 'zh' ? setChineseVoiceId : setEnglishVoiceId)(id);
          if (!bilingual) setVoiceId(id);
        }}
        formatLanguage={formatLanguage}
        defaultLanguage={configLanguage === 'zh' ? '普通话' : '英语'}
          expanded
        />
      </div>}
      <div className="order-1 space-y-3 rounded-lg border bg-muted/20 px-4 py-3">
        <div className="min-w-0">
          <p className="text-sm font-medium">{t('media.avatarDisplay')}</p>
          <p className="text-xs text-muted-foreground">{t(`media.avatarDisplay${avatarSource === 'digital' ? 'Digital' : avatarSource === 'custom' ? 'Custom' : 'Default'}`)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setAvatarSource('digital')} className={`rounded-md border px-3 py-1.5 text-xs ${avatarSource === 'digital' ? 'border-primary bg-primary/10' : 'border-border/50'}`}>{t('media.avatarDisplayDigital')}</button>
          <button type="button" onClick={() => setAvatarSource('default')} className={`rounded-md border px-3 py-1.5 text-xs ${avatarSource === 'default' ? 'border-primary bg-primary/10' : 'border-border/50'}`}>{t('media.avatarDisplayDefault')}</button>
          <label className={`cursor-pointer rounded-md border px-3 py-1.5 text-xs ${avatarSource === 'custom' ? 'border-primary bg-primary/10' : 'border-border/50'}`}>
            {t('media.avatarDisplayCustom')}
            <input type="file" accept="image/*" className="sr-only" onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => setCustomAvatar(String(reader.result));
              reader.readAsDataURL(file);
            }} />
          </label>
        </div>
      </div>
      <div className="order-1 rounded-lg border bg-muted/20 px-4 py-3">
        <p className="text-sm font-medium">{t('media.virtualHumanCurrentConfig')}</p>
        <div className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
          <button type="button" onClick={() => { setBilingual(true); setConfigLanguage('zh'); }} className={`flex gap-2 rounded-md border bg-background/60 px-3 py-2 text-left transition-colors ${configLanguage === 'zh' ? 'border-primary ring-1 ring-primary/30' : 'border-border/40 hover:border-primary/50'}`}>
            <div className="size-10 shrink-0 overflow-hidden rounded-md border bg-muted"><img src={chineseAvatar?.thumbUrl || avatarThumbUrl} alt="" className="size-full object-contain" /></div>
            <div className="min-w-0">
            <p className="text-muted-foreground">{t('media.virtualHumanChineseConfig')}</p>
            <p className="mt-1 truncate text-xs"><span className="text-muted-foreground">{t('media.avatar')}:</span> {chineseAvatar?.name || (bilingual ? '-' : currentAvatarName || '-')}</p>
            <p className="truncate text-xs"><span className="text-muted-foreground">{t('media.voice')}:</span> {chineseVoice?.name || (bilingual ? '-' : voiceId || config.vcn)}</p>
            <p className="truncate text-[10px] text-muted-foreground"><span>{t('media.language')}:</span> {chineseVoice ? formatLanguage(chineseVoice.language) : t('media.virtualHumanNotConfigured')}</p>
            </div>
          </button>
          <button type="button" onClick={() => { setBilingual(true); setConfigLanguage('en'); }} className={`flex gap-2 rounded-md border bg-background/60 px-3 py-2 text-left transition-colors ${configLanguage === 'en' ? 'border-primary ring-1 ring-primary/30' : 'border-border/40 hover:border-primary/50'}`}>
            <div className="size-10 shrink-0 overflow-hidden rounded-md border bg-muted"><img src={englishAvatar?.thumbUrl || avatarThumbUrl} alt="" className="size-full object-contain" /></div>
            <div className="min-w-0">
            <p className="text-muted-foreground">{t('media.virtualHumanEnglishConfig')}</p>
            <p className="mt-1 truncate text-xs"><span className="text-muted-foreground">{t('media.avatar')}:</span> {englishAvatar?.name || (bilingual ? '-' : currentAvatarName || '-')}</p>
            <p className="truncate text-xs"><span className="text-muted-foreground">{t('media.voice')}:</span> {englishVoice?.name || (bilingual ? '-' : voiceId || config.vcn)}</p>
            <p className="truncate text-[10px] text-muted-foreground"><span>{t('media.language')}:</span> {englishVoice ? formatLanguage(englishVoice.language) : t('media.virtualHumanNotConfigured')}</p>
            </div>
          </button>
        </div>
      </div>
      <div className="order-1 space-y-3 rounded-lg border bg-muted/20 px-4 py-3">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium">{t('media.virtualHumanBilingual')}</p>
            <p className="text-xs text-muted-foreground">{t('media.virtualHumanBilingualHint')}</p>
          </div>
          <button type="button" role="switch" aria-checked={bilingual} onClick={() => setBilingual(!bilingual)} className={`relative h-5 w-9 rounded-full transition-colors ${bilingual ? 'bg-primary' : 'bg-muted-foreground/30'}`}>
            <span className={`absolute top-0.5 size-4 rounded-full bg-white transition-transform ${bilingual ? 'translate-x-4' : 'translate-x-0.5'}`} />
          </button>
        </div>
        {bilingual && (
          <div className="grid gap-2 sm:grid-cols-2">
            {([
              ['media.virtualHumanChineseVoice', chineseVoiceId, setChineseVoiceId, '普通话'],
              ['media.virtualHumanEnglishVoice', englishVoiceId, setEnglishVoiceId, 'English'],
            ] as Array<[string, string, (id: string) => void, string]>).map(([label, value, setter, placeholder]) => (
              <label key={String(label)} className="space-y-1 text-xs">
                <span className="text-muted-foreground">{t(String(label))}</span>
                <select value={String(value)} onChange={(event) => (setter as (id: string) => void)(event.target.value)} className="h-8 w-full rounded-md border bg-background px-2">
                  <option value="">{placeholder}</option>
                  {(config.voices || []).map((voice) => <option key={voice.id} value={voice.id}>{voice.name} · {formatLanguage(voice.language)}</option>)}
                </select>
              </label>
            ))}
          </div>
        )}
      </div>
      <div className="order-1 space-y-2 rounded-lg border bg-muted/20 px-4 py-3">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium">{t('media.virtualHumanPlaybackScope')}</p>
            <p className="text-xs text-muted-foreground">{t('media.virtualHumanPlaybackScopeHint')}</p>
          </div>
          <Switch
            checked={playbackScope === 'lecture-and-qa'}
            onCheckedChange={(checked) => setPlaybackScope(checked ? 'lecture-and-qa' : 'lecture')}
            aria-label={t('media.virtualHumanIncludeQa')}
          />
        </div>
        {bilingual && (
          <div className="flex gap-1 rounded-md bg-muted/50 p-0.5">
            <button type="button" onClick={() => setConfigLanguage('zh')} className={`flex-1 rounded px-2 py-1 text-xs ${configLanguage === 'zh' ? 'bg-background font-medium shadow-sm' : 'text-muted-foreground'}`}>中文配置</button>
            <button type="button" onClick={() => setConfigLanguage('en')} className={`flex-1 rounded px-2 py-1 text-xs ${configLanguage === 'en' ? 'bg-background font-medium shadow-sm' : 'text-muted-foreground'}`}>English configuration</button>
          </div>
        )}
        <p className="text-xs text-muted-foreground">
          {playbackScope === 'lecture-and-qa'
            ? t('media.virtualHumanLectureAndQa')
            : t('media.virtualHumanLectureOnly')}
        </p>
      </div>
      {activeTab === 'crop' && <div className="order-3 flex max-w-xl flex-col items-start gap-4 rounded-lg border bg-muted/20 p-4 sm:flex-row">
        <div
          className="relative size-28 shrink-0 touch-none overflow-hidden rounded-md border bg-muted"
          onWheel={(event) => {
            event.stopPropagation();
            event.preventDefault();
            setAvatarZoom(Math.max(1, Math.min(3.5, avatarZoom - event.deltaY * 0.002)));
          }}
        >
          <img
            src={
              avatarSource === 'custom'
                ? useSettingsStore.getState().virtualHumanCustomAvatar
                : avatarSource === 'digital'
                  ? avatarThumbUrl
                  : '/avatars/teacher.png'
            }
            alt=""
            className="size-full object-contain"
          />
          <div
            className="absolute left-1/2 top-1/2 size-20 -translate-x-1/2 -translate-y-1/2 touch-none cursor-move rounded-full border-2 border-white shadow-[0_0_0_999px_rgba(0,0,0,0.18)]"
            onPointerDown={(event) => {
              cropDragRef.current = true;
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              if (!cropDragRef.current) return;
              setAvatarPositionY(Math.max(0, Math.min(100, avatarPositionY + event.movementY * 0.8)));
            }}
            onPointerUp={() => {
              cropDragRef.current = false;
            }}
          />
        </div>
        <div className="size-20 shrink-0 overflow-hidden rounded-full border bg-background">
          <VirtualHumanAvatar
            src={
              avatarSource === 'custom'
                ? useSettingsStore.getState().virtualHumanCustomAvatar
                : avatarSource === 'digital'
                  ? avatarThumbUrl
                  : undefined
            }
            fallback="/avatars/teacher.png"
            enabled
            alt={t('media.avatar')}
          />
        </div>
        <p className="text-xs text-muted-foreground">{t('media.avatarCropHint')}</p>
      </div>}
      {activeTab === 'background' && (
        <div className="order-3 max-w-xl space-y-4 rounded-lg border bg-muted/20 p-4">
          <div>
            <p className="text-sm font-medium">{t('media.virtualHumanBackground')}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {t('media.virtualHumanBackgroundHint')}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setBackgroundMode('green')}
              className={`flex min-h-20 flex-col items-center justify-center gap-2 rounded-md border px-2 py-3 text-xs transition-colors ${backgroundMode === 'green' ? 'border-primary bg-primary/10 ring-1 ring-primary/30' : 'border-border/50 hover:border-primary/50'}`}
            >
              <span className="size-8 rounded border border-black/10 bg-[#78a064]" />
              {t('media.virtualHumanBackgroundGreen')}
            </button>
            <button
              type="button"
              onClick={() => setBackgroundMode('transparent')}
              className={`flex min-h-20 flex-col items-center justify-center gap-2 rounded-md border px-2 py-3 text-xs transition-colors ${backgroundMode === 'transparent' ? 'border-primary bg-primary/10 ring-1 ring-primary/30' : 'border-border/50 hover:border-primary/50'}`}
            >
              <span className="grid size-8 place-items-center rounded border border-dashed bg-background">
                <ImageIcon className="size-4 text-muted-foreground" />
              </span>
              {t('media.virtualHumanBackgroundTransparent')}
            </button>
            <button
              type="button"
              onClick={() =>
                customBackground
                  ? setBackgroundMode('custom')
                  : backgroundInputRef.current?.click()
              }
              className={`flex min-h-20 flex-col items-center justify-center gap-2 rounded-md border px-2 py-3 text-xs transition-colors ${backgroundMode === 'custom' ? 'border-primary bg-primary/10 ring-1 ring-primary/30' : 'border-border/50 hover:border-primary/50'}`}
            >
              {customBackground ? (
                <img
                  src={customBackground}
                  alt=""
                  className="size-8 rounded border object-cover"
                />
              ) : (
                <span className="grid size-8 place-items-center rounded border bg-background">
                  <Upload className="size-4 text-muted-foreground" />
                </span>
              )}
              {t('media.virtualHumanBackgroundCustom')}
            </button>
          </div>
          <input
            ref={backgroundInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => setCustomBackground(String(reader.result));
              reader.readAsDataURL(file);
              event.currentTarget.value = '';
            }}
          />
          {backgroundMode === 'custom' && customBackground && (
            <div className="space-y-3">
              <div className="flex flex-col items-start gap-4 sm:flex-row">
                <div
                  className="relative h-64 w-36 shrink-0 touch-none cursor-move overflow-hidden rounded-md border bg-muted shadow-sm"
                  style={{ width: 144, height: 256 }}
                  onWheel={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    setBackgroundZoom(
                      useSettingsStore.getState().virtualHumanBackgroundZoom -
                        event.deltaY * 0.0015,
                    );
                  }}
                  onPointerDown={(event) => {
                    backgroundDragRef.current = {
                      pointerId: event.pointerId,
                      x: event.clientX,
                      y: event.clientY,
                    };
                    event.currentTarget.setPointerCapture(event.pointerId);
                  }}
                  onPointerMove={(event) => {
                    const drag = backgroundDragRef.current;
                    if (!drag || drag.pointerId !== event.pointerId) return;
                    const bounds = event.currentTarget.getBoundingClientRect();
                    const deltaX = ((event.clientX - drag.x) / bounds.width) * 100;
                    const deltaY = ((event.clientY - drag.y) / bounds.height) * 100;
                    backgroundDragRef.current = {
                      pointerId: event.pointerId,
                      x: event.clientX,
                      y: event.clientY,
                    };
                    const settings = useSettingsStore.getState();
                    setBackgroundPosition(
                      settings.virtualHumanBackgroundPositionX + deltaX,
                      settings.virtualHumanBackgroundPositionY + deltaY,
                    );
                  }}
                  onPointerUp={(event) => {
                    backgroundDragRef.current = null;
                    event.currentTarget.releasePointerCapture(event.pointerId);
                  }}
                  onPointerCancel={() => {
                    backgroundDragRef.current = null;
                  }}
                >
                  <img
                    src={customBackground}
                    alt=""
                    draggable={false}
                    className="pointer-events-none absolute inset-0 size-full select-none object-cover"
                    style={{
                      transform: `translate(${backgroundPositionX}%, ${backgroundPositionY}%) scale(${backgroundZoom})`,
                      transformOrigin: 'center',
                    }}
                  />
                  <div className="pointer-events-none absolute inset-0 border border-white/70 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.16)]" />
                  <span className="pointer-events-none absolute right-1.5 top-1.5 rounded bg-black/65 px-1.5 py-0.5 text-[10px] font-medium text-white">
                    9:16
                  </span>
                </div>
                <div className="min-w-0 flex-1 space-y-4">
                  <p className="text-xs text-muted-foreground">
                    {t('media.virtualHumanBackgroundCropHint')}
                  </p>
                  <label className="block space-y-2 text-xs">
                    <span className="flex items-center justify-between gap-4">
                      <span>{t('media.virtualHumanBackgroundZoom')}</span>
                      <span className="tabular-nums text-muted-foreground">
                        {Math.round(backgroundZoom * 100)}%
                      </span>
                    </span>
                    <input
                      type="range"
                      min={1}
                      max={3}
                      step={0.05}
                      value={backgroundZoom}
                      onChange={(event) => setBackgroundZoom(Number(event.target.value))}
                      className="w-full accent-primary"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setBackgroundZoom(1.15);
                      setBackgroundPosition(0, 0);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md border bg-background px-3 py-1.5 text-xs hover:bg-muted"
                  >
                    <RotateCcw className="size-3.5" />
                    {t('media.virtualHumanBackgroundCropReset')}
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => backgroundInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-md border bg-background px-3 py-1.5 text-xs hover:bg-muted"
                >
                  <Upload className="size-3.5" />
                  {t('media.virtualHumanBackgroundReplace')}
                </button>
                <button
                  type="button"
                  onClick={() => setCustomBackground('')}
                  className="inline-flex items-center gap-1.5 rounded-md border bg-background px-3 py-1.5 text-xs hover:bg-muted"
                >
                  <RotateCcw className="size-3.5" />
                  {t('media.virtualHumanBackgroundReset')}
                </button>
              </div>
            </div>
          )}
          {backgroundMode !== 'green' && (
            <p className="text-xs text-muted-foreground">
              {t('media.virtualHumanTransparencySupportHint')}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
