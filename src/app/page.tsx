import { GuardaFontesApp } from '@/components/GuardaFontesApp';
import { getLiveFontCatalog } from '@/lib/catalog';
import type { CatalogFont, CatalogStats } from '@/types/fonts';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  let initialCatalog: CatalogFont[] = [];
  let initialTotalFiltered = 0;
  let initialStats: CatalogStats = {
    totalFamilies: 0,
    variableCount: 0,
    latestAddedDate: '',
    latestModifiedDate: '',
    newestFamily: '',
    fetchedAt: new Date().toISOString(),
    source: 'live',
    sourceCounts: {
      google: 0,
      fontshare: 0,
      fontsource: 0,
    },
  };

  try {
    const { fonts, stats } = await getLiveFontCatalog(false);
    const popular = [...fonts].sort((a, b) => a.popularity - b.popularity);
    initialCatalog = popular.slice(0, 24);
    initialTotalFiltered = popular.length;
    initialStats = stats;
  } catch {
    // Client can still retry via /api/catalog if initial server fetch fails
  }

  return (
    <GuardaFontesApp
      initialCatalog={initialCatalog}
      initialTotalFiltered={initialTotalFiltered}
      initialStats={initialStats}
    />
  );
}
