'use client';

import { useEffect, useRef, useState } from 'react';
import type AvatarPlatform from '@/third_party/avatar-sdk-web_3.2.3.1002/esm/index.js';
import { useSettingsStore } from '@/lib/store/settings';
import { useI18n } from '@/lib/hooks/use-i18n';

interface VirtualHumanPanelProps {
  readonly speech: string | null;
  readonly playing: boolean;
  readonly isPresenting?: boolean;
  readonly onActiveChange?: (active: boolean) => void;
}

type AvatarInstance = InstanceType<typeof AvatarPlatform>;
type AvatarPlatformConstructor = typeof AvatarPlatform;

export function VirtualHumanPanel({ speech, playing, isPresenting = false, onActiveChange }: VirtualHumanPanelProps) {
  const { t } = useI18n();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const avatarRef = useRef<AvatarInstance | null>(null);
  const lastSpeechRef = useRef<string | null>(null);
  const [config, setConfig] = useState<{
    enabled: boolean;
    signedUrl?: string;
    serverUrl?: string;
    appId?: string;
    sceneId?: string;
    avatarId?: string;
    vcn?: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [avatarReady, setAvatarReady] = useState(false);
  const [needsUserPlayback, setNeedsUserPlayback] = useState(false);
  const [startRequested, setStartRequested] = useState(true);
  const selectedAvatarId = useSettingsStore((s) => s.virtualHumanAvatarId);
  const selectedVoiceId = useSettingsStore((s) => s.virtualHumanVoiceId);
  const bilingual = useSettingsStore((s) => s.virtualHumanBilingual);
  const chineseVoiceId = useSettingsStore((s) => s.virtualHumanChineseVoiceId);
  const englishVoiceId = useSettingsStore((s) => s.virtualHumanEnglishVoiceId);
  const backgroundMode = useSettingsStore((s) => s.virtualHumanBackgroundMode);
  const customBackground = useSettingsStore((s) => s.virtualHumanCustomBackground);
  const backgroundZoom = useSettingsStore((s) => s.virtualHumanBackgroundZoom);
  const backgroundPositionX = useSettingsStore((s) => s.virtualHumanBackgroundPositionX);
  const backgroundPositionY = useSettingsStore((s) => s.virtualHumanBackgroundPositionY);
  const isChineseSpeech = !!speech && /[\u3400-\u9fff]/.test(speech);
  const activeVoiceId = bilingual
    ? (isChineseSpeech ? chineseVoiceId : englishVoiceId) || selectedVoiceId || config?.vcn || ''
    : selectedVoiceId || config?.vcn || '';
  const startVoiceId = bilingual
    ? selectedVoiceId || englishVoiceId || chineseVoiceId || config?.vcn || ''
    : selectedVoiceId || config?.vcn || '';
  const isEnglishVoice = /(?:EnUs|EnGb|英语|English)/i.test(activeVoiceId);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/xfyun/avatar-config')
      .then((response) => response.json())
      .then((value) => !cancelled && setConfig(value))
      .catch(() => !cancelled && setConfig({ enabled: false }));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!config?.enabled || !wrapperRef.current || !config.signedUrl || !startRequested) return;
    let cancelled = false;
    void (async () => {
      try {
        if (cancelled || !wrapperRef.current) return;
        if (!navigator.mediaDevices) {
          throw new Error('当前浏览器未提供 mediaDevices，请使用 localhost 或 HTTPS 打开页面');
        }
        const sdk = await import('@/third_party/avatar-sdk-web_3.2.3.1002/esm/index.js');
        if (cancelled || !wrapperRef.current) return;
        const AvatarPlatformConstructor = sdk.default as AvatarPlatformConstructor;
        const avatar = new AvatarPlatformConstructor();
        const avatarId = selectedAvatarId || config.avatarId!;
        const vcn = startVoiceId || config.vcn!;
        avatar.setApiInfo({
          signedUrl: config.signedUrl!,
          serverUrl: config.serverUrl!,
          appId: config.appId!,
          sceneId: config.sceneId!,
        });
        avatar.setGlobalParams({
          stream: {
            protocol: 'xrtc',
            fps: 25,
            bitrate: 1200 * 1024,
            alpha: backgroundMode === 'green' ? 0 : 1,
          },
          avatar: Object.assign(
            { avatar_id: avatarId, width: 360, height: 640 },
            {
              stream: {
                protocol: 'xrtc',
                fps: 25,
                bitrate: 1200,
                alpha: backgroundMode === 'green' ? 0 : 1,
              },
            },
          ),
          tts: { vcn, speed: 50, pitch: 50, volume: 50 },
        });
        await avatar.start({ wrapper: wrapperRef.current });
        // Configure the SDK's actual internal player after start. Creating a
        // separate player before start does not affect the player used by XRTC.
        const player = avatar.player;
        if (player) {
          player.defaultMuted = true;
          player.muted = true;
          player.on('not-allowed', () => setNeedsUserPlayback(true));
        }
        if (!cancelled) {
          avatarRef.current = avatar;
          lastSpeechRef.current = null;
          setAvatarReady(true);
          // Keep the user-gesture prompt if autoplay was rejected during start.
          onActiveChange?.(true);
        }
      } catch (cause) {
        if (!cancelled) {
          const message = cause instanceof Error ? cause.message : '数字人启动失败';
          if (/notallowed|user.?interact|autoplay/i.test(message)) setNeedsUserPlayback(true);
          setError(message);
          setStartRequested(false);
        }
      }
    })();
    return () => {
      cancelled = true;
      avatarRef.current?.interrupt?.();
      avatarRef.current?.stop?.();
      avatarRef.current?.destroy?.();
      avatarRef.current = null;
      setAvatarReady(false);
      setNeedsUserPlayback(false);
      onActiveChange?.(false);
    };
  }, [backgroundMode, config, onActiveChange, selectedAvatarId, startRequested, startVoiceId]);

  useEffect(() => {
    if (!playing || !speech || speech === lastSpeechRef.current || !avatarRef.current) return;
    lastSpeechRef.current = speech;
    console.info('[VirtualHuman] writeText', { length: speech.length, preview: speech.slice(0, 40) });
    const tts = activeVoiceId ? { vcn: activeVoiceId } : undefined;
    void avatarRef.current
      // Course narration is already generated text. `nlp: true` routes it
      // through XFYun's optional large-model pipeline and requires extra
      // account configuration (which causes the `top_url` error).
      .writeText(speech, { nlp: false, tts })
      .then((requestId) => console.info('[VirtualHuman] writeText accepted', requestId))
      .catch((cause) => setError(cause instanceof Error ? cause.message : '数字人播报失败'));
  }, [activeVoiceId, avatarReady, playing, speech]);

  useEffect(() => {
    if (!playing) avatarRef.current?.interrupt?.();
  }, [playing]);

  const enablePlayback = async () => {
    const player = avatarRef.current?.player;
    if (!player) return;
    try {
      player.muted = false;
      await player.resume();
      setNeedsUserPlayback(false);
      if (lastSpeechRef.current) {
        const tts = activeVoiceId ? { vcn: activeVoiceId } : undefined;
        await avatarRef.current?.writeText(lastSpeechRef.current, { nlp: false, tts });
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '数字人播放需要浏览器授权');
    }
  };

  if (!config?.enabled) return null;
  return (
    <aside
      className={
        isPresenting
          ? 'absolute bottom-3 left-3 z-[120] flex h-[52dvh] w-auto min-h-[135px] max-h-[270px] min-w-[76px] max-w-[170px] aspect-[9/16] flex-col overflow-hidden rounded-none border-0 shadow-none'
          : 'relative flex aspect-[9/16] h-64 min-h-0 w-auto max-w-[280px] shrink-0 self-center flex-col overflow-hidden rounded-lg border border-gray-200 shadow-lg dark:border-gray-700 lg:h-full lg:self-auto'
      }
      aria-label="讯飞数字人"
    >
      {backgroundMode === 'custom' && customBackground && (
        <img
          src={customBackground}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 size-full object-cover"
          style={{
            transform: `translate(${backgroundPositionX}%, ${backgroundPositionY}%) scale(${backgroundZoom})`,
            transformOrigin: 'center',
          }}
        />
      )}
      <div ref={wrapperRef} className="relative z-[1] min-h-0 flex-1 bg-transparent" />
      {!startRequested && !avatarReady && (
        <button
          type="button"
          onClick={() => {
            setError(null);
            setStartRequested(true);
          }}
          className="absolute inset-x-3 top-3 z-10 rounded-md bg-violet-600/90 px-3 py-2 text-xs text-white hover:bg-violet-600"
        >
          {t('generation.virtualHumanConnect')}
        </button>
      )}
      {needsUserPlayback && (
        <button
          type="button"
          onClick={() => void enablePlayback()}
          className="absolute inset-x-3 top-3 z-10 rounded-md bg-black/75 px-3 py-2 text-xs text-white hover:bg-black/90"
        >
          {t('generation.virtualHumanEnablePlayback')}
        </button>
      )}
      {error && (
        <div className="border-t border-red-900/50 bg-red-950/80 px-3 py-2 text-xs text-red-200">
          {error}
        </div>
      )}
      {isChineseSpeech && isEnglishVoice && (
        <div className="border-t border-amber-800/50 bg-amber-950/80 px-3 py-2 text-xs text-amber-100">
          {t('generation.virtualHumanLanguageMismatch')}
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event('open-virtual-human-settings'))}
            className="mt-2 block w-full rounded-md border border-amber-300/50 bg-amber-400/20 px-2.5 py-1.5 text-center font-medium text-amber-100 transition-colors hover:bg-amber-400/35"
          >
            {t('generation.virtualHumanOpenSettings')}
          </button>
        </div>
      )}
    </aside>
  );
}
