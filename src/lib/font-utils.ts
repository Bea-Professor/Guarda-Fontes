import type { CatalogFont, FontCollection, SavedFont } from '@/types/fonts';

const loadedStylesheets = new Set<string>();

export const CATEGORY_LABELS: Record<string, string> = {
  'Sans Serif': 'Sem Serifa',
  Serif: 'Serifa',
  Display: 'Display',
  Monospace: 'Monoespaçada',
  Handwriting: 'Manuscrita',
};

export const CATEGORY_OPTIONS = [
  'Todas',
  'Sans Serif',
  'Serif',
  'Display',
  'Monospace',
  'Handwriting',
] as const;

export const PROJECT_TYPES = [
  'Editorial',
  'Web / SaaS',
  'Identidade Visual',
  'E-commerce',
  'Portfólio',
  'App Mobile',
  'Geral',
] as const;

export const TYPOGRAPHY_ROLES = [
  'Títulos',
  'Corpo',
  'Destaque',
  'Código',
  'Geral',
] as const;

export const COLLECTION_SWATCHES = [
  '#C24D2C',
  '#1F5B4C',
  '#284B7A',
  '#9A6324',
  '#7A3649',
  '#3D4347',
  '#4A5D3B',
  '#A64B2A',
] as const;

export const SAMPLE_SENTENCES = [
  'Tipografia é a voz visual de cada projeto.',
  'A rápida raposa marrom salta sobre o cão preguiçoso.',
  '0123456789 — AaBbCc Çç Ãã Éé Ôô',
  'Ritmo, contraste e clareza editorial em cada detalhe.',
  'Arquitetura digital feita para durar.',
];

export function getCategoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? category;
}

export function getFallbackStack(category: string): string {
  switch (category) {
    case 'Serif':
      return 'Georgia, serif';
    case 'Monospace':
      return 'ui-monospace, SFMono-Regular, monospace';
    case 'Handwriting':
      return 'cursive';
    default:
      return 'system-ui, -apple-system, sans-serif';
  }
}

export function buildGoogleFontsCssUrl(
  family: string,
  weights: string[] = ['400', '700'],
  previewOnly = false
): string {
  const encoded = encodeURIComponent(family).replace(/%20/g, '+');
  const numericWeights = Array.from(
    new Set(
      weights
        .map((w) => w.replace(/[^0-9]/g, ''))
        .filter((w) => /^\d{3}$/.test(w))
    )
  ).sort((a, b) => Number(a) - Number(b));

  if (previewOnly) {
    const previewWeights = numericWeights.includes('400')
      ? Array.from(
          new Set(
            ['400', '500', '600', '700'].filter((w) => numericWeights.includes(w))
          )
        )
      : numericWeights.slice(0, 3);
    if (previewWeights.length === 0) {
      return `https://fonts.googleapis.com/css2?family=${encoded}&display=swap`;
    }
    return `https://fonts.googleapis.com/css2?family=${encoded}:wght@${previewWeights.join(';')}&display=swap`;
  }

  if (numericWeights.length === 0) {
    return `https://fonts.googleapis.com/css2?family=${encoded}&display=swap`;
  }
  return `https://fonts.googleapis.com/css2?family=${encoded}:wght@${numericWeights.join(';')}&display=swap`;
}

