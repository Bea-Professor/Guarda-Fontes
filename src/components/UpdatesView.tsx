'use client';

import { CheckCircle2, Clock, RefreshCw, Sparkles } from 'lucide-react';
import { formatDatePtBr, formatDateTimePtBr } from '@/lib/font-utils';
import type {
  CatalogFont,
  CatalogStats,
  FontCollection,
  FontSyncLog,
  SavedFont,
} from '@/types/fonts';
import { SpecimenCard } from './SpecimenCard';

interface UpdatesViewProps {
  stats: CatalogStats | null;
  recentAdded: CatalogFont[];
  recentUpdated: CatalogFont[];
  savedFonts: SavedFont[];
  savedByFamily: Map<string, SavedFont>;
  collectionsBySavedId: Map<number, FontCollection[]>;
  syncLogs: FontSyncLog[];
  syncing: boolean;
  previewText: string;
  previewSize: number;
  previewWeight: string;
  darkPreview: boolean;
  onSyncNow: () => Promise<void>;
  onApplyUpdate: (savedFont: SavedFont) => Promise<void>;
  onApplyAllUpdates: () => Promise<void>;
  onSaveCatalogFont: (font: CatalogFont) => Promise<void>;
  onInspectCatalogFont: (font: CatalogFont) => void;
  onInspectSavedFont: (font: SavedFont) => void;
}

export function UpdatesView({
  stats,
  recentAdded,
  recentUpdated,
  savedFonts,
  savedByFamily,
  collectionsBySavedId,
  syncLogs,
  syncing,
  previewText,
  previewSize,
  previewWeight,
  darkPreview,
  onSyncNow,
  onApplyUpdate,
  onApplyAllUpdates,
  onSaveCatalogFont,
  onInspectCatalogFont,
  onInspectSavedFont,
}: UpdatesViewProps) {
  const outdatedFonts = savedFonts.filter((f) => f.has_update);
  const lastLog = syncLogs[0] ?? null;

  return (
    <div>
      {/* Sync Radar Control Banner */}
      <div className="gf-sync-banner">
        <div>
          <p className="gf-hero-eyebrow" style={{ marginBottom: 4 }}>
            Radar Contínuo de Tipografia
          </p>
          <h2 className="gf-section-title" style={{ marginBottom: 6 }}>
            Catálogo conectado e sempre atualizado
          </h2>
          <p style={{ margin: 0, fontSize: 14, color: 'var(--ink-secondary)', maxWidth: 640 }}>
            Monitoramos o catálogo oficial em tempo real ({stats?.totalFamilies.toLocaleString('pt-BR') ?? '—'}{' '}
            famílias, atualização mais recente em {formatDatePtBr(stats?.latestModifiedDate)}) e
            avisamos quando alguma fonte do seu acervo recebe novos pesos, glifos ou eixos variáveis.
          </p>
          {lastLog && (
            <p
              style={{
                margin: '8px 0 0',
                fontSize: 12.5,
                fontFamily: 'var(--font-mono), monospace',
                color: 'var(--ink-muted)',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Clock size={13} />
              Última verificação da sua conta: {formatDateTimePtBr(lastLog.synced_at)}
            </p>
          )}
        </div>

        <button
          type="button"
          className="gf-btn gf-btn-accent"
          style={{ height: 42, padding: '0 18px' }}
          onClick={onSyncNow}
          disabled={syncing}
        >
          <RefreshCw size={15} className={syncing ? 'gf-spin' : undefined} />
          {syncing ? 'Verificando atualizações...' : 'Verificar atualizações agora'}
        </button>
      </div>

      {/* Vault Pending Updates */}
      <div className="gf-section-head">
        <div>
          <h3 className="gf-section-title">Atualizações no seu acervo</h3>
          <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--ink-secondary)' }}>
            Fontes que você guardou e receberam modificações desde a última sincronização.
          </p>
        </div>

        {outdatedFonts.length > 0 && (
          <button type="button" className="gf-btn gf-btn-primary" onClick={onApplyAllUpdates}>
            <CheckCircle2 size={15} />
            Aplicar todas ({outdatedFonts.length})
          </button>
        )}
      </div>

      {outdatedFonts.length === 0 ? (
        <div
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-hairline)',
            borderRadius: 12,
            padding: '18px 20px',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            color: 'var(--success)',
            fontSize: 14,
          }}
        >
          <CheckCircle2 size={18} />
          <span>
            Todas as fontes do seu acervo estão na versão mais recente conhecida. Clique em{' '}
            <strong>Verificar atualizações agora</strong> sempre que quiser rechecar o catálogo.
          </span>
        </div>
      ) : (
        <div className="gf-grid">
          {outdatedFonts.map((saved) => (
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
              collectionsForFont={collectionsBySavedId.get(saved.id) ?? []}
              onSaveToggle={() => onInspectSavedFont(saved)}
              onInspect={() => onInspectSavedFont(saved)}
              onApplyUpdate={() => onApplyUpdate(saved)}
            />
          ))}
        </div>
      )}

      {/* Newest Added Fonts */}
      <div className="gf-section-head">
        <div>
          <h3 className="gf-section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={20} color="var(--accent)" />
            Recém-lançadas no catálogo
          </h3>
          <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--ink-secondary)' }}>
            Novas famílias tipográficas publicadas recentemente — prontas para guardar.
          </p>
        </div>
      </div>

      <div className="gf-grid">
        {recentAdded.slice(0, 12).map((font) => {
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
              collectionsForFont={saved ? collectionsBySavedId.get(saved.id) ?? [] : []}
              onSaveToggle={() => onSaveCatalogFont(font)}
              onInspect={() => onInspectCatalogFont(font)}
            />
          );
        })}
      </div>

      {/* Recently Modified Fonts */}
      <div className="gf-section-head">
        <div>
          <h3 className="gf-section-title">Atualizadas recentemente</h3>
          <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--ink-secondary)' }}>
            Famílias que receberam novos pesos, correções de glifos ou melhorias de fontes variáveis.
          </p>
        </div>
      </div>

      <div className="gf-grid">
        {recentUpdated.slice(0, 12).map((font) => {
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
              collectionsForFont={saved ? collectionsBySavedId.get(saved.id) ?? [] : []}
              onSaveToggle={() => onSaveCatalogFont(font)}
              onInspect={() => onInspectCatalogFont(font)}
            />
          );
        })}
      </div>

      {/* Persisted Sync Log Table */}
      {syncLogs.length > 0 && (
        <>
          <div className="gf-section-head">
            <h3 className="gf-section-title">Histórico de sincronizações</h3>
          </div>
          <div className="gf-table-wrap">
            <table className="gf-table">
              <thead>
                <tr>
                  <th>Data e hora</th>
                  <th>Total no catálogo</th>
                  <th>Novidades</th>
                  <th>Atualiz. no acervo</th>
                  <th>Última fonte adicionada</th>
                </tr>
              </thead>
              <tbody>
                {syncLogs.map((log) => (
                  <tr key={log.id}>
                    <td>{formatDateTimePtBr(log.synced_at)}</td>
                    <td style={{ fontFamily: 'var(--font-mono), monospace' }}>
                      {log.total_catalog_fonts.toLocaleString('pt-BR')}
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono), monospace' }}>
                      +{log.new_fonts_found}
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono), monospace' }}>
                      {log.saved_fonts_updated}
                    </td>
                    <td>
                      {log.newest_font_family ?? '—'}{' '}
                      {log.latest_catalog_date && (
                        <span style={{ color: 'var(--ink-muted)' }}>
                          ({formatDatePtBr(log.latest_catalog_date)})
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
