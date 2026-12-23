import {
  buildFontshareCssUrl,
  buildFontsourceCssUrl,
  buildGoogleFontsCssUrl,
} from '@/lib/font-utils';
import type { CatalogFont, CatalogStats, FontAxis } from '@/types/fonts';

interface RawGoogleAxis {
  tag: string;
  min: number;
  max: number;
  defaultValue: number;
}

interface RawGoogleFamily {
  family: string;
  category?: string;
  designers?: string[];
  subsets?: string[];
  fonts?: Record<string, unknown>;
  axes?: RawGoogleAxis[];
  lastModified?: string;
  dateAdded?: string;
  popularity?: number;
  trending?: number;
}

interface RawGoogleMetadata {
  familyMetadataList?: RawGoogleFamily[];
}

interface RawFontshareFont {
  slug: string;
  name: string;
  category?: string;
  designers?: Array<{ name?: string } | string>;
  inserted_at?: string;
  views?: number;
  views_recent?: number;
  is_hot?: boolean;
  styles?: Array<{
    is_italic?: boolean;
    is_variable?: boolean;
    weight?: { weight?: number };
  }>;
  axes?: Array<{
    property?: string;
    name?: string;
    range_left?: number;
    range_right?: number;
    range_default?: number;
  }>;
}

interface RawFontshareResponse {
  fonts?: RawFontshareFont[];
}

interface RawFontsourceItem {
  id: string;
  family: string;
  subsets?: string[];
  weights?: number[];
  styles?: string[];
  variable?: boolean;
  lastModified?: string;
  category?: string;
  license?: string;
  type?: string;
}

interface CachedCatalog {
  fonts: CatalogFont[];
  stats: Omit<CatalogStats, 'source'>;
  expiresAt: number;
}

const CACHE_TTL_MS = 1000 * 60 * 60; // 1 hour
let memoryCache: CachedCatalog | null = null;

function normalizeCategory(raw?: string): string {
  if (!raw) return 'Sans Serif';
  const cleaned = raw.trim();
  if (/mono/i.test(cleaned)) return 'Monospace';
  if (/hand|script/i.test(cleaned)) return 'Handwriting';
  if (/display|blackletter/i.test(cleaned)) return 'Display';
  if (/serif|slab/i.test(cleaned) && !/sans/i.test(cleaned)) return 'Serif';
  if (/sans/i.test(cleaned)) return 'Sans Serif';
  return 'Display';
}

function parseGoogleWeights(fontsMap?: Record<string, unknown>): {
  weights: string[];
  hasItalic: boolean;
} {
  if (!fontsMap) return { weights: ['400'], hasItalic: false };
  const keys = Object.keys(fontsMap);
  let hasItalic = false;
  const weightSet = new Set<string>();

  for (const key of keys) {
    if (key.endsWith('i')) hasItalic = true;
    const numeric = key.replace(/[^0-9]/g, '');
    if (numeric) weightSet.add(numeric);
  }

  const weights = Array.from(weightSet).sort((a, b) => Number(a) - Number(b));
  return {
    weights: weights.length > 0 ? weights : ['400'],
    hasItalic,
  };
}

async function fetchGoogleFonts(forceRefresh: boolean): Promise<CatalogFont[]> {
  const response = await fetch('https://fonts.google.com/metadata/fonts', {
    cache: forceRefresh ? 'no-store' : 'force-cache',
    next: forceRefresh ? undefined : { revalidate: 3600 },
    headers: { Accept: 'application/json', 'User-Agent': 'Guarda-Fontes/2.0' },
  });
  if (!response.ok) throw new Error(`Google Fonts ${response.status}`);

  const rawText = await response.text();
  const jsonStart = rawText.indexOf('{');
  const parsedJson = JSON.parse(
    jsonStart > 0 ? rawText.slice(jsonStart) : rawText
  ) as RawGoogleMetadata;

  const parsed: CatalogFont[] = [];
  for (const item of parsedJson.familyMetadataList ?? []) {
    if (!item.family) continue;
    const { weights, hasItalic } = parseGoogleWeights(item.fonts);
    const axes: FontAxis[] = (item.axes ?? []).map((a) => ({
      tag: a.tag,
      min: Number(a.min),
      max: Number(a.max),
      defaultValue: Number(a.defaultValue),
    }));

    parsed.push({
      family: item.family,
      source: 'google',
      sourceId: item.family,
      category: normalizeCategory(item.category),
      designers: (item.designers ?? []).filter(Boolean),
      weights,
      hasItalic,
      subsets: (item.subsets ?? ['latin']).filter((s) => s !== 'menu'),
      isVariable: axes.length > 0,
      axes,
      stylesheetUrl: buildGoogleFontsCssUrl(item.family, weights),
      foundryUrl: `https://fonts.google.com/specimen/${encodeURIComponent(item.family).replace(/%20/g, '+')}`,
      license: 'OFL / Open Source',
      lastModified: item.lastModified ?? '',
      dateAdded: item.dateAdded ?? '',
      popularity: typeof item.popularity === 'number' ? item.popularity + 25 : 9999,
      trending: typeof item.trending === 'number' ? item.trending + 20 : 9999,
    });
  }

  return parsed;
}

