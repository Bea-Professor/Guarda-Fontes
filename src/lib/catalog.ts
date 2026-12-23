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
  isNoto?: boolean;
}

interface RawGoogleMetadata {
  familyMetadataList?: RawGoogleFamily[];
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
  if (/sans/i.test(cleaned)) return 'Sans Serif';
  if (/^serif$/i.test(cleaned)) return 'Serif';
  if (/mono/i.test(cleaned)) return 'Monospace';
  if (/hand/i.test(cleaned)) return 'Handwriting';
  if (/display/i.test(cleaned)) return 'Display';
  return cleaned;
}

function parseWeights(fontsMap?: Record<string, unknown>): {
  weights: string[];
  hasItalic: boolean;
} {
  if (!fontsMap) return { weights: ['400'], hasItalic: false };
  const keys = Object.keys(fontsMap);
  let hasItalic = false;
  const weightSet = new Set<string>();

  for (const key of keys) {
    if (key.endsWith('i')) {
      hasItalic = true;
    }
    const numeric = key.replace(/[^0-9]/g, '');
    if (numeric) {
      weightSet.add(numeric);
    }
  }

  const weights = Array.from(weightSet).sort((a, b) => Number(a) - Number(b));
  return {
    weights: weights.length > 0 ? weights : ['400'],
    hasItalic,
  };
}

function parseRawMetadata(raw: RawGoogleMetadata): CatalogFont[] {
  const list = raw.familyMetadataList ?? [];
  const parsed: CatalogFont[] = [];

  for (const item of list) {
    if (!item.family) continue;
    const { weights, hasItalic } = parseWeights(item.fonts);
    const axes: FontAxis[] = (item.axes ?? []).map((a) => ({
      tag: a.tag,
      min: Number(a.min),
      max: Number(a.max),
      defaultValue: Number(a.defaultValue),
    }));

    parsed.push({
      family: item.family,
      category: normalizeCategory(item.category),
      designers: (item.designers ?? []).filter(Boolean),
      weights,
      hasItalic,
      subsets: (item.subsets ?? ['latin']).filter((s) => s !== 'menu'),
      isVariable: axes.length > 0,
      axes,
      lastModified: item.lastModified ?? '',
      dateAdded: item.dateAdded ?? '',
      popularity: typeof item.popularity === 'number' ? item.popularity : 9999,
      trending: typeof item.trending === 'number' ? item.trending : 9999,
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

  const response = await fetch('https://fonts.google.com/metadata/fonts', {
    cache: forceRefresh ? 'no-store' : 'force-cache',
    next: forceRefresh ? undefined : { revalidate: 3600 },
    headers: {
      Accept: 'application/json',
      'User-Agent': 'Guarda-Fontes/1.0',
    },
  });

  if (!response.ok) {
    if (memoryCache) {
      return {
        fonts: memoryCache.fonts,
        stats: { ...memoryCache.stats, source: 'cache' },
      };
    }
    throw new Error(`Falha ao sincronizar catálogo de fontes (${response.status})`);
  }

  const rawText = await response.text();
  // Google's metadata endpoint occasionally prefixes XSSI protection `)]}'`
  const jsonStart = rawText.indexOf('{');
  const parsedJson = JSON.parse(jsonStart > 0 ? rawText.slice(jsonStart) : rawText) as RawGoogleMetadata;
  const fonts = parseRawMetadata(parsedJson);

  let latestAddedDate = '';
  let newestFamily = '';
  let latestModifiedDate = '';
  let variableCount = 0;

  for (const font of fonts) {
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
    totalFamilies: fonts.length,
    variableCount,
    latestAddedDate,
    latestModifiedDate,
    newestFamily,
    fetchedAt: new Date().toISOString(),
  };

  memoryCache = {
    fonts,
    stats: baseStats,
    expiresAt: now + CACHE_TTL_MS,
  };

  return {
    fonts,
    stats: { ...baseStats, source: 'live' },
  };
}
