export type FontSource = 'google' | 'fontshare' | 'fontsource' | 'custom';

export interface FontAxis {
  tag: string;
  min: number;
  max: number;
  defaultValue: number;
}

export interface CatalogFont {
  family: string;
  source: Exclude<FontSource, 'custom'>;
  sourceId: string;
  category: string;
  designers: string[];
  weights: string[];
  hasItalic: boolean;
  subsets: string[];
  isVariable: boolean;
  axes: FontAxis[];
  stylesheetUrl: string;
  foundryUrl: string;
  license: string;
  lastModified: string;
  dateAdded: string;
  popularity: number;
  trending: number;
}

export interface CatalogStats {
  totalFamilies: number;
  variableCount: number;
  latestAddedDate: string;
  latestModifiedDate: string;
  newestFamily: string;
  fetchedAt: string;
  source: 'live' | 'cache';
  sourceCounts: {
    google: number;
    fontshare: number;
    fontsource: number;
  };
}

export interface CatalogResponse {
  items: CatalogFont[];
  totalFiltered: number;
  page: number;
  limit: number;
  hasMore: boolean;
  stats: CatalogStats;
}

export interface CatalogUpdatesResponse {
  recentAdded: CatalogFont[];
  recentUpdated: CatalogFont[];
  stats: CatalogStats;
}

export interface SavedFont {
  id: number;
  user_id: string;
  family: string;
  source: FontSource;
  source_id: string;
  category: string;
  designers: string[];
  weights: string[];
  subsets: string[];
  is_variable: boolean;
  axes: FontAxis[];
  stylesheet_url: string;
  foundry_url: string;
  license: string;
  notes: string;
  tags: string[];
  is_favorite: boolean;
  is_active: boolean;
  activated_at: string | null;
  active_apps: string[];
  catalog_date_added: string | null;
  saved_catalog_modified: string | null;
  latest_catalog_modified: string | null;
  has_update: boolean;
  created_at: string;
  updated_at: string;
}

export interface FontCollection {
  id: number;
  user_id: string;
  name: string;
  description: string;
  color: string;
  project_type: string;
  created_at: string;
  updated_at: string;
}

export type TypographyRole = 'Títulos' | 'Corpo' | 'Destaque' | 'Código' | 'Geral';

export interface CollectionFontLink {
  id: number;
  user_id: string;
  collection_id: number;
  saved_font_id: number;
  role_hint: string;
  created_at: string;
}

export interface FontSyncLog {
  id: number;
  user_id: string;
  synced_at: string;
  total_catalog_fonts: number;
  new_fonts_found: number;
  saved_fonts_updated: number;
  newest_font_family: string | null;
  latest_catalog_date: string | null;
}

export interface BridgeDevice {
  id: number;
  user_id: string;
  device_key: string;
  device_name: string;
  platform: string;
  synced_count: number;
  last_seen_at: string;
  created_at: string;
}

export type ActiveTab = 'catalog' | 'niches' | 'vault' | 'collections' | 'updates';
