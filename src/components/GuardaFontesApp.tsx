'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  Bookmark,
  Compass,
  Download,
  FolderKanban,
  LogIn,
  LogOut,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Sun,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  buildGoogleFontsCssUrl,
  catalogToSavedPayload,
  CATEGORY_OPTIONS,
  formatDatePtBr,
  getCategoryLabel,
  SAMPLE_SENTENCES,
} from '@/lib/font-utils';
import type {
  ActiveTab,
  CatalogFont,
  CatalogResponse,
  CatalogStats,
  CatalogUpdatesResponse,
  CollectionFontLink,
  FontCollection,
  FontSyncLog,
  SavedFont,
} from '@/types/fonts';
import { AuthModal } from './AuthModal';
import { CollectionModal } from './CollectionModal';
import { CollectionsView } from './CollectionsView';
import { CustomFontModal } from './CustomFontModal';
import { FontInspectorDrawer, type InspectedFont } from './FontInspectorDrawer';
import { SpecimenCard } from './SpecimenCard';
import { UpdatesView } from './UpdatesView';

interface GuardaFontesAppProps {
  initialCatalog: CatalogFont[];
  initialTotalFiltered: number;
  initialStats: CatalogStats;
}

export function GuardaFontesApp({
  initialCatalog,
  initialTotalFiltered,
  initialStats,
}: GuardaFontesAppProps) {
  const supabase = useMemo(() => createClient(), []);

  // Auth & User Vault state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [savedFonts, setSavedFonts] = useState<SavedFont[]>([]);
  const [collections, setCollections] = useState<FontCollection[]>([]);
  const [collectionLinks, setCollectionLinks] = useState<CollectionFontLink[]>([]);
  const [syncLogs, setSyncLogs] = useState<FontSyncLog[]>([]);
  const [vaultLoading, setVaultLoading] = useState(false);

  // Navigation & Global Specimen Controls
  const [activeTab, setActiveTab] = useState<ActiveTab>('catalog');
  const [previewText, setPreviewText] = useState(SAMPLE_SENTENCES[0]);
  const [previewSize, setPreviewSize] = useState(38);
  const [previewWeight, setPreviewWeight] = useState('400');
  const [darkPreview, setDarkPreview] = useState(false);

  // Catalog Browse state
  const [catalogItems, setCatalogItems] = useState<CatalogFont[]>(initialCatalog);
  const [catalogTotal, setCatalogTotal] = useState(initialTotalFiltered);
  const [catalogStats, setCatalogStats] = useState<CatalogStats>(initialStats);
  const [catalogPage, setCatalogPage] = useState(1);
  const [catalogHasMore, setCatalogHasMore] = useState(initialCatalog.length < initialTotalFiltered);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('Todas');
  const [variableOnly, setVariableOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'popular' | 'trending' | 'newest' | 'updated' | 'alpha'>(
    'popular'
  );

  // Vault Filters
  const [vaultSearch, setVaultSearch] = useState('');
  const [vaultCategory, setVaultCategory] = useState('Todas');
  const [vaultFavoritesOnly, setVaultFavoritesOnly] = useState(false);
  const [vaultCollectionFilter, setVaultCollectionFilter] = useState<string>('all');

  // Updates Radar state
  const [recentAdded, setRecentAdded] = useState<CatalogFont[]>([]);
  const [recentUpdated, setRecentUpdated] = useState<CatalogFont[]>([]);
  const [updatesLoaded, setUpdatesLoaded] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // Modals, Drawer & Toasts
  const [inspectedFont, setInspectedFont] = useState<InspectedFont | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalReason, setAuthModalReason] = useState<string | undefined>(undefined);
  const [collectionModalOpen, setCollectionModalOpen] = useState(false);
  const [editingCollection, setEditingCollection] = useState<FontCollection | null>(null);
  const [customFontModalOpen, setCustomFontModalOpen] = useState(false);
  const [savingFamily, setSavingFamily] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: 'default' | 'error' } | null>(null);

  const toastTimer = useRef<number | null>(null);
  const initialBrowseSkipped = useRef(false);

  const showToast = useCallback((message: string, tone: 'default' | 'error' = 'default') => {
    setToast({ message, tone });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3600);
  }, []);

  const requireAuth = useCallback((reason: string) => {
    setAuthModalReason(reason);
    setAuthModalOpen(true);
  }, []);

  // Debounce catalog search input
  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQuery(searchQuery.trim()), 260);
    return () => window.clearTimeout(t);
  }, [searchQuery]);

  // Load user's Supabase vault data
  const loadVaultData = useCallback(
    async (userId: string) => {
      setVaultLoading(true);
      try {
        const [fontsRes, colsRes, linksRes, logsRes] = await Promise.all([
          supabase
            .from('saved_fonts')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false }),
          supabase
            .from('collections')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false }),
          supabase.from('collection_fonts').select('*').eq('user_id', userId),
          supabase
            .from('font_sync_logs')
            .select('*')
            .eq('user_id', userId)
            .order('synced_at', { ascending: false })
            .limit(12),
        ]);

        if (fontsRes.error) throw fontsRes.error;
        if (colsRes.error) throw colsRes.error;
        if (linksRes.error) throw linksRes.error;
        if (logsRes.error) throw logsRes.error;

        setSavedFonts((fontsRes.data ?? []) as SavedFont[]);
        setCollections((colsRes.data ?? []) as FontCollection[]);
        setCollectionLinks((linksRes.data ?? []) as CollectionFontLink[]);
        setSyncLogs((logsRes.data ?? []) as FontSyncLog[]);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Erro ao carregar seu acervo.';
        showToast(msg, 'error');
      } finally {
        setVaultLoading(false);
      }
    },
    [supabase, showToast]
  );

  // Track Supabase Auth session
  useEffect(() => {
    let mounted = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!mounted) return;
      setUser(data.user ?? null);
      setAuthReady(true);
      if (data.user) {
        void loadVaultData(data.user.id);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void loadVaultData(nextUser.id);
      } else {
        setSavedFonts([]);
        setCollections([]);
        setCollectionLinks([]);
        setSyncLogs([]);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [supabase, loadVaultData]);

  // Fetch filtered catalog from /api/catalog
  const fetchCatalog = useCallback(
    async (page: number, append = false, forceRefresh = false) => {
      setCatalogLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: '24',
          sort: sortBy,
        });
        if (debouncedQuery) params.set('q', debouncedQuery);
        if (categoryFilter !== 'Todas') params.set('category', categoryFilter);
        if (variableOnly) params.set('variable', '1');
        if (forceRefresh) params.set('refresh', '1');

        const res = await fetch(`/api/catalog?${params.toString()}`);
        if (!res.ok) throw new Error('Falha ao consultar o catálogo de fontes.');
        const data = (await res.json()) as CatalogResponse;

        setCatalogItems((prev) => (append ? [...prev, ...data.items] : data.items));
        setCatalogTotal(data.totalFiltered);
        setCatalogHasMore(data.hasMore);
        setCatalogStats(data.stats);
        setCatalogPage(page);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erro ao carregar catálogo.', 'error');
      } finally {
        setCatalogLoading(false);
      }
    },
    [debouncedQuery, categoryFilter, variableOnly, sortBy, showToast]
  );

  useEffect(() => {
    if (!initialBrowseSkipped.current) {
      initialBrowseSkipped.current = true;
      return;
    }
    void fetchCatalog(1, false, false);
  }, [debouncedQuery, categoryFilter, variableOnly, sortBy, fetchCatalog]);

  // Fetch Updates Radar data
  const fetchUpdatesRadar = useCallback(
    async (forceRefresh = false) => {
      try {
        const res = await fetch(`/api/catalog?mode=updates${forceRefresh ? '&refresh=1' : ''}`);
        if (!res.ok) throw new Error('Falha ao carregar novidades do catálogo.');
        const data = (await res.json()) as CatalogUpdatesResponse;
        setRecentAdded(data.recentAdded);
        setRecentUpdated(data.recentUpdated);
        setCatalogStats(data.stats);
        setUpdatesLoaded(true);
        return data;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erro ao buscar novidades.', 'error');
        return null;
      }
    },
    [showToast]
  );

  useEffect(() => {
    if (activeTab === 'updates' && !updatesLoaded) {
      void fetchUpdatesRadar(false);
    }
  }, [activeTab, updatesLoaded, fetchUpdatesRadar]);

  // Derived lookup maps
  const savedByFamily = useMemo(() => {
    const map = new Map<string, SavedFont>();
    for (const f of savedFonts) map.set(f.family.toLowerCase(), f);
    return map;
  }, [savedFonts]);

  const collectionsById = useMemo(() => {
    const map = new Map<number, FontCollection>();
    for (const c of collections) map.set(c.id, c);
    return map;
  }, [collections]);

  const collectionsBySavedId = useMemo(() => {
    const map = new Map<number, FontCollection[]>();
    for (const link of collectionLinks) {
      const col = collectionsById.get(link.collection_id);
      if (!col) continue;
      const list = map.get(link.saved_font_id) ?? [];
      list.push(col);
      map.set(link.saved_font_id, list);
    }
    return map;
  }, [collectionLinks, collectionsById]);

  const outdatedCount = useMemo(
    () => savedFonts.filter((f) => f.has_update).length,
    [savedFonts]
  );

  // Filtered Vault items
  const filteredVaultFonts = useMemo(() => {
    const q = vaultSearch.trim().toLowerCase();
    const allowedByCol =
      vaultCollectionFilter !== 'all'
        ? new Set(
            collectionLinks
              .filter((l) => l.collection_id === Number(vaultCollectionFilter))
              .map((l) => l.saved_font_id)
          )
        : null;

    return savedFonts.filter((font) => {
      if (vaultFavoritesOnly && !font.is_favorite) return false;
      if (vaultCategory !== 'Todas' && font.category !== vaultCategory) return false;
      if (allowedByCol && !allowedByCol.has(font.id)) return false;
      if (q) {
        const hit =
          font.family.toLowerCase().includes(q) ||
          font.notes.toLowerCase().includes(q) ||
          font.tags.some((t) => t.toLowerCase().includes(q)) ||
          font.designers.some((d) => d.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });
  }, [savedFonts, vaultSearch, vaultCategory, vaultFavoritesOnly, vaultCollectionFilter, collectionLinks]);

  // Save or remove a catalog font in Supabase
  const handleSaveCatalogFont = async (font: CatalogFont) => {
    if (!user) {
      requireAuth(`Entre ou crie sua conta gratuita para guardar "${font.family}" no seu acervo.`);
      return;
    }

    const existing = savedByFamily.get(font.family.toLowerCase());
    setSavingFamily(font.family);
    try {
      if (existing) {
        const { error } = await supabase
          .from('saved_fonts')
          .delete()
          .eq('id', existing.id)
          .eq('user_id', user.id);
        if (error) throw error;
        setSavedFonts((prev) => prev.filter((f) => f.id !== existing.id));
        setCollectionLinks((prev) => prev.filter((l) => l.saved_font_id !== existing.id));
        showToast(`"${font.family}" removida do acervo.`);
      } else {
        const payload = {
          user_id: user.id,
          ...catalogToSavedPayload(font),
        };
        const { data, error } = await supabase
          .from('saved_fonts')
          .insert(payload)
          .select('*')
          .single();
        if (error) throw error;
        setSavedFonts((prev) => [data as SavedFont, ...prev]);
        showToast(`"${font.family}" guardada no seu acervo!`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao salvar fonte.', 'error');
    } finally {
      setSavingFamily(null);
    }
  };

  // Remove a saved font directly
  const handleRemoveSavedFont = async (saved: SavedFont) => {
    if (!user) return;
    setSavingFamily(saved.family);
    try {
      const { error } = await supabase
        .from('saved_fonts')
        .delete()
        .eq('id', saved.id)
        .eq('user_id', user.id);
      if (error) throw error;
      setSavedFonts((prev) => prev.filter((f) => f.id !== saved.id));
      setCollectionLinks((prev) => prev.filter((l) => l.saved_font_id !== saved.id));
      showToast(`"${saved.family}" removida do acervo.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao remover fonte.', 'error');
    } finally {
      setSavingFamily(null);
    }
  };

  // Add custom third-party font
  const handleAddCustomFont = async (payload: {
    family: string;
    category: string;
    designers: string[];
    weights: string[];
    stylesheet_url: string;
    foundry_url: string;
    license: string;
    notes: string;
    tags: string[];
  }) => {
    if (!user) {
      requireAuth('Entre na sua conta para cadastrar fontes personalizadas.');
      return;
    }
    try {
      const { data, error } = await supabase
        .from('saved_fonts')
        .insert({
          user_id: user.id,
          source: 'custom',
          is_variable: false,
          axes: [],
          subsets: ['latin'],
          ...payload,
        })
        .select('*')
        .single();
      if (error) throw error;
      setSavedFonts((prev) => [data as SavedFont, ...prev]);
      showToast(`Fonte personalizada "${payload.family}" adicionada ao acervo!`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Não foi possível cadastrar esta fonte.',
        'error'
      );
      throw err;
    }
  };

  // Update notes, tags, or favorite on saved font
  const handleUpdateSavedFont = async (
    savedId: number,
    patch: Partial<Pick<SavedFont, 'notes' | 'tags' | 'is_favorite'>>
  ) => {
    if (!user) return;
    try {
      const { data, error } = await supabase
        .from('saved_fonts')
        .update(patch)
        .eq('id', savedId)
        .eq('user_id', user.id)
        .select('*')
        .single();
      if (error) throw error;
      setSavedFonts((prev) => prev.map((f) => (f.id === savedId ? (data as SavedFont) : f)));
      if (patch.notes !== undefined) showToast('Anotações salvas.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao atualizar fonte.', 'error');
    }
  };

  // Collections CRUD
  const handleSaveCollection = async (payload: {
    name: string;
    description: string;
    color: string;
    project_type: string;
  }) => {
    if (!user) {
      requireAuth('Entre na sua conta para criar coleções.');
      return;
    }
    try {
      if (editingCollection) {
        const { data, error } = await supabase
          .from('collections')
          .update(payload)
          .eq('id', editingCollection.id)
          .eq('user_id', user.id)
          .select('*')
          .single();
        if (error) throw error;
        setCollections((prev) =>
          prev.map((c) => (c.id === editingCollection.id ? (data as FontCollection) : c))
        );
        showToast(`Coleção "${payload.name}" atualizada.`);
      } else {
        const { data, error } = await supabase
          .from('collections')
          .insert({ user_id: user.id, ...payload })
          .select('*')
          .single();
        if (error) throw error;
        setCollections((prev) => [data as FontCollection, ...prev]);
        showToast(`Coleção "${payload.name}" criada!`);
      }
      setEditingCollection(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao salvar coleção.', 'error');
      throw err;
    }
  };

  const handleDeleteCollection = async (collection: FontCollection) => {
    if (!user) return;
    const confirmed = window.confirm(
      `Excluir a coleção "${collection.name}"? As fontes continuam guardadas no seu acervo.`
    );
    if (!confirmed) return;

    try {
      const { error } = await supabase
        .from('collections')
        .delete()
        .eq('id', collection.id)
        .eq('user_id', user.id);
      if (error) throw error;
      setCollections((prev) => prev.filter((c) => c.id !== collection.id));
      setCollectionLinks((prev) => prev.filter((l) => l.collection_id !== collection.id));
      showToast(`Coleção "${collection.name}" excluída.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao excluir coleção.', 'error');
    }
  };

  // Collection <-> Font membership
  const handleToggleCollectionMembership = async (
    collectionId: number,
    savedFontId: number,
    roleHint = 'Geral'
  ) => {
    if (!user) return;
    const existing = collectionLinks.find(
      (l) => l.collection_id === collectionId && l.saved_font_id === savedFontId
    );
    try {
      if (existing) {
        const { error } = await supabase
          .from('collection_fonts')
          .delete()
          .eq('id', existing.id)
          .eq('user_id', user.id);
        if (error) throw error;
        setCollectionLinks((prev) => prev.filter((l) => l.id !== existing.id));
      } else {
        const { data, error } = await supabase
          .from('collection_fonts')
          .insert({
            user_id: user.id,
            collection_id: collectionId,
            saved_font_id: savedFontId,
            role_hint: roleHint,
          })
          .select('*')
          .single();
        if (error) throw error;
        setCollectionLinks((prev) => [...prev, data as CollectionFontLink]);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao atualizar coleção.', 'error');
    }
  };

  const handleUpdateCollectionRole = async (linkId: number, roleHint: string) => {
    if (!user) return;
    try {
      const { data, error } = await supabase
        .from('collection_fonts')
        .update({ role_hint: roleHint })
        .eq('id', linkId)
        .eq('user_id', user.id)
        .select('*')
        .single();
      if (error) throw error;
      setCollectionLinks((prev) =>
        prev.map((l) => (l.id === linkId ? (data as CollectionFontLink) : l))
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao atualizar papel.', 'error');
    }
  };

  // Full Live Sync: refreshes Google Fonts catalog, checks saved fonts for newer modified dates, and logs sync in Supabase
  const handleSyncCatalogAndVault = async () => {
    setSyncing(true);
    try {
      const updatesData = await fetchUpdatesRadar(true);
      if (!updatesData) return;

      if (!user) {
        showToast(
          `Catálogo atualizado: ${updatesData.stats.totalFamilies.toLocaleString('pt-BR')} famílias sincronizadas.`
        );
        return;
      }

      const googleSaved = savedFonts.filter((f) => f.source === 'google');
      let updatedInVault = 0;

      if (googleSaved.length > 0) {
        const familiesParam = googleSaved.map((f) => f.family).join('|');
        const batchRes = await fetch(
          `/api/catalog?refresh=0&families=${encodeURIComponent(familiesParam)}`
        );
        if (batchRes.ok) {
          const batchData = (await batchRes.json()) as { items: CatalogFont[] };
          const liveByName = new Map(
            batchData.items.map((item) => [item.family.toLowerCase(), item])
          );

          const nextSaved = [...savedFonts];
          for (let i = 0; i < nextSaved.length; i += 1) {
            const saved = nextSaved[i];
            if (saved.source !== 'google') continue;
            const live = liveByName.get(saved.family.toLowerCase());
            if (!live) continue;

            const hasNewer =
              Boolean(live.lastModified) &&
              Boolean(saved.saved_catalog_modified) &&
              live.lastModified > saved.saved_catalog_modified!;

            if (hasNewer || live.lastModified !== saved.latest_catalog_modified) {
              if (hasNewer) updatedInVault += 1;
              const { data } = await supabase
                .from('saved_fonts')
                .update({
                  latest_catalog_modified: live.lastModified,
                  has_update: hasNewer,
                })
                .eq('id', saved.id)
                .eq('user_id', user.id)
                .select('*')
                .single();
              if (data) {
                nextSaved[i] = data as SavedFont;
              }
            }
          }
          setSavedFonts(nextSaved);
        }
      }

      const prevTotal = syncLogs[0]?.total_catalog_fonts ?? updatesData.stats.totalFamilies;
      const newFound = Math.max(0, updatesData.stats.totalFamilies - prevTotal);

      const { data: newLog, error: logErr } = await supabase
        .from('font_sync_logs')
        .insert({
          user_id: user.id,
          total_catalog_fonts: updatesData.stats.totalFamilies,
          new_fonts_found: newFound,
          saved_fonts_updated: updatedInVault,
          newest_font_family: updatesData.stats.newestFamily || null,
          latest_catalog_date: updatesData.stats.latestModifiedDate || null,
        })
        .select('*')
        .single();

      if (!logErr && newLog) {
        setSyncLogs((prev) => [newLog as FontSyncLog, ...prev].slice(0, 12));
      }

      showToast(
        updatedInVault > 0
          ? `Sincronizado! ${updatedInVault} fonte(s) do seu acervo têm atualização disponível.`
          : `Catálogo atualizado (${updatesData.stats.totalFamilies.toLocaleString('pt-BR')} fontes). Seu acervo está em dia!`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro durante a sincronização.', 'error');
    } finally {
      setSyncing(false);
    }
  };

  // Apply live catalog update to a saved font
  const handleApplyUpdateToSavedFont = async (savedFont: SavedFont) => {
    if (!user) return;
    try {
      const res = await fetch(
        `/api/catalog?families=${encodeURIComponent(savedFont.family)}`
      );
      if (!res.ok) throw new Error('Falha ao obter metadados mais recentes.');
      const data = (await res.json()) as { items: CatalogFont[] };
      const live = data.items.find(
        (f) => f.family.toLowerCase() === savedFont.family.toLowerCase()
      );
      if (!live) throw new Error('Fonte não encontrada no catálogo atual.');

      const { data: updated, error } = await supabase
        .from('saved_fonts')
        .update({
          weights: live.weights,
          subsets: live.subsets,
          is_variable: live.isVariable,
          axes: live.axes,
          designers: live.designers,
          stylesheet_url: buildGoogleFontsCssUrl(live.family, live.weights),
          saved_catalog_modified: live.lastModified,
          latest_catalog_modified: live.lastModified,
          has_update: false,
        })
        .eq('id', savedFont.id)
        .eq('user_id', user.id)
        .select('*')
        .single();

      if (error) throw error;
      setSavedFonts((prev) =>
        prev.map((f) => (f.id === savedFont.id ? (updated as SavedFont) : f))
      );
      showToast(`"${savedFont.family}" atualizada para a versão mais recente!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao atualizar fonte.', 'error');
    }
  };

  const handleApplyAllUpdates = async () => {
    const targets = savedFonts.filter((f) => f.has_update);
    for (const target of targets) {
      await handleApplyUpdateToSavedFont(target);
    }
  };

  // Export entire vault backup JSON
  const handleExportVaultJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'Guarda-Fontes',
      collections,
      savedFonts,
      collectionLinks,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `guarda-fontes-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON exportado!');
  };

  const openInspectorFromCatalog = (font: CatalogFont) => {
    setInspectedFont({
      family: font.family,
      source: 'google',
      category: font.category,
      designers: font.designers,
      weights: font.weights,
      subsets: font.subsets,
      isVariable: font.isVariable,
      axes: font.axes,
      stylesheetUrl: buildGoogleFontsCssUrl(font.family, font.weights),
      foundryUrl: `https://fonts.google.com/specimen/${encodeURIComponent(font.family).replace(/%20/g, '+')}`,
      license: 'OFL / Open Source',
      dateAdded: font.dateAdded || null,
      lastModified: font.lastModified || null,
    });
  };

  const openInspectorFromSaved = (saved: SavedFont) => {
    setInspectedFont({
      family: saved.family,
      source: saved.source,
      category: saved.category,
      designers: saved.designers,
      weights: saved.weights,
      subsets: saved.subsets,
      isVariable: saved.is_variable,
      axes: saved.axes ?? [],
      stylesheetUrl: saved.stylesheet_url,
      foundryUrl: saved.foundry_url,
      license: saved.license,
      dateAdded: saved.catalog_date_added,
      lastModified: saved.latest_catalog_modified ?? saved.saved_catalog_modified,
    });
  };

  const inspectedSavedRecord = inspectedFont
    ? savedByFamily.get(inspectedFont.family.toLowerCase()) ?? null
    : null;

  const handleInspectorSaveToggle = async () => {
    if (!inspectedFont) return;
    if (inspectedSavedRecord) {
      await handleRemoveSavedFont(inspectedSavedRecord);
      return;
    }
    const fromCatalog =
      catalogItems.find((f) => f.family === inspectedFont.family) ??
      recentAdded.find((f) => f.family === inspectedFont.family) ??
      recentUpdated.find((f) => f.family === inspectedFont.family);

    if (fromCatalog) {
      await handleSaveCatalogFont(fromCatalog);
    } else if (user) {
      await handleAddCustomFont({
        family: inspectedFont.family,
        category: inspectedFont.category,
        designers: inspectedFont.designers,
        weights: inspectedFont.weights,
        stylesheet_url: inspectedFont.stylesheetUrl,
        foundry_url: inspectedFont.foundryUrl,
        license: inspectedFont.license,
        notes: '',
        tags: [],
      });
    } else {
      requireAuth(`Entre ou crie sua conta para guardar "${inspectedFont.family}".`);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    showToast('Você saiu da sua conta.');
  };

  return (
    <div className="gf-shell">
      {/* Top Navigation */}
      <header className="gf-header">
        <div className="gf-header-inner">
          <div className="gf-brand">
            <div className="gf-brand-mark" aria-hidden="true">
              Aa
            </div>
            <div className="gf-brand-text">
              <span className="gf-brand-title">Guarda-Fontes</span>
              <span className="gf-brand-sub">Repositório & Coleções Tipográficas</span>
            </div>
          </div>

          <nav className="gf-nav" aria-label="Navegação principal">
            <button
              type="button"
              className="gf-nav-btn"
              data-active={activeTab === 'catalog'}
              onClick={() => setActiveTab('catalog')}
            >
              <Compass size={15} />
              Explorar
              <span className="gf-nav-count">
                {catalogStats.totalFamilies.toLocaleString('pt-BR')}
              </span>
            </button>

            <button
              type="button"
              className="gf-nav-btn"
              data-active={activeTab === 'vault'}
              onClick={() => setActiveTab('vault')}
            >
              <Bookmark size={15} />
              Meu Acervo
              <span className="gf-nav-count">{savedFonts.length}</span>
            </button>

            <button
              type="button"
              className="gf-nav-btn"
              data-active={activeTab === 'collections'}
              onClick={() => setActiveTab('collections')}
            >
              <FolderKanban size={15} />
              Coleções
              <span className="gf-nav-count">{collections.length}</span>
            </button>

            <button
              type="button"
              className="gf-nav-btn"
              data-active={activeTab === 'updates'}
              onClick={() => setActiveTab('updates')}
            >
              <Sparkles size={15} />
              Atualizações
              {outdatedCount > 0 && <span className="gf-nav-dot" title="Atualizações no acervo" />}
            </button>
          </nav>

          <div className="gf-header-actions">
            <button
              type="button"
              className="gf-icon-btn"
              onClick={() => setDarkPreview((v) => !v)}
              title={darkPreview ? 'Espécimes em fundo claro' : 'Espécimes em fundo escuro'}
              aria-label="Alternar fundo dos espécimes"
            >
              {darkPreview ? <Sun size={15} /> : <Moon size={15} />}
            </button>

            {authReady && user ? (
              <>
                <div className="gf-user-pill" title={user.email ?? 'Conta conectada'}>
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 999,
                      background: 'var(--success)',
                    }}
                  />
                  <span
                    style={{
                      maxWidth: 150,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {user.email}
                  </span>
                </div>
                <button
                  type="button"
                  className="gf-icon-btn"
                  onClick={handleSignOut}
                  title="Sair"
                  aria-label="Sair da conta"
                >
                  <LogOut size={15} />
                </button>
              </>
            ) : (
              <button
                type="button"
                className="gf-btn gf-btn-primary"
                onClick={() => {
                  setAuthModalReason(undefined);
                  setAuthModalOpen(true);
                }}
              >
                <LogIn size={14} />
                Entrar / Criar conta
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="gf-main">
        {/* Editorial Header */}
        <section className="gf-hero">
          <div>
            <p className="gf-hero-eyebrow">
              {activeTab === 'catalog'
                ? 'Catálogo sincronizado em tempo real'
                : activeTab === 'vault'
                  ? 'Sua biblioteca pessoal na nuvem'
                  : activeTab === 'collections'
                    ? 'Kits tipográficos por projeto'
                    : 'Radar de novidades & versões'}
            </p>
            <h1 className="gf-hero-title">
              {activeTab === 'catalog'
                ? 'Explore, teste e guarde fontes para futuros projetos.'
                : activeTab === 'vault'
                  ? 'Meu acervo de tipografia.'
                  : activeTab === 'collections'
                    ? 'Coleções & combinações tipográficas.'
                    : 'Sempre em dia com novas fontes e atualizações.'}
            </h1>
            <p className="gf-hero-desc">
              {activeTab === 'catalog'
                ? 'Experimente frases em português, ajuste peso e tamanho em tempo real, salve suas favoritas em coleções e copie o código pronto para CSS, HTML, Next.js ou Tailwind.'
                : activeTab === 'vault'
                  ? 'Todas as fontes que você selecionou do catálogo e suas fundições personalizadas reunidas com notas, tags e exportação rápida.'
                  : activeTab === 'collections'
                    ? 'Organize famílias por projeto, defina papéis de título e corpo, teste a hierarquia ao vivo e baixe o kit CSS completo.'
                    : 'Acompanhe lançamentos recentes do catálogo e receba alertas quando uma fonte guardada receber novos pesos ou eixos variáveis.'}
            </p>
          </div>

          <div className="gf-hero-stats">
            <div className="gf-stat-box">
              <div className="gf-stat-label">Catálogo vivo</div>
              <div className="gf-stat-value">
                {catalogStats.totalFamilies.toLocaleString('pt-BR')}
              </div>
              <div className="gf-stat-meta">
                Última atualiz. {formatDatePtBr(catalogStats.latestModifiedDate)}
              </div>
            </div>
            <div className="gf-stat-box">
              <div className="gf-stat-label">Guardadas</div>
              <div className="gf-stat-value">{savedFonts.length}</div>
              <div className="gf-stat-meta">
                {collections.length} {collections.length === 1 ? 'coleção' : 'coleções'}
              </div>
            </div>
          </div>
        </section>

        {/* Global Live Specimen Controls (visible on Catalog, Vault, Updates) */}
        {activeTab !== 'collections' && (
          <section className="gf-toolbar" aria-label="Controles de prévia e filtros">
            <div className="gf-toolbar-row">
              <div className="gf-input-wrap" style={{ flex: 2 }}>
                <input
                  aria-label="Texto de prévia dos espécimes"
                  className="gf-input"
                  placeholder="Digite qualquer frase para testar em todas as fontes..."
                  value={previewText}
                  onChange={(e) => setPreviewText(e.target.value)}
                />
              </div>

              <select
                aria-label="Frases prontas de teste"
                className="gf-select"
                value={SAMPLE_SENTENCES.includes(previewText) ? previewText : ''}
                onChange={(e) => {
                  if (e.target.value) setPreviewText(e.target.value);
                }}
              >
                <option value="">Frases de teste...</option>
                {SAMPLE_SENTENCES.map((sentence, idx) => (
                  <option key={sentence} value={sentence}>
                    Exemplo {idx + 1}: {sentence.slice(0, 32)}...
                  </option>
                ))}
              </select>

              <div className="gf-range-group">
                <span>{previewSize}px</span>
                <input
                  aria-label="Tamanho da fonte na prévia"
                  type="range"
                  className="gf-range"
                  min={20}
                  max={72}
                  value={previewSize}
                  onChange={(e) => setPreviewSize(Number(e.target.value))}
                />
              </div>

              <select
                aria-label="Peso da fonte na prévia"
                className="gf-select"
                value={previewWeight}
                onChange={(e) => setPreviewWeight(e.target.value)}
              >
                <option value="300">Peso 300 (Leve)</option>
                <option value="400">Peso 400 (Regular)</option>
                <option value="500">Peso 500 (Médio)</option>
                <option value="600">Peso 600 (Semibold)</option>
                <option value="700">Peso 700 (Negrito)</option>
              </select>
            </div>

            {activeTab === 'catalog' && (
              <div className="gf-toolbar-row" style={{ justifyContent: 'space-between' }}>
                <div className="gf-input-wrap" style={{ maxWidth: 340 }}>
                  <Search size={15} className="gf-input-icon" />
                  <input
                    aria-label="Buscar fonte por nome ou designer"
                    className="gf-input gf-input-with-icon"
                    placeholder="Buscar família ou designer..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>

                <div className="gf-chip-row">
                  {CATEGORY_OPTIONS.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className="gf-chip"
                      data-active={categoryFilter === cat ? 'true' : 'false'}
                      onClick={() => setCategoryFilter(cat)}
                    >
                      {cat === 'Todas' ? 'Todas' : getCategoryLabel(cat)}
                    </button>
                  ))}

                  <button
                    type="button"
                    className="gf-chip"
                    data-active={variableOnly ? 'true' : 'false'}
                    onClick={() => setVariableOnly((v) => !v)}
                  >
                    Variáveis
                  </button>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <select
                    aria-label="Ordenar catálogo"
                    className="gf-select"
                    value={sortBy}
                    onChange={(e) =>
                      setSortBy(
                        e.target.value as 'popular' | 'trending' | 'newest' | 'updated' | 'alpha'
                      )
                    }
                  >
                    <option value="popular">Mais populares</option>
                    <option value="trending">Em alta</option>
                    <option value="newest">Mais novas</option>
                    <option value="updated">Atualizadas recentemente</option>
                    <option value="alpha">Ordem alfabética (A–Z)</option>
                  </select>

                  <button
                    type="button"
                    className="gf-btn"
                    onClick={handleSyncCatalogAndVault}
                    disabled={syncing}
                    title="Sincronizar catálogo ao vivo"
                  >
                    <RefreshCw size={14} className={syncing ? 'gf-spin' : undefined} />
                    Atualizar
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'vault' && (
              <div className="gf-toolbar-row" style={{ justifyContent: 'space-between' }}>
                <div className="gf-input-wrap" style={{ maxWidth: 320 }}>
                  <Search size={15} className="gf-input-icon" />
                  <input
                    aria-label="Filtrar meu acervo"
                    className="gf-input gf-input-with-icon"
                    placeholder="Buscar por nome, tag ou nota..."
                    value={vaultSearch}
                    onChange={(e) => setVaultSearch(e.target.value)}
                  />
                </div>

                <div className="gf-chip-row">
                  {CATEGORY_OPTIONS.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className="gf-chip"
                      data-active={vaultCategory === cat ? 'true' : 'false'}
                      onClick={() => setVaultCategory(cat)}
                    >
                      {cat === 'Todas' ? 'Todas' : getCategoryLabel(cat)}
                    </button>
                  ))}

                  <button
                    type="button"
                    className="gf-chip"
                    data-active={vaultFavoritesOnly ? 'true' : 'false'}
                    onClick={() => setVaultFavoritesOnly((v) => !v)}
                  >
                    <Star size={12} fill={vaultFavoritesOnly ? 'currentColor' : 'none'} />
                    Favoritas
                  </button>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <select
                    aria-label="Filtrar por coleção"
                    className="gf-select"
                    value={vaultCollectionFilter}
                    onChange={(e) => setVaultCollectionFilter(e.target.value)}
                  >
                    <option value="all">Todas as coleções</option>
                    {collections.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    className="gf-btn gf-btn-primary"
                    onClick={() => {
                      if (!user) {
                        requireAuth('Entre na sua conta para cadastrar fontes personalizadas.');
                        return;
                      }
                      setCustomFontModalOpen(true);
                    }}
                  >
                    <Plus size={14} />
                    Fonte customizada
                  </button>

                  {savedFonts.length > 0 && (
                    <button type="button" className="gf-btn" onClick={handleExportVaultJson}>
                      <Download size={14} />
                      Backup JSON
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>
        )}

        {/* TAB 1: LIVE CATALOG */}
        {activeTab === 'catalog' && (
          <section>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 14,
                fontSize: 13,
                color: 'var(--ink-secondary)',
              }}
            >
              <span>
                Exibindo <strong>{catalogItems.length}</strong> de{' '}
                <strong>{catalogTotal.toLocaleString('pt-BR')}</strong> famílias
              </span>
              {catalogLoading && <span>Atualizando lista...</span>}
            </div>

            {catalogItems.length === 0 ? (
              <div className="gf-empty">
                <p style={{ margin: 0, color: 'var(--ink-secondary)' }}>
                  Nenhuma fonte encontrada para os filtros atuais.
                </p>
                <button
                  type="button"
                  className="gf-btn"
                  onClick={() => {
                    setSearchQuery('');
                    setCategoryFilter('Todas');
                    setVariableOnly(false);
                  }}
                >
                  Limpar filtros
                </button>
              </div>
            ) : (
              <>
                <div className="gf-grid">
                  {catalogItems.map((font) => {
                    const saved = savedByFamily.get(font.family.toLowerCase());
                    return (
                      <SpecimenCard
                        key={font.family}
                        font={{
                          family: font.family,
                          source: 'google',
                          category: font.category,
                          designers: font.designers,
                          weights: font.weights,
                          isVariable: font.isVariable,
                          lastModified: font.lastModified,
                          dateAdded: font.dateAdded,
                          savedId: saved?.id,
                          isFavorite: saved?.is_favorite,
                          hasUpdate: saved?.has_update,
                          notes: saved?.notes,
                          tags: saved?.tags,
                        }}
                        previewText={previewText}
                        previewSize={previewSize}
                        previewWeight={previewWeight}
                        darkPreview={darkPreview}
                        isSaved={Boolean(saved)}
                        saving={savingFamily === font.family}
                        collectionsForFont={saved ? collectionsBySavedId.get(saved.id) ?? [] : []}
                        onSaveToggle={() => handleSaveCatalogFont(font)}
                        onInspect={() => openInspectorFromCatalog(font)}
                        onFavoriteToggle={
                          saved
                            ? () =>
                                handleUpdateSavedFont(saved.id, {
                                  is_favorite: !saved.is_favorite,
                                })
                            : undefined
                        }
                        onApplyUpdate={
                          saved?.has_update ? () => handleApplyUpdateToSavedFont(saved) : undefined
                        }
                      />
                    );
                  })}
                </div>

                {catalogHasMore && (
                  <div style={{ display: 'flex', justifyContent: 'center', marginTop: 28 }}>
                    <button
                      type="button"
                      className="gf-btn gf-btn-primary"
                      style={{ height: 42, padding: '0 24px' }}
                      disabled={catalogLoading}
                      onClick={() => fetchCatalog(catalogPage + 1, true, false)}
                    >
                      {catalogLoading ? 'Carregando...' : 'Carregar mais fontes'}
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {/* TAB 2: PERSONAL VAULT */}
        {activeTab === 'vault' && (
          <section>
            {!user ? (
              <div className="gf-empty">
                <Bookmark size={36} color="var(--accent)" />
                <h2 className="gf-section-title">Seu acervo pessoal sincronizado</h2>
                <p style={{ maxWidth: 460, margin: 0, color: 'var(--ink-secondary)', fontSize: 14.5 }}>
                  Entre ou crie sua conta para guardar fontes do catálogo, registrar fundições
                  externas, salvar anotações e acessar tudo de qualquer dispositivo.
                </p>
                <button
                  type="button"
                  className="gf-btn gf-btn-primary"
                  onClick={() =>
                    requireAuth('Entre na sua conta para acessar e salvar fontes no seu acervo.')
                  }
                >
                  Entrar ou criar conta
                </button>
              </div>
            ) : vaultLoading ? (
              <div className="gf-empty">
                <p style={{ margin: 0, color: 'var(--ink-secondary)' }}>Carregando seu acervo...</p>
              </div>
            ) : filteredVaultFonts.length === 0 ? (
              <div className="gf-empty">
                <Bookmark size={34} color="var(--ink-muted)" />
                <h2 className="gf-section-title">
                  {savedFonts.length === 0
                    ? 'Seu acervo ainda está vazio'
                    : 'Nenhuma fonte corresponde ao filtro'}
                </h2>
                <p style={{ maxWidth: 440, margin: 0, color: 'var(--ink-secondary)', fontSize: 14 }}>
                  {savedFonts.length === 0
                    ? 'Explore o catálogo ao vivo para guardar suas tipografias favoritas ou cadastre uma fonte personalizada.'
                    : 'Tente limpar a busca ou trocar a coleção selecionada.'}
                </p>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    type="button"
                    className="gf-btn gf-btn-primary"
                    onClick={() => setActiveTab('catalog')}
                  >
                    Explorar catálogo
                  </button>
                  <button
                    type="button"
                    className="gf-btn"
                    onClick={() => setCustomFontModalOpen(true)}
                  >
                    <Plus size={14} />
                    Cadastrar fonte customizada
                  </button>
                </div>
              </div>
            ) : (
              <div className="gf-grid">
                {filteredVaultFonts.map((saved) => (
                  <SpecimenCard
                    key={saved.id}
                    font={{
                      family: saved.family,
                      source: saved.source,
                      category: saved.category,
                      designers: saved.designers,
                      weights: saved.weights,
                      isVariable: saved.is_variable,
                      stylesheetUrl: saved.stylesheet_url,
                      lastModified: saved.latest_catalog_modified ?? saved.saved_catalog_modified,
                      dateAdded: saved.catalog_date_added,
                      savedId: saved.id,
                      isFavorite: saved.is_favorite,
                      hasUpdate: saved.has_update,
                      notes: saved.notes,
                      tags: saved.tags,
                    }}
                    previewText={previewText}
                    previewSize={previewSize}
                    previewWeight={previewWeight}
                    darkPreview={darkPreview}
                    isSaved
                    saving={savingFamily === saved.family}
                    collectionsForFont={collectionsBySavedId.get(saved.id) ?? []}
                    onSaveToggle={() => handleRemoveSavedFont(saved)}
                    onInspect={() => openInspectorFromSaved(saved)}
                    onFavoriteToggle={() =>
                      handleUpdateSavedFont(saved.id, { is_favorite: !saved.is_favorite })
                    }
                    onApplyUpdate={
                      saved.has_update ? () => handleApplyUpdateToSavedFont(saved) : undefined
                    }
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: COLLECTIONS & PAIRING */}
        {activeTab === 'collections' && (
          <CollectionsView
            isAuthenticated={Boolean(user)}
            collections={collections}
            savedFonts={savedFonts}
            collectionLinks={collectionLinks}
            onRequireAuth={requireAuth}
            onCreateCollection={() => {
              setEditingCollection(null);
              setCollectionModalOpen(true);
            }}
            onEditCollection={(col) => {
              setEditingCollection(col);
              setCollectionModalOpen(true);
            }}
            onDeleteCollection={handleDeleteCollection}
            onRemoveFontFromCollection={(colId, fontId) =>
              handleToggleCollectionMembership(colId, fontId)
            }
            onAddFontToCollection={(colId, fontId, role) =>
              handleToggleCollectionMembership(colId, fontId, role)
            }
            onUpdateLinkRole={handleUpdateCollectionRole}
            onInspectSavedFont={openInspectorFromSaved}
          />
        )}

        {/* TAB 4: LIVE UPDATES RADAR */}
        {activeTab === 'updates' && (
          <UpdatesView
            stats={catalogStats}
            recentAdded={recentAdded}
            recentUpdated={recentUpdated}
            savedFonts={savedFonts}
            savedByFamily={savedByFamily}
            collectionsBySavedId={collectionsBySavedId}
            syncLogs={syncLogs}
            syncing={syncing}
            previewText={previewText}
            previewSize={previewSize}
            previewWeight={previewWeight}
            darkPreview={darkPreview}
            onSyncNow={handleSyncCatalogAndVault}
            onApplyUpdate={handleApplyUpdateToSavedFont}
            onApplyAllUpdates={handleApplyAllUpdates}
            onSaveCatalogFont={handleSaveCatalogFont}
            onInspectCatalogFont={openInspectorFromCatalog}
            onInspectSavedFont={openInspectorFromSaved}
          />
        )}
      </main>

      {/* Slide-Over Font Inspector Drawer */}
      <FontInspectorDrawer
        font={inspectedFont}
        savedRecord={inspectedSavedRecord}
        collections={collections}
        collectionLinks={collectionLinks}
        darkPreview={darkPreview}
        onClose={() => setInspectedFont(null)}
        onSaveToggle={handleInspectorSaveToggle}
        onUpdateSavedFont={handleUpdateSavedFont}
        onToggleCollectionMembership={handleToggleCollectionMembership}
        onUpdateCollectionRole={handleUpdateCollectionRole}
        onOpenNewCollection={() => {
          setEditingCollection(null);
          setCollectionModalOpen(true);
        }}
        onApplyUpdate={handleApplyUpdateToSavedFont}
      />

      {/* Modals */}
      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(msg) => showToast(msg)}
        reason={authModalReason}
      />

      <CollectionModal
        open={collectionModalOpen}
        editing={editingCollection}
        onClose={() => {
          setCollectionModalOpen(false);
          setEditingCollection(null);
        }}
        onSubmit={handleSaveCollection}
      />

      <CustomFontModal
        open={customFontModalOpen}
        onClose={() => setCustomFontModalOpen(false)}
        onSubmit={handleAddCustomFont}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="gf-toast" data-tone={toast.tone} role="status" aria-live="polite">
          {toast.message}
        </div>
      )}
    </div>
  );
}
