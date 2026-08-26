import { createHmac } from 'node:crypto';
import { NextResponse } from 'next/server';
import anchorData from '@/third_party/avatar-sdk-web_3.2.3.1002/anchor.json';
import voiceData from '@/third_party/avatar-sdk-web_3.2.3.1002/record.json';

const DEFAULT_SERVER_URL = 'wss://avatar.cn-huadong-1.xf-yun.com/v1/interact';

function normalizeLanguages(value: string): string {
  const labels = value
    .split(/[,，]/)
    .map((label) => (label.trim().toLowerCase() === 'cn' ? '普通话' : label.trim()))
    .filter(Boolean);
  return [...new Set(labels)].join(',');
}

export const dynamic = 'force-dynamic';

export async function GET() {
  const appId = process.env.XFYUN_VIRTUAL_HUMAN_APP_ID?.trim();
  const apiKey = process.env.XFYUN_VIRTUAL_HUMAN_API_KEY?.trim();
  const apiSecret = process.env.XFYUN_VIRTUAL_HUMAN_API_SECRET?.trim();
  const sceneId = process.env.XFYUN_VIRTUAL_HUMAN_SCENE_ID?.trim();
  const avatarId = process.env.XFYUN_VIRTUAL_HUMAN_AVATAR_ID?.trim();
  const vcn = process.env.XFYUN_VIRTUAL_HUMAN_VCN?.trim();
  const avatarName = process.env.XFYUN_VIRTUAL_HUMAN_AVATAR_NAME?.trim() || avatarId;
  const voiceName = process.env.XFYUN_VIRTUAL_HUMAN_VOICE_NAME?.trim() || vcn;
  const voiceLanguage = process.env.XFYUN_VIRTUAL_HUMAN_VOICE_LANGUAGE?.trim() || '';
  const serverUrl = process.env.XFYUN_VIRTUAL_HUMAN_SERVER_URL?.trim() || DEFAULT_SERVER_URL;

  if (!appId || !apiKey || !apiSecret || !sceneId || !avatarId || !vcn) {
    return NextResponse.json({ enabled: false });
  }

  const url = new URL(serverUrl);
  const date = new Date().toUTCString();
  const origin = `host: ${url.host}\ndate: ${date}\nGET ${url.pathname} HTTP/1.1`;
  const signature = createHmac('sha256', apiSecret).update(origin).digest('base64');
  const authorization = Buffer.from(
    `api_key="${apiKey}", algorithm="hmac-sha256", headers="host date request-line", signature="${signature}"`,
  ).toString('base64');
  url.searchParams.set('authorization', authorization);
  url.searchParams.set('host', url.host);
  url.searchParams.set('date', date);

  return NextResponse.json({
    enabled: true,
    serverUrl,
    appId,
    sceneId,
    avatarId,
    vcn,
    avatarName,
    voiceName,
    voiceLanguage,
    avatars: anchorData.data.records
      .filter((item) => item.isAuth === 1)
      .map((item) => ({
        id: item.anchorId,
        name: item.anchorName,
        thumbUrl: item.thumbUrl || item.pic,
        sex: item.sex,
      })),
    voices: voiceData.data.records
      .filter((item) => item.isAuth === 1)
      .map((item) => ({
        id: item.vcn,
        name: item.vcnName,
        language: normalizeLanguages(item.vcnLang),
        audioUrl: item.audioUrl,
        sex: item.sex,
      })),
    signedUrl: url.toString(),
  });
}
