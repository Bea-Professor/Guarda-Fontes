import { NextRequest, NextResponse } from 'next/server';
import { getLiveFontCatalog } from '@/lib/catalog';
import type { CatalogFont } from '@/types/fonts';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const forceRefresh = searchParams.get('refresh') === '1';
    const mode = searchParams.get('mode') ?? 'browse';

    const { fonts, stats } = await getLiveFontCatalog(forceRefresh);

    // Batch lookup for vault sync or niche kits
    const familiesParam = searchParams.get('families');
    if (familiesParam) {
      const requested = new Set(
        familiesParam
          .split('|')
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean)
      );
      const matched = fonts.filter((f) => requested.has(f.family.toLowerCase()));
      return NextResponse.json({
        items: matched,
        stats,
      });
    }

    // Updates radar mode
    if (mode === 'updates') {
      const recentAdded = [...fonts]
        .filter((f) => Boolean(f.dateAdded) && !f.family.startsWith('Noto '))
        .sort((a, b) => b.dateAdded.localeCompare(a.dateAdded) || a.popularity - b.popularity)
        .slice(0, 24);

      const recentUpdated = [...fonts]
        .filter((f) => Boolean(f.lastModified) && !f.family.startsWith('Noto '))
        .sort((a, b) => b.lastModified.localeCompare(a.lastModified) || a.popularity - b.popularity)
        .slice(0, 24);

      return NextResponse.json({
        recentAdded,
        recentUpdated,
        stats,
      });
    }

    // Standard multi-foundry catalog browse mode
    const q = (searchParams.get('q') ?? '').trim().toLowerCase();
    const category = searchParams.get('category') ?? 'Todas';
    const sourceFilter = searchParams.get('source') ?? 'all';
    const variableOnly = searchParams.get('variable') === '1';
    const sort = searchParams.get('sort') ?? 'popular';
    const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);
    const limit = Math.min(60, Math.max(12, Number(searchParams.get('limit') ?? '24') || 24));

    let filtered: CatalogFont[] = fonts;

    if (sourceFilter && sourceFilter !== 'all') {
      filtered = filtered.filter((f) => f.source === sourceFilter);
    }

    if (category && category !== 'Todas') {
      filtered = filtered.filter((f) => f.category === category);
    }

    if (variableOnly) {
      filtered = filtered.filter((f) => f.isVariable);
    }

    if (q) {
      filtered = filtered.filter(
        (f) =>
          f.family.toLowerCase().includes(q) ||
          f.designers.some((d) => d.toLowerCase().includes(q)) ||
          f.category.toLowerCase().includes(q) ||
          f.source.toLowerCase().includes(q)
      );
    }

    const sorted = [...filtered].sort((a, b) => {
      switch (sort) {
        case 'trending':
          return a.trending - b.trending;
        case 'newest':
          return b.dateAdded.localeCompare(a.dateAdded) || a.popularity - b.popularity;
        case 'updated':
          return b.lastModified.localeCompare(a.lastModified) || a.popularity - b.popularity;
        case 'alpha':
          return a.family.localeCompare(b.family);
        case 'popular':
        default:
          return a.popularity - b.popularity;
      }
    });

    const totalFiltered = sorted.length;
    const start = (page - 1) * limit;
    const items = sorted.slice(start, start + limit);

    return NextResponse.json({
      items,
      totalFiltered,
      page,
      limit,
      hasMore: start + limit < totalFiltered,
      stats,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erro interno ao buscar catálogo';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
