'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Check,
  Code2,
  Copy,
  FolderPlus,
  Power,
  RefreshCw,
  Star,
} from 'lucide-react';
import {
  formatDatePtBr,
  generateFontSnippets,
  getCategoryLabel,
  getFallbackStack,
  getSourceLabel,
  loadFontStylesheet,
} from '@/lib/font-utils';
import type { FontCollection, FontSource } from '@/types/fonts';

export interface SpecimenCardFont {
  family: string;
  source: FontSource;
  sourceId?: string;
  category: string;
  designers: string[];
  weights: string[];
  isVariable: boolean;
  stylesheetUrl?: string;
  lastModified?: string | null;
  dateAdded?: string | null;
  savedId?: number;
  isFavorite?: boolean;
  isActive?: boolean;
  hasUpdate?: boolean;
  notes?: string;
  tags?: string[];
}

interface SpecimenCardProps {
  font: SpecimenCardFont;
  previewText: string;
  previewSize: number;
  previewWeight: string;
  darkPreview: boolean;
  isSaved: boolean;
  collectionsForFont: FontCollection[];
  onSaveToggle: () => void;
  onActivateToggle: () => void;
  onInspect: () => void;
  onFavoriteToggle?: () => void;
  onApplyUpdate?: () => void;
  saving?: boolean;
}

export function SpecimenCard({
  font,
  previewText,
  previewSize,
  previewWeight,
  darkPreview,
  isSaved,
  collectionsForFont,
  onSaveToggle,
  onActivateToggle,
  onInspect,
  onFavoriteToggle,
  onApplyUpdate,
  saving = false,
}: SpecimenCardProps) {
  const cardRef = useRef<HTMLElement | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;

    const load = () => {
      loadFontStylesheet(
        font.family,
        font.source,
        font.weights,
        font.stylesheetUrl,
        true,
        font.sourceId
      );
    };

    if (typeof IntersectionObserver === 'undefined') {
      load();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          load();
          observer.disconnect();
        }
      },
      { rootMargin: '280px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [font.family, font.source, font.sourceId, font.weights, font.stylesheetUrl]);

  const effectiveWeight = font.weights.includes(previewWeight)
    ? previewWeight
    : font.weights.includes('400')
      ? '400'
      : font.weights[0] ?? '400';

  const handleQuickCopyCss = async () => {
    const { cssImport } = generateFontSnippets({
      family: font.family,
      source: font.source,
      source_id: font.sourceId,
      category: font.category,
      weights: font.weights,
      stylesheet_url: font.stylesheetUrl,
    });
    try {
      await navigator.clipboard.writeText(cssImport);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  };

  const isRecent =
    Boolean(font.dateAdded) &&
    font.dateAdded! >= new Date(Date.now() - 1000 * 60 * 60 * 24 * 180).toISOString().slice(0, 10);

  return (
    <article
      ref={cardRef}
      className="gf-card"
      data-dark-preview={darkPreview ? 'true' : 'false'}
      style={font.isActive && !darkPreview ? { borderColor: '#98cfb9' } : undefined}
    >
      <div className="gf-card-header">
        <div>
          <div className="gf-card-title-row">
            <h3 className="gf-card-name">{font.family}</h3>
            {font.source !== 'google' && (
              <span className="gf-badge gf-badge-accent">{getSourceLabel(font.source)}</span>
            )}
            {font.hasUpdate && <span className="gf-badge gf-badge-warning">Atualização</span>}
            {isRecent && !font.hasUpdate && font.source === 'google' && (
              <span className="gf-badge gf-badge-success">Nova</span>
            )}
          </div>
          <p className="gf-card-designer">
            {font.designers.length > 0
              ? font.designers.slice(0, 2).join(', ')
              : getSourceLabel(font.source)}
          </p>
        </div>

        <div className="gf-card-badges">
          <span className="gf-badge">{getCategoryLabel(font.category)}</span>
          {font.isVariable && <span className="gf-badge">Variável</span>}
          <span className="gf-badge">
            {font.weights.length} {font.weights.length === 1 ? 'peso' : 'pesos'}
          </span>
        </div>
      </div>

      <div
        className="gf-card-specimen"
        onClick={onInspect}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onInspect();
          }
        }}
        title={`Inspecionar ${font.family}`}
        style={{
          fontFamily: `'${font.family}', ${getFallbackStack(font.category)}`,
          fontSize: `${previewSize}px`,
          fontWeight: Number(effectiveWeight) || 400,
        }}
      >
        {previewText || font.family}
      </div>

      {(collectionsForFont.length > 0 || (font.tags && font.tags.length > 0) || font.notes) && (
        <div className="gf-card-notes-strip">
          {collectionsForFont.map((col) => (
            <span key={col.id} className="gf-badge" style={{ gap: '5px' }}>
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: 999,
                  backgroundColor: col.color,
                  display: 'inline-block',
                }}
              />
              {col.name}
            </span>
          ))}
          {font.tags?.slice(0, 3).map((tag) => (
            <span key={tag} className="gf-badge">
              #{tag}
            </span>
          ))}
          {font.notes && (
            <span
              style={{
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                maxWidth: '240px',
              }}
            >
              “{font.notes}”
            </span>
          )}
        </div>
      )}

      <div className="gf-card-footer">
        <span className="gf-card-meta-text">
          {font.lastModified
            ? `Atualiz. ${formatDatePtBr(font.lastModified)}`
            : getSourceLabel(font.source)}
        </span>

        <div className="gf-card-actions">
          {font.hasUpdate && onApplyUpdate && (
            <button
              type="button"
              className="gf-btn gf-btn-sm gf-btn-accent"
              onClick={onApplyUpdate}
              title="Aplicar atualização do catálogo"
            >
              <RefreshCw size={13} />
              Atualizar
            </button>
          )}

          {isSaved && onFavoriteToggle && (
            <button
              type="button"
              className="gf-icon-btn"
              data-active={font.isFavorite ? 'true' : 'false'}
              onClick={onFavoriteToggle}
              title={font.isFavorite ? 'Remover dos favoritos' : 'Favoritar fonte'}
              aria-label={font.isFavorite ? 'Remover dos favoritos' : 'Favoritar fonte'}
            >
              <Star size={14} fill={font.isFavorite ? 'currentColor' : 'none'} />
            </button>
          )}

          <button
            type="button"
            className="gf-icon-btn"
            onClick={handleQuickCopyCss}
            title="Copiar @import e variável CSS"
            aria-label="Copiar CSS"
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
          </button>

          <button
            type="button"
            className="gf-icon-btn"
            onClick={onInspect}
            title="Testador, coleções e código"
            aria-label="Inspecionar fonte"
          >
            {isSaved ? <FolderPlus size={14} /> : <Code2 size={14} />}
          </button>

          <button
            type="button"
            className="gf-switch"
            data-active={font.isActive ? 'true' : 'false'}
            onClick={onActivateToggle}
            disabled={saving}
            title={
              font.isActive
                ? 'Ativa no seu software de design — clique para desligar'
                : 'Ativar esta fonte no seu software de design'
            }
          >
            <Power size={12} />
            {font.isActive ? 'Ativa' : 'Ativar'}
          </button>

          <button
            type="button"
            className={`gf-btn gf-btn-sm ${isSaved ? '' : 'gf-btn-primary'}`}
            onClick={onSaveToggle}
            disabled={saving}
          >
            {isSaved ? (
              <>
                <BookmarkCheck size={13} />
                Guardada
              </>
            ) : (
              <>
                <Bookmark size={13} />
                Guardar
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