export function loadFontStylesheet(
  family: string,
  source: 'google' | 'custom',
  weights: string[] = ['400', '700'],
  customStylesheetUrl?: string,
  previewOnly = false
): void {
  if (typeof document === 'undefined') return;

  const url =
    source === 'custom'
      ? customStylesheetUrl?.trim()
      : buildGoogleFontsCssUrl(family, weights, previewOnly);

  if (!url || !/^https?:\/\//i.test(url)) return;
  if (loadedStylesheets.has(url)) return;

  loadedStylesheets.add(url);
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = url;
  link.dataset.guardaFontes = family;
  document.head.appendChild(link);
}

export function formatDatePtBr(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const normalized = dateStr.length === 10 ? `${dateStr}T12:00:00Z` : dateStr;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return dateStr;
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatDateTimePtBr(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function toNextFontIdentifier(family: string): string {
  return family
    .trim()
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .replace(/\s+/g, '_');
}

export function toCssVarName(family: string): string {
  return (
    '--font-' +
    family
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
  );
}

export function generateFontSnippets(font: {
  family: string;
  source: 'google' | 'custom';
  category: string;
  weights: string[];
  stylesheet_url?: string;
}) {
  const cssUrl =
    font.source === 'custom' && font.stylesheet_url
      ? font.stylesheet_url
      : buildGoogleFontsCssUrl(font.family, font.weights);
  const fallback = getFallbackStack(font.category);
  const cssVar = toCssVarName(font.family);
  const nextImport = toNextFontIdentifier(font.family);
  const numericWeights = Array.from(
    new Set(
      font.weights
        .map((w) => w.replace(/[^0-9]/g, ''))
        .filter((w) => /^\d{3}$/.test(w))
    )
  ).sort((a, b) => Number(a) - Number(b));

  const htmlLink =
    font.source === 'google'
      ? `<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link href="${cssUrl}" rel="stylesheet">`
      : cssUrl
        ? `<link href="${cssUrl}" rel="stylesheet">`
        : `/* Adicione o arquivo .woff2 da fonte "${font.family}" via @font-face */`;

  const cssImport = `${cssUrl ? `@import url('${cssUrl}');\n\n` : ''}:root {\n  ${cssVar}: '${font.family}', ${fallback};\n}\n\n.exemplo {\n  font-family: var(${cssVar});\n}`;

  const nextjsCode =
    font.source === 'google'
      ? `import { ${nextImport} } from 'next/font/google';\n\nconst font = ${nextImport}({\n  subsets: ['latin'],\n  weight: [${(numericWeights.length ? numericWeights : ['400']).map((w) => `'${w}'`).join(', ')}],\n  variable: '${cssVar}',\n});`
      : `import localFont from 'next/font/local';\n\nconst font = localFont({\n  src: './fonts/${font.family.toLowerCase().replace(/\s+/g, '-')}.woff2',\n  variable: '${cssVar}',\n});`;

  const tailwindCode = `/* tailwind.config / @theme */\nfontFamily: {\n  '${font.family.toLowerCase().replace(/[^a-z0-9]+/g, '-')}': ["'${font.family}'", ${fallback
    .split(',')
    .map((s) => `'${s.trim()}'`)
    .join(', ')}],\n}`;

  return { htmlLink, cssImport, nextjsCode, tailwindCode, cssUrl };
}

export function generateCollectionCssBundle(
  collection: FontCollection,
  items: Array<{ font: SavedFont; role_hint: string }>
): string {
  const imports = items
    .map(({ font }) => {
      const url =
        font.source === 'google'
          ? buildGoogleFontsCssUrl(font.family, font.weights)
          : font.stylesheet_url;
      return url ? `@import url('${url}');` : `/* Fonte customizada: ${font.family} */`;
    })
    .join('\n');

  const vars = items
    .map(({ font, role_hint }) => {
      const slug = role_hint
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-');
      const fallback = getFallbackStack(font.category);
      return `  --font-${slug}-${font.family.toLowerCase().replace(/[^a-z0-9]+/g, '-')}: '${font.family}', ${fallback};`;
    })
    .join('\n');

  return `/* Guarda-Fontes — Kit Tipográfico: ${collection.name} (${collection.project_type}) */\n${imports}\n\n:root {\n${vars}\n}\n`;
}

export function catalogToSavedPayload(font: CatalogFont) {
  return {
    family: font.family,
    source: 'google' as const,
    category: font.category,
    designers: font.designers,
    weights: font.weights,
    subsets: font.subsets,
    is_variable: font.isVariable,
    axes: font.axes,
    stylesheet_url: buildGoogleFontsCssUrl(font.family, font.weights),
    foundry_url: `https://fonts.google.com/specimen/${encodeURIComponent(font.family).replace(/%20/g, '+')}`,
    license: 'OFL / Open Source',
    catalog_date_added: font.dateAdded || null,
    saved_catalog_modified: font.lastModified || null,
    latest_catalog_modified: font.lastModified || null,
    has_update: false,
  };
}
