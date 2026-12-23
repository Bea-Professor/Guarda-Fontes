export interface FontAxis {
  tag: string;
  min: number;
  max: number;
  defaultValue: number;
}

export interface CatalogFont {
  family: string;
  category: string;
  designers: string[];
  weights: string[];
  hasItalic: boolean;
  subsets: string[];
  isVariable: boolean;
  axes: FontAxis[];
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
  source: 'google' | 'custom';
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

export type ActiveTab = 'catalog' | 'vault' | 'collections' | 'updates';