async function fetchFontshareFonts(forceRefresh: boolean): Promise<CatalogFont[]> {
  const response = await fetch('https://api.fontshare.com/v2/fonts', {
    cache: forceRefresh ? 'no-store' : 'force-cache',
    next: forceRefresh ? undefined : { revalidate: 3600 },
    headers: { Accept: 'application/json', 'User-Agent': 'Guarda-Fontes/2.0' },
  });
  if (!response.ok) throw new Error(`Fontshare ${response.status}`);

  const data = (await response.json()) as RawFontshareResponse;
  const sortedByViews = [...(data.fonts ?? [])].sort(
    (a, b) => (b.views ?? 0) - (a.views ?? 0)
  );
  const rankBySlug = new Map(sortedByViews.map((f, idx) => [f.slug, idx + 1]));

  const sortedByRecent = [...(data.fonts ?? [])].sort(
    (a, b) => (b.views_recent ?? 0) - (a.views_recent ?? 0)
  );
  const trendBySlug = new Map(sortedByRecent.map((f, idx) => [f.slug, idx + 1]));

  const parsed: CatalogFont[] = [];
  for (const item of data.fonts ?? []) {
    if (!item.name || !item.slug) continue;

    const weightSet = new Set<string>();
    let hasItalic = false;
    let hasVarStyle = false;
    for (const st of item.styles ?? []) {
      if (st.is_italic) hasItalic = true;
      if (st.is_variable) hasVarStyle = true;
      const w = st.weight?.weight;
      if (typeof w === 'number' && w >= 100 && w <= 900) {
        weightSet.add(String(w));
      }
    }
    const weights = Array.from(weightSet).sort((a, b) => Number(a) - Number(b));
    if (weights.length === 0) weights.push('400');

    const axes: FontAxis[] = (item.axes ?? [])
      .filter((a) => a.property || a.name)
      .map((a) => ({
        tag: (a.property ?? a.name ?? 'wght').slice(0, 4),
        min: Number(a.range_left ?? 100),
        max: Number(a.range_right ?? 900),
        defaultValue: Number(a.range_default ?? 400),
      }));

    const designers = (item.designers ?? [])
      .map((d) => (typeof d === 'string' ? d : d.name ?? ''))
      .filter(Boolean);

    const insertedDate = item.inserted_at ? item.inserted_at.slice(0, 10) : '';
    const rank = rankBySlug.get(item.slug) ?? 80;
    const trendRank = trendBySlug.get(item.slug) ?? 80;

    parsed.push({
      family: item.name,
      source: 'fontshare',
      sourceId: item.slug,
      category: normalizeCategory(item.category),
      designers: designers.length > 0 ? designers : ['Indian Type Foundry'],
      weights,
      hasItalic,
      subsets: ['latin'],
      isVariable: hasVarStyle || axes.length > 0,
      axes,
      stylesheetUrl: buildFontshareCssUrl(item.slug, weights),
      foundryUrl: `https://www.fontshare.com/fonts/${encodeURIComponent(item.slug)}`,
      license: 'ITF Free Font License (Uso Comercial)',
      lastModified: insertedDate,
      dateAdded: insertedDate,
      // Give top Fontshare designer favorites great visibility alongside top Google Fonts
      popularity: rank <= 25 ? rank : rank + 110,
      trending: trendRank <= 20 ? trendRank : trendRank + 80,
    });
  }

  return parsed;
}

