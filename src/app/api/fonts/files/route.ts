import { NextRequest, NextResponse } from 'next/server';
import { buildFontshareCssUrl, buildGoogleFontsCssUrl } from '@/lib/font-utils';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const family = (searchParams.get('family') ?? '').trim();
    const source = (searchParams.get('source') ?? 'google').trim();
    const sourceId = (searchParams.get('sourceId') ?? '').trim();
    const weights = (searchParams.get('weights') ?? '400,700')
      .split(',')
      .map((w) => w.trim())
      .filter(Boolean);
    const customUrl = (searchParams.get('stylesheetUrl') ?? '').trim();

    if (!family) {
      return NextResponse.json({ error: 'Família não informada.' }, { status: 400 });
    }

    let cssUrl = customUrl;
    if (source === 'google') {
      cssUrl = buildGoogleFontsCssUrl(family, weights, false);
    } else if (source === 'fontshare' && sourceId) {
      cssUrl = buildFontshareCssUrl(sourceId, weights);
    }

    if (!cssUrl || !/^https?:\/\//i.test(cssUrl)) {
      return NextResponse.json({ files: [], note: 'Fonte sem URL CSS de arquivos .ttf.' });
    }

    const res = await fetch(cssUrl, {
      headers: { 'User-Agent': 'GuardaFontesDesktop/1.0' },
      cache: 'no-store',
    });

    if (!res.ok) {
      return NextResponse.json({ files: [], note: 'Não foi possível obter os arquivos agora.' });
    }

    const css = await res.text();
    const blocks = css.split('@font-face').slice(1);
    const files: Array<{ weight: string; style: string; url: string; format: string }> = [];
    const seen = new Set<string>();

    for (const block of blocks) {
      const weightMatch = block.match(/font-weight:\s*([^;]+)/i);
      const styleMatch = block.match(/font-style:\s*([^;]+)/i);
      const urlMatches = [...block.matchAll(/url\((['"]?)([^)'"\s]+)\1\)/g)];

      for (const m of urlMatches) {
        let rawUrl = m[2];
        if (rawUrl.startsWith('//')) rawUrl = `https:${rawUrl}`;
        else if (rawUrl.startsWith('./') || rawUrl.startsWith('../')) {
          rawUrl = new URL(rawUrl, cssUrl).toString();
        }
        if (/\.(ttf|otf)(\?.*)?$/i.test(rawUrl) && !seen.has(rawUrl)) {
          seen.add(rawUrl);
          files.push({
            weight: weightMatch?.[1]?.trim() ?? '400',
            style: styleMatch?.[1]?.trim() ?? 'normal',
            url: rawUrl,
            format: /\.otf(\?|$)/i.test(rawUrl) ? 'OTF' : 'TTF',
          });
        }
      }
    }

    return NextResponse.json({ family, files });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erro ao listar arquivos de fonte.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
