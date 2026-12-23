'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  Bookmark,
  Compass,
  Download,
  FolderKanban,
  Laptop,
  Lightbulb,
  LogIn,
  LogOut,
  Moon,
  Plus,
  Power,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Sun,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  buildFontshareCssUrl,
  buildFontsourceCssUrl,
  buildGoogleFontsCssUrl,
  catalogToSavedPayload,
  CATEGORY_OPTIONS,
  formatDatePtBr,
  getCategoryLabel,
  isBridgeOnline,
  SAMPLE_SENTENCES,
  SOURCE_FILTER_OPTIONS,
} from '@/lib/font-utils';
import type { NicheFontRecommendation, ProjectNicheBoard } from '@/lib/niches';
import type {
  ActiveTab,
  BridgeDevice,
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
import { DesignSyncModal } from './DesignSyncModal';
import { FontInspectorDrawer, type InspectedFont } from './FontInspectorDrawer';
import { NichesView } from './NichesView';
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
  const [bridgeDevices, setBridgeDevices] = useState<BridgeDevice[]>([]);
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
  const [catalogHasMore, setCatalogHasMore] = useState(
    initialCatalog.length < initialTotalFiltered
  );
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'google' | 'fontshare' | 'fontsource'>(
    'all'
  );
  const [categoryFilter, setCategoryFilter] = useState('Todas');
  const [variableOnly, setVariableOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'popular' | 'trending' | 'newest' | 'updated' | 'alpha'>(
    'popular'
  );

  // Vault Filters
  const [vaultSearch, setVaultSearch] = useState('');
  const [vaultCategory, setVaultCategory] = useState('Todas');
  const [vaultFavoritesOnly, setVaultFavoritesOnly] = useState(false);
  const [vaultActiveOnly, setVaultActiveOnly] = useState(false);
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
  const [designSyncModalOpen, setDesignSyncModalOpen] = useState(false);
  const [savingFamily, setSavingFamily] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: 'default' | 'error' } | null>(null);

  const toastTimer = useRef<number | null>(null);
  const initialBrowseSkipped = useRef(false);

  const showToast = useCallback((message: string, tone: 'default' | 'error' = 'default') => {
    setToast({ message, tone });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3800);
  }, []);

  const requireAuth = useCallback((reason: string) => {
    setAuthModalReason(reason);
    setAuthModalOpen(true);
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQuery(searchQuery.trim()), 260);
    return () => window.clearTimeout(t);
  }, [searchQuery]);

  const loadBridgeDevices = useCallback(
    async (userId: string) => {
      const { data, error } = await supabase
        .from('bridge_devices')
        .select('*')
        .eq('user_id', userId)
        .order('last_seen_at', { ascending: false })
        .limit(5);
      if (!error && data) {
        setBridgeDevices(data as BridgeDevice[]);
      }
    },
    [supabase]
  );

  // Load user's Supabase vault data
  const loadVaultData = useCallback(
    async (userId: string) => {
      setVaultLoading(true);
      try {
        const [fontsRes, colsRes, linksRes, logsRes, devicesRes] = await Promise.all([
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
          supabase
            .from('bridge_devices')
            .select('*')
            .eq('user_id', userId)
            .order('last_seen_at', { ascending: false })
            .limit(5),
        ]);

        if (fontsRes.error) throw fontsRes.error;
        if (colsRes.error) throw colsRes.error;
        if (linksRes.error) throw linksRes.error;
        if (logsRes.error) throw logsRes.error;

        setSavedFonts((fontsRes.data ?? []) as SavedFont[]);
        setCollections((colsRes.data ?? []) as FontCollection[]);
        setCollectionLinks((linksRes.data ?? []) as CollectionFontLink[]);
        setSyncLogs((logsRes.data ?? []) as FontSyncLog[]);
        setBridgeDevices((devicesRes.data ?? []) as BridgeDevice[]);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Erro ao carregar seu acervo.';
        showToast(msg, 'error');
      } finally {
        setVaultLoading(false);
      }
    },
    [supabase, showToast]
  );

  useEffect(() => {
    let mounted = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!mounted) return;
      setUser(data.user ?? null);
      setAuthReady(true);
      if (data.user) void loadVaultData(data.user.id);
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
        setBridgeDevices([]);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [supabase, loadVaultData]);

  // Refresh bridge heartbeat status while DesignSyncModal is open
  useEffect(() => {
    if (!user || !designSyncModalOpen) return;
    void loadBridgeDevices(user.id);
    const interval = window.setInterval(() => {
      void loadBridgeDevices(user.id);
    }, 6000);
    return () => window.clearInterval(interval);
  }, [user, designSyncModalOpen, loadBridgeDevices]);

  // Fetch filtered multi-foundry catalog
  const fetchCatalog = useCallback(
    async (page: number, append = false, forceRefresh = false) => {
      setCatalogLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: '24',
          sort: sortBy,
          source: sourceFilter,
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
    [debouncedQuery, sourceFilter, categoryFilter, variableOnly, sortBy, showToast]
  );

  useEffect(() => {
    if (!initialBrowseSkipped.current) {
      initialBrowseSkipped.current = true;
      return;
    }
    void fetchCatalog(1, false, false);
  }, [debouncedQuery, sourceFilter, categoryFilter, variableOnly, sortBy, fetchCatalog]);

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

  const activeFonts = useMemo(
    () => savedFonts.filter((f) => f.is_active),
    [savedFonts]
  );

  const bridgeOnline = isBridgeOnline(bridgeDevices[0]?.last_seen_at);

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
      if (vaultActiveOnly && !font.is_active) return false;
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
  }, [
    savedFonts,
    vaultSearch,
    vaultCategory,
    vaultFavoritesOnly,
    vaultActiveOnly,
    vaultCollectionFilter,
    collectionLinks,
  ]);

  // Helper: convert NicheFontRecommendation into insertable payload
  const nicheFontToInsertPayload = (font: NicheFontRecommendation) => {
    const stylesheetUrl =
      font.source === 'google'
        ? buildGoogleFontsCssUrl(font.family, font.weights)
        : font.source === 'fontshare'
          ? buildFontshareCssUrl(font.sourceId, font.weights)
          : buildFontsourceCssUrl(font.sourceId);

    const foundryUrl =
      font.source === 'google'
        ? `https://fonts.google.com/specimen/${encodeURIComponent(font.family).replace(/%20/g, '+')}`
        : font.source === 'fontshare'
          ? `https://www.fontshare.com/fonts/${encodeURIComponent(font.sourceId)}`
          : `https://fontsource.org/fonts/${encodeURIComponent(font.sourceId)}`;

    return {
      family: font.family,
      source: font.source,
      source_id: font.sourceId,
      category: font.category,
      designers: font.source === 'fontshare' ? ['Indian Type Foundry'] : [],
      weights: font.weights,
      subsets: ['latin'],
      is_variable: false,
      axes: [],
      stylesheet_url: stylesheetUrl,
      foundry_url: foundryUrl,
      license:
        font.source === 'fontshare'
          ? 'ITF Free Font License (Uso Comercial)'
          : 'OFL / Open Source',
      notes: font.reason,
      tags: [font.role.toLowerCase()],
    };
  };

  // Toggle ON/OFF activation for an existing SavedFont
  const handleToggleActivateSavedFont = async (saved: SavedFont) => {
    if (!user) return;
    const nextActive = !saved.is_active;
    setSavingFamily(saved.family);
    try {
      const { data, error } = await supabase
        .from('saved_fonts')
        .update({
          is_active: nextActive,
          activated_at: nextActive ? new Date().toISOString() : null,
        })
        .eq('id', saved.id)
        .eq('user_id', user.id)
        .select('*')
        .single();
      if (error) throw error;
      setSavedFonts((prev) => prev.map((f) => (f.id === saved.id ? (data as SavedFont) : f)));
      showToast(
        nextActive
          ? `"${saved.family}" ativada nos seus softwares de design!`
          : `"${saved.family}" desativada dos softwares.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao alterar ativação.', 'error');
    } finally {
      setSavingFamily(null);
    }
  };

  // Activate/Deactivate from Catalog (auto-saves if not yet saved)
  const handleToggleActivateCatalogFont = async (font: CatalogFont) => {
    if (!user) {
      requireAuth(
        `Entre ou crie sua conta para ativar "${font.family}" diretamente nos seus softwares de design.`
      );
      return;
    }

    const existing = savedByFamily.get(font.family.toLowerCase());
    if (existing) {
      await handleToggleActivateSavedFont(existing);
      return;
    }

    setSavingFamily(font.family);
    try {
      const { data, error } = await supabase
        .from('saved_fonts')
        .insert({
          user_id: user.id,
          ...catalogToSavedPayload(font),
          is_active: true,
          activated_at: new Date().toISOString(),
        })
        .select('*')
        .single();
      if (error) throw error;
      setSavedFonts((prev) => [data as SavedFont, ...prev]);
      showToast(`"${font.family}" guardada e ativada nos softwares de design!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao ativar fonte.', 'error');
    } finally {
      setSavingFamily(null);
    }
  };

  // Deactivate ALL active fonts at once
  const handleDeactivateAllFonts = async () => {
    if (!user || activeFonts.length === 0) return;
    try {
      const { error } = await supabase
        .from('saved_fonts')
        .update({ is_active: false, activated_at: null })
        .eq('user_id', user.id)
        .eq('is_active', true);
      if (error) throw error;
      setSavedFonts((prev) => prev.map((f) => ({ ...f, is_active: false, activated_at: null })));
      showToast('Todas as fontes foram desativadas dos softwares.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao desativar fontes.', 'error');
    }
  };

  // Save or remove a catalog font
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
        const { data, error } = await supabase
          .from('saved_fonts')
          .insert({
            user_id: user.id,
            ...catalogToSavedPayload(font),
          })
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

  // Niche single font save / activate
  const handleSaveNicheFont = async (font: NicheFontRecommendation) => {
    if (!user) {
      requireAuth(`Entre na sua conta para guardar "${font.family}" no seu acervo.`);
      return;
    }
    const existing = savedByFamily.get(font.family.toLowerCase());
    if (existing) {
      await handleRemoveSavedFont(existing);
      return;
    }
    try {
      const { data, error } = await supabase
        .from('saved_fonts')
        .insert({
          user_id: user.id,
          ...nicheFontToInsertPayload(font),
        })
        .select('*')
        .single();
      if (error) throw error;
      setSavedFonts((prev) => [data as SavedFont, ...prev]);
      showToast(`"${font.family}" guardada no seu acervo!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao guardar fonte.', 'error');
    }
  };

  const handleActivateNicheFont = async (font: NicheFontRecommendation) => {
    if (!user) {
      requireAuth(`Entre na sua conta para ativar "${font.family}" nos seus softwares.`);
      return;
    }
    const existing = savedByFamily.get(font.family.toLowerCase());
    if (existing) {
      await handleToggleActivateSavedFont(existing);
      return;
    }
    try {
      const { data, error } = await supabase
        .from('saved_fonts')
        .insert({
          user_id: user.id,
          ...nicheFontToInsertPayload(font),
          is_active: true,
          activated_at: new Date().toISOString(),
        })
        .select('*')
        .single();
      if (error) throw error;
      setSavedFonts((prev) => [data as SavedFont, ...prev]);
      showToast(`"${font.family}" ativada nos seus softwares!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao ativar fonte.', 'error');
    }
  };

  // Save entire curated Niche Board as a Collection in 1 click!
  const handleSaveWholeNicheAsCollection = async (board: ProjectNicheBoard) => {
    if (!user) {
      requireAuth(`Entre na sua conta para salvar o kit "${board.title}" como coleção.`);
      return;
    }
    try {
      const { data: createdCol, error: colErr } = await supabase
        .from('collections')
        .insert({
          user_id: user.id,
          name: board.title,
          description: board.subtitle,
          color: board.accentColor,
          project_type: board.projectType,
        })
        .select('*')
        .single();
      if (colErr) throw colErr;
      const newCollection = createdCol as FontCollection;

      const updatedSaved = [...savedFonts];
      const newLinks: CollectionFontLink[] = [];

      for (const rec of board.fonts) {
        let saved = updatedSaved.find((f) => f.family.toLowerCase() === rec.family.toLowerCase());
        if (!saved) {
          const { data: insertedFont } = await supabase
            .from('saved_fonts')
            .insert({
              user_id: user.id,
              ...nicheFontToInsertPayload(rec),
            })
            .select('*')
            .single();
          if (insertedFont) {
            saved = insertedFont as SavedFont;
            updatedSaved.unshift(saved);
          }
        }
        if (saved) {
          const { data: linkData } = await supabase
            .from('collection_fonts')
            .insert({
              user_id: user.id,
              collection_id: newCollection.id,
              saved_font_id: saved.id,
              role_hint: rec.role,
            })
            .select('*')
            .single();
          if (linkData) newLinks.push(linkData as CollectionFontLink);
        }
      }

      setCollections((prev) => [newCollection, ...prev]);
      setSavedFonts(updatedSaved);
      setCollectionLinks((prev) => [...prev, ...newLinks]);
      showToast(`Coleção "${board.title}" criada com ${newLinks.length} fontes!`);
      setActiveTab('collections');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao salvar coleção do nicho.', 'error');
    }
  };

  // Activate entire curated Niche Board in 1 click!
  const handleActivateWholeNiche = async (board: ProjectNicheBoard) => {
    if (!user) {
      requireAuth(`Entre na sua conta para ativar o kit "${board.title}" nos seus softwares.`);
      return;
    }
    try {
      const nextSaved = [...savedFonts];
      const nowIso = new Date().toISOString();

      for (const rec of board.fonts) {
        const idx = nextSaved.findIndex((f) => f.family.toLowerCase() === rec.family.toLowerCase());
        if (idx >= 0) {
          const existing = nextSaved[idx];
          if (!existing.is_active) {
            const { data } = await supabase
              .from('saved_fonts')
              .update({ is_active: true, activated_at: nowIso })
              .eq('id', existing.id)
              .eq('user_id', user.id)
              .select('*')
              .single();
            if (data) nextSaved[idx] = data as SavedFont;
          }
        } else {
          const { data } = await supabase
            .from('saved_fonts')
            .insert({
              user_id: user.id,
              ...nicheFontToInsertPayload(rec),
              is_active: true,
              activated_at: nowIso,
            })
            .select('*')
            .single();
          if (data) nextSaved.unshift(data as SavedFont);
        }
      }

      setSavedFonts(nextSaved);
      showToast(
        `Kit "${board.title}" (${board.fonts.length} fontes) ativado nos seus softwares!`
      );
      setDesignSyncModalOpen(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao ativar kit.', 'error');
    }
  };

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
          source_id: '',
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

  const handleSyncCatalogAndVault = async () => {
    setSyncing(true);
    try {
      const updatesData = await fetchUpdatesRadar(true);
      if (!updatesData) return;

      if (!user) {
        showToast(
          `Catálogo atualizado: ${updatesData.stats.totalFamilies.toLocaleString('pt-BR')} famílias de 3 fundições.`
        );
        return;
      }

      const catalogSaved = savedFonts.filter((f) => f.source !== 'custom');
      let updatedInVault = 0;

      if (catalogSaved.length > 0) {
        const familiesParam = catalogSaved.map((f) => f.family).join('|');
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
            if (saved.source === 'custom') continue;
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
              if (data) nextSaved[i] = data as SavedFont;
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

  const handleApplyUpdateToSavedFont = async (savedFont: SavedFont) => {
    if (!user) return;
    try {
      const res = await fetch(`/api/catalog?families=${encodeURIComponent(savedFont.family)}`);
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
          stylesheet_url: live.stylesheetUrl,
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
      source: font.source,
      sourceId: font.sourceId,
      category: font.category,
      designers: font.designers,
      weights: font.weights,
      subsets: font.subsets,
      isVariable: font.isVariable,
      axes: font.axes,
      stylesheetUrl: font.stylesheetUrl,
      foundryUrl: font.foundryUrl,
      license: font.license,
      dateAdded: font.dateAdded || null,
      lastModified: font.lastModified || null,
    });
  };

  const openInspectorFromSaved = (saved: SavedFont) => {
    setInspectedFont({
      family: saved.family,
      source: saved.source,
      sourceId: saved.source_id,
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

  const openInspectorFromNiche = (font: NicheFontRecommendation) => {
    const payload = nicheFontToInsertPayload(font);
    setInspectedFont({
      family: payload.family,
      source: payload.source,
      sourceId: payload.source_id,
      category: payload.category,
      designers: payload.designers,
      weights: payload.weights,
      subsets: payload.subsets,
      isVariable: payload.is_variable,
      axes: payload.axes,
      stylesheetUrl: payload.stylesheet_url,
      foundryUrl: payload.foundry_url,
      license: payload.license,
      dateAdded: null,
      lastModified: null,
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
      const { data, error } = await supabase
        .from('saved_fonts')
        .insert({
          user_id: user.id,
          family: inspectedFont.family,
          source: inspectedFont.source,
          source_id: inspectedFont.sourceId,
          category: inspectedFont.category,
          designers: inspectedFont.designers,
          weights: inspectedFont.weights,
          subsets: inspectedFont.subsets,
          is_variable: inspectedFont.isVariable,
          axes: inspectedFont.axes,
          stylesheet_url: inspectedFont.stylesheetUrl,
          foundry_url: inspectedFont.foundryUrl,
          license: inspectedFont.license,
        })
        .select('*')
        .single();
      if (!error && data) {
        setSavedFonts((prev) => [data as SavedFont, ...prev]);
        showToast(`"${inspectedFont.family}" guardada no seu acervo!`);
      }
    } else {
      requireAuth(`Entre ou crie sua conta para guardar "${inspectedFont.family}".`);
    }
  };

  const handleInspectorActivateToggle = async () => {
    if (!inspectedFont) return;
    if (!user) {
      requireAuth(`Entre na sua conta para ativar "${inspectedFont.family}" nos seus softwares.`);
      return;
    }
    if (inspectedSavedRecord) {
      await handleToggleActivateSavedFont(inspectedSavedRecord);
      return;
    }
    const { data, error } = await supabase
      .from('saved_fonts')
      .insert({
        user_id: user.id,
        family: inspectedFont.family,
        source: inspectedFont.source,
        source_id: inspectedFont.sourceId,
        category: inspectedFont.category,
        designers: inspectedFont.designers,
        weights: inspectedFont.weights,
        subsets: inspectedFont.subsets,
        is_variable: inspectedFont.isVariable,
        axes: inspectedFont.axes,
        stylesheet_url: inspectedFont.stylesheetUrl,
        foundry_url: inspectedFont.foundryUrl,
        license: inspectedFont.license,
        is_active: true,
        activated_at: new Date().toISOString(),
      })
      .select('*')
      .single();
    if (!error && data) {
      setSavedFonts((prev) => [data as SavedFont, ...prev]);
      showToast(`"${inspectedFont.family}" ativada nos seus softwares!`);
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
              <span className="gf-brand-sub">Acervo, Ativação & Coleções</span>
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
              data-active={activeTab === 'niches'}
              onClick={() => setActiveTab('niches')}
            >
              <Lightbulb size={15} />
              Por Projeto
            </button>

            <button
              type="button"
              className="gf-nav-btn"
              data-active={activeTab === 'vault'}
              onClick={() => setActiveTab('vault')}
            >
              <Bookmark size={15} />
              Acervo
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
              className="gf-active-pill"
              data-online={bridgeOnline ? 'true' : 'false'}
              onClick={() => setDesignSyncModalOpen(true)}
              title="Gerenciar fontes ativas nos softwares de design (Figma, Photoshop, Illustrator...)"
            >
              <Laptop size={14} />
              <span>Ativas ({activeFonts.length})</span>
            </button>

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
                      maxWidth: 130,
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
                Entrar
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
                ? 'Google Fonts • Fontshare • Fundições Indie'
                : activeTab === 'niches'
                  ? 'Curadoria por nicho e identidade visual'
                  : activeTab === 'vault'
                    ? 'Sua biblioteca pessoal sincronizada'
                    : activeTab === 'collections'
                      ? 'Kits tipográficos por projeto'
                      : 'Radar de novidades & versões'}
            </p>
            <h1 className="gf-hero-title">
              {activeTab === 'catalog'
                ? 'Explore, ative nos seus softwares e guarde para projetos.'
                : activeTab === 'niches'
                  ? 'Sugestões de fontes prontas por tipo de projeto.'
                  : activeTab === 'vault'
                    ? 'Meu acervo de tipografia.'
                    : activeTab === 'collections'
                      ? 'Coleções & combinações tipográficas.'
                      : 'Sempre em dia com novas fontes e atualizações.'}
            </h1>
            <p className="gf-hero-desc">
              {activeTab === 'catalog'
                ? 'Reunimos mais de 2.400 famílias entre Google Fonts, Fontshare (ITF) e fundições independentes. Ligue qualquer fonte com um clique para deixá-la ativa no seu software de design e desligue quando terminar.'
                : activeTab === 'niches'
                  ? 'Começando uma cafeteria, marca de moda, clínica ou startup? Escolha o nicho, veja a combinação tipográfica ao vivo e salve ou ative o kit inteiro com um clique.'
                  : activeTab === 'vault'
                    ? 'Todas as fontes guardadas e ativas nos seus softwares, além de fundições customizadas, notas pessoais e backup em JSON.'
                    : activeTab === 'collections'
                      ? 'Organize famílias por cliente ou projeto, defina papéis de título e corpo, teste a hierarquia ao vivo e exporte o kit CSS completo.'
                      : 'Acompanhe lançamentos recentes e receba alertas quando uma fonte guardada receber novos pesos ou eixos variáveis.'}
            </p>
          </div>

          <div className="gf-hero-stats">
            <div className="gf-stat-box">
              <div className="gf-stat-label">Catálogo vivo</div>
              <div className="gf-stat-value">
                {catalogStats.totalFamilies.toLocaleString('pt-BR')}
              </div>
              <div className="gf-stat-meta">
                {catalogStats.sourceCounts.fontshare} Fontshare •{' '}
                {catalogStats.sourceCounts.fontsource} Indie
              </div>
            </div>
            <div
              className="gf-stat-box"
              style={{ cursor: 'pointer' }}
              onClick={() => setDesignSyncModalOpen(true)}
            >
              <div className="gf-stat-label">Ativas no software</div>
              <div
                className="gf-stat-value"
                style={{ color: activeFonts.length > 0 ? 'var(--success)' : undefined }}
              >
                {activeFonts.length}
              </div>
              <div className="gf-stat-meta">
                {bridgeOnline ? 'Desktop conectado' : `${savedFonts.length} no acervo`}
              </div>
            </div>
          </div>
        </section>

        {/* Global Live Specimen Controls (Catalog, Vault, Updates) */}
        {activeTab !== 'collections' && activeTab !== 'niches' && (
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
              <>
                <div className="gf-toolbar-row" style={{ justifyContent: 'space-between' }}>
                  <div className="gf-input-wrap" style={{ maxWidth: 320 }}>
                    <Search size={15} className="gf-input-icon" />
                    <input
                      aria-label="Buscar fonte por nome ou designer"
                      className="gf-input gf-input-with-icon"
                      placeholder="Buscar família ou designer (ex.: Satoshi, Clash)..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>

                  {/* Multi-foundry source pills */}
                  <div className="gf-chip-row">
                    {SOURCE_FILTER_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        className="gf-chip"
                        data-active={sourceFilter === opt.value ? 'true' : 'false'}
                        onClick={() => setSourceFilter(opt.value)}
                      >
                        {opt.label}
                      </button>
                    ))}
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
                      title="Sincronizar todas as fundições ao vivo"
                    >
                      <RefreshCw size={14} className={syncing ? 'gf-spin' : undefined} />
                      Atualizar
                    </button>
                  </div>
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
                      {cat === 'Todas' ? 'Todas as categorias' : getCategoryLabel(cat)}
                    </button>
                  ))}

                  <button
                    type="button"
                    className="gf-chip"
                    data-active={variableOnly ? 'true' : 'false'}
                    onClick={() => setVariableOnly((v) => !v)}
                  >
                    Apenas Variáveis
                  </button>
                </div>
              </>
            )}

            {activeTab === 'vault' && (
              <div className="gf-toolbar-row" style={{ justifyContent: 'space-between' }}>
                <div className="gf-input-wrap" style={{ maxWidth: 300 }}>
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
                  <button
                    type="button"
                    className="gf-chip"
                    data-active={vaultActiveOnly ? 'true' : 'false'}
                    onClick={() => setVaultActiveOnly((v) => !v)}
                  >
                    <Power size={12} />
                    Ativas ({activeFonts.length})
                  </button>

                  <button
                    type="button"
                    className="gf-chip"
                    data-active={vaultFavoritesOnly ? 'true' : 'false'}
                    onClick={() => setVaultFavoritesOnly((v) => !v)}
                  >
                    <Star size={12} fill={vaultFavoritesOnly ? 'currentColor' : 'none'} />
                    Favoritas
                  </button>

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

        {/* TAB 1: MULTI-FOUNDRY LIVE CATALOG */}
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
                <strong>{catalogTotal.toLocaleString('pt-BR')}</strong> famílias • última
                atualização do catálogo em {formatDatePtBr(catalogStats.latestModifiedDate)}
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
                    setSourceFilter('all');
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
                        key={`${font.source}-${font.family}`}
                        font={{
                          family: font.family,
                          source: font.source,
                          sourceId: font.sourceId,
                          category: font.category,
                          designers: font.designers,
                          weights: font.weights,
                          isVariable: font.isVariable,
                          stylesheetUrl: font.stylesheetUrl,
                          lastModified: font.lastModified,
                          dateAdded: font.dateAdded,
                          savedId: saved?.id,
                          isFavorite: saved?.is_favorite,
                          isActive: saved?.is_active,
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
                        onActivateToggle={() => handleToggleActivateCatalogFont(font)}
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

        {/* TAB 2: CURATED NICHES BY PROJECT */}
        {activeTab === 'niches' && (
          <NichesView
            savedByFamily={savedByFamily}
            darkPreview={darkPreview}
            onToggleDarkPreview={() => setDarkPreview((v) => !v)}
            onActivateNicheFont={handleActivateNicheFont}
            onSaveNicheFont={handleSaveNicheFont}
            onSaveWholeNicheAsCollection={handleSaveWholeNicheAsCollection}
            onActivateWholeNiche={handleActivateWholeNiche}
            onInspectNicheFont={openInspectorFromNiche}
          />
        )}

        {/* TAB 3: PERSONAL VAULT */}
        {activeTab === 'vault' && (
          <section>
            {!user ? (
              <div className="gf-empty">
                <Bookmark size={36} color="var(--accent)" />
                <h2 className="gf-section-title">Seu acervo pessoal sincronizado</h2>
                <p style={{ maxWidth: 460, margin: 0, color: 'var(--ink-secondary)', fontSize: 14.5 }}>
                  Entre ou crie sua conta para guardar fontes, ativá-las nos seus softwares de
                  design, registrar fundições externas e acessar tudo de qualquer dispositivo.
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
                    ? 'Explore o catálogo multi-fundições ou os kits por projeto para guardar e ativar suas primeiras fontes.'
                    : 'Tente limpar a busca ou trocar os filtros selecionados.'}
                </p>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="gf-btn gf-btn-primary"
                    onClick={() => setActiveTab('niches')}
                  >
                    Ver ideias por projeto
                  </button>
                  <button
                    type="button"
                    className="gf-btn"
                    onClick={() => setActiveTab('catalog')}
                  >
                    Explorar catálogo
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
                      sourceId: saved.source_id,
                      category: saved.category,
                      designers: saved.designers,
                      weights: saved.weights,
                      isVariable: saved.is_variable,
                      stylesheetUrl: saved.stylesheet_url,
                      lastModified: saved.latest_catalog_modified ?? saved.saved_catalog_modified,
                      dateAdded: saved.catalog_date_added,
                      savedId: saved.id,
                      isFavorite: saved.is_favorite,
                      isActive: saved.is_active,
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
                    onActivateToggle={() => handleToggleActivateSavedFont(saved)}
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

        {/* TAB 4: COLLECTIONS & PAIRING */}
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

        {/* TAB 5: LIVE UPDATES RADAR */}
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
            onActivateCatalogFont={handleToggleActivateCatalogFont}
            onActivateSavedFont={handleToggleActivateSavedFont}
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
        onActivateToggle={handleInspectorActivateToggle}
        onUpdateSavedFont={handleUpdateSavedFont}
        onToggleCollectionMembership={handleToggleCollectionMembership}
        onUpdateCollectionRole={handleUpdateCollectionRole}
        onOpenNewCollection={() => {
          setEditingCollection(null);
          setCollectionModalOpen(true);
        }}
        onOpenDesignSync={() => {
          setInspectedFont(null);
          setDesignSyncModalOpen(true);
        }}
        onApplyUpdate={handleApplyUpdateToSavedFont}
      />

      {/* Slide-Over Design Software Sync & Active Fonts Drawer */}
      <DesignSyncModal
        open={designSyncModalOpen}
        isAuthenticated={Boolean(user)}
        activeFonts={activeFonts}
        bridgeDevices={bridgeDevices}
        onClose={() => setDesignSyncModalOpen(false)}
        onRequireAuth={requireAuth}
        onDeactivateFont={handleToggleActivateSavedFont}
        onDeactivateAll={handleDeactivateAllFonts}
        onInspectSavedFont={openInspectorFromSaved}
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