async function fetchFontsourceIndieFonts(forceRefresh: boolean): Promise<CatalogFont[]> {
  const response = await fetch('https://api.fontsource.org/v1/fonts', {
    cache: forceRefresh ? 'no-store' : 'force-cache',
    next: forceRefresh ? undefined : { revalidate: 3600 },
    headers: { Accept: 'application/json', 'User-Agent': 'Guarda-Fontes/2.0' },
  });
  if (!response.ok) throw new Error(`Fontsource ${response.status}`);

  const data = (await response.json()) as RawFontsourceItem[];
  const indie = data.filter((item) => item.type && item.type !== 'google');

  const parsed: CatalogFont[] = [];
  for (let i = 0; i < indie.length; i += 1) {
    const item = indie[i];
    if (!item.family || !item.id) continue;
    const weights = (item.weights ?? [400])
      .map((w) => String(w))
      .sort((a, b) => Number(a) - Number(b));

    parsed.push({
      family: item.family,
      source: 'fontsource',
      sourceId: item.id,
      category: normalizeCategory(item.category),
      designers: ['Fundição Open Source'],
      weights: weights.length > 0 ? weights : ['400'],
      hasItalic: (item.styles ?? []).includes('italic'),
      subsets: item.subsets ?? ['latin'],
      isVariable: Boolean(item.variable),
      axes: item.variable ? [{ tag: 'wght', min: 100, max: 900, defaultValue: 400 }] : [],
      stylesheetUrl: buildFontsourceCssUrl(item.id),
      foundryUrl: `https://fontsource.org/fonts/${encodeURIComponent(item.id)}`,
      license: item.license || 'Open Source',
      lastModified: item.lastModified ?? '',
      dateAdded: item.lastModified ?? '',
      popularity: 180 + i,
      trending: 220 + i,
    });
  }

  return parsed;
}

export async function getLiveFontCatalog(forceRefresh = false): Promise<{
  fonts: CatalogFont[];
  stats: CatalogStats;
}> {
  const now = Date.now();
  if (!forceRefresh && memoryCache && memoryCache.expiresAt > now) {
    return {
      fonts: memoryCache.fonts,
      stats: { ...memoryCache.stats, source: 'cache' },
    };
  }

  const [googleRes, fontshareRes, fontsourceRes] = await Promise.allSettled([
    fetchGoogleFonts(forceRefresh),
    fetchFontshareFonts(forceRefresh),
    fetchFontsourceIndieFonts(forceRefresh),
  ]);

  const googleFonts = googleRes.status === 'fulfilled' ? googleRes.value : [];
  const fontshareFonts = fontshareRes.status === 'fulfilled' ? fontshareRes.value : [];
  const fontsourceFonts = fontsourceRes.status === 'fulfilled' ? fontsourceRes.value : [];

  if (googleFonts.length === 0 && fontshareFonts.length === 0 && fontsourceFonts.length === 0) {
    if (memoryCache) {
      return {
        fonts: memoryCache.fonts,
        stats: { ...memoryCache.stats, source: 'cache' },
      };
    }
    throw new Error('Não foi possível sincronizar os catálogos de fontes.');
  }

  // Deduplicate by lowercase family name (prefer Fontshare > Google > Fontsource Indie)
  const seen = new Set<string>();
  const combined: CatalogFont[] = [];
  const sourceCounts = { google: 0, fontshare: 0, fontsource: 0 };

  for (const list of [fontshareFonts, googleFonts, fontsourceFonts]) {
    for (const font of list) {
      const key = font.family.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      combined.push(font);
      sourceCounts[font.source] += 1;
    }
  }

  let latestAddedDate = '';
  let newestFamily = '';
  let latestModifiedDate = '';
  let variableCount = 0;

  for (const font of combined) {
    if (font.isVariable) variableCount += 1;
    if (font.dateAdded > latestAddedDate) {
      latestAddedDate = font.dateAdded;
      newestFamily = font.family;
    }
    if (font.lastModified > latestModifiedDate) {
      latestModifiedDate = font.lastModified;
    }
  }

  const baseStats = {
    totalFamilies: combined.length,
    variableCount,
    latestAddedDate,
    latestModifiedDate,
    newestFamily,
    fetchedAt: new Date().toISOString(),
    sourceCounts,
  };

  memoryCache = {
    fonts: combined,
    stats: baseStats,
    expiresAt: now + CACHE_TTL_MS,
  };

  return {
    fonts: combined,
    stats: { ...baseStats, source: 'live' },
  };
}
