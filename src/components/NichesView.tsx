'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  FolderPlus,
  Moon,
  Power,
  Search,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  getCategoryLabel,
  getFallbackStack,
  getSourceLabel,
  loadFontStylesheet,
} from '@/lib/font-utils';
import {
  PROJECT_NICHE_BOARDS,
  type NicheFontRecommendation,
  type ProjectNicheBoard,
} from '@/lib/niches';
import type { SavedFont } from '@/types/fonts';

interface NichesViewProps {
  savedByFamily: Map<string, SavedFont>;
  darkPreview: boolean;
  onToggleDarkPreview: () => void;
  onActivateNicheFont: (font: NicheFontRecommendation) => Promise<void>;
  onSaveNicheFont: (font: NicheFontRecommendation) => Promise<void>;
  onSaveWholeNicheAsCollection: (board: ProjectNicheBoard) => Promise<void>;
  onActivateWholeNiche: (board: ProjectNicheBoard) => Promise<void>;
  onInspectNicheFont: (font: NicheFontRecommendation) => void;
}

export function NichesView({
  savedByFamily,
  darkPreview,
  onToggleDarkPreview,
  onActivateNicheFont,
  onSaveNicheFont,
  onSaveWholeNicheAsCollection,
  onActivateWholeNiche,
  onInspectNicheFont,
}: NichesViewProps) {
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(PROJECT_NICHE_BOARDS[0].id);
  const [busyBoardAction, setBusyBoardAction] = useState<string | null>(null);
  const [busyFamily, setBusyFamily] = useState<string | null>(null);

  const filteredBoards = useMemo(() => {
    const q = search
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    if (!q) return PROJECT_NICHE_BOARDS;
    return PROJECT_NICHE_BOARDS.filter((board) => {
      const haystack = [
        board.title,
        board.subtitle,
        board.projectType,
        ...board.moodTags,
        ...board.keywords,
        ...board.fonts.map((f) => f.family),
      ]
        .join(' ')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      return haystack.includes(q);
    });
  }, [search]);

  const activeBoard = useMemo(
    () => filteredBoards.find((b) => b.id === selectedId) ?? filteredBoards[0] ?? null,
    [filteredBoards, selectedId]
  );

  // Load stylesheets for all fonts in the currently selected niche board
  useEffect(() => {
    if (!activeBoard) return;
    for (const font of activeBoard.fonts) {
      loadFontStylesheet(font.family, font.source, font.weights, undefined, false, font.sourceId);
    }
  }, [activeBoard]);

  const handleSaveCollectionClick = async (board: ProjectNicheBoard) => {
    setBusyBoardAction(`save-${board.id}`);
    try {
      await onSaveWholeNicheAsCollection(board);
    } finally {
      setBusyBoardAction(null);
    }
  };

  const handleActivateKitClick = async (board: ProjectNicheBoard) => {
    setBusyBoardAction(`activate-${board.id}`);
    try {
      await onActivateWholeNiche(board);
    } finally {
      setBusyBoardAction(null);
    }
  };

  const headingMeta = activeBoard?.fonts.find(
    (f) => f.family === activeBoard.pairing.headingFamily
  );
  const bodyMeta = activeBoard?.fonts.find((f) => f.family === activeBoard.pairing.bodyFamily);
  const accentMeta = activeBoard?.fonts.find(
    (f) => f.family === activeBoard.pairing.accentFamily
  );

  return (
    <div className="gf-collections-layout">
      {/* Left rail: Niche directory */}
      <aside className="gf-collections-sidebar">
        <div className="gf-input-wrap" style={{ minWidth: 0 }}>
          <Search size={14} className="gf-input-icon" />
          <input
            aria-label="Buscar tipo de projeto ou nicho"
            className="gf-input gf-input-with-icon"
            style={{ height: 34, fontSize: 13 }}
            placeholder="Ex.: cafeteria, moda, clínica..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <span className="gf-card-meta-text" style={{ paddingLeft: 4 }}>
          {filteredBoards.length} roteiros de projeto
        </span>

        {filteredBoards.map((board) => (
          <button
            key={board.id}
            type="button"
            className="gf-collection-item"
            data-active={activeBoard?.id === board.id ? 'true' : 'false'}
            onClick={() => setSelectedId(board.id)}
          >
            <span className="gf-swatch" style={{ background: board.accentColor }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 600, fontSize: 13.5, lineHeight: 1.25 }}>
                {board.title}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 3 }}>
                {board.fonts.length} fontes sugeridas • {board.moodTags.slice(0, 2).join(', ')}
              </div>
            </div>
          </button>
        ))}
      </aside>

      {/* Main curated niche board */}
      <div>
        {!activeBoard ? (
          <div className="gf-empty">
            <p style={{ margin: 0, color: 'var(--ink-secondary)' }}>
              Nenhum nicho encontrado para “{search}”.
            </p>
            <button type="button" className="gf-btn" onClick={() => setSearch('')}>
              Ver todos os nichos
            </button>
          </div>
        ) : (
          <>
            {/* Niche Header & Batch Actions */}
            <div
              style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-hairline)',
                borderRadius: 14,
                padding: '20px 22px',
                marginBottom: 18,
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 16,
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span
                    className="gf-swatch"
                    style={{
                      background: activeBoard.accentColor,
                      width: 14,
                      height: 14,
                      marginTop: 0,
                    }}
                  />
                  <h2 className="gf-section-title">{activeBoard.title}</h2>
                </div>
                <p style={{ margin: '6px 0 10px', color: 'var(--ink-secondary)', fontSize: 14.5 }}>
                  {activeBoard.subtitle}
                </p>
                <div className="gf-chip-row">
                  {activeBoard.moodTags.map((tag) => (
                    <span key={tag} className="gf-badge">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button
                  type="button"
                  className="gf-btn gf-btn-primary"
                  disabled={busyBoardAction === `save-${activeBoard.id}`}
                  onClick={() => handleSaveCollectionClick(activeBoard)}
                >
                  <FolderPlus size={14} />
                  {busyBoardAction === `save-${activeBoard.id}`
                    ? 'Salvando coleção...'
                    : 'Salvar como coleção'}
                </button>
                <button
                  type="button"
                  className="gf-btn gf-btn-accent"
                  disabled={busyBoardAction === `activate-${activeBoard.id}`}
                  onClick={() => handleActivateKitClick(activeBoard)}
                >
                  <Power size={14} />
                  {busyBoardAction === `activate-${activeBoard.id}`
                    ? 'Ativando kit...'
                    : 'Ativar kit no software'}
                </button>
              </div>
            </div>

            {/* Live Editorial Specimen Preview for this Niche */}
            <div className="gf-pairing-stage">
              <div className="gf-pairing-bar">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <Sparkles size={14} color="var(--accent)" />
                  <span className="gf-label">Combinação sugerida em ação:</span>
                  <span className="gf-badge">Título: {activeBoard.pairing.headingFamily}</span>
                  <span className="gf-badge">Corpo: {activeBoard.pairing.bodyFamily}</span>
                  <span className="gf-badge">Detalhe: {activeBoard.pairing.accentFamily}</span>
                </div>
                <button type="button" className="gf-btn gf-btn-sm" onClick={onToggleDarkPreview}>
                  {darkPreview ? <Sun size={13} /> : <Moon size={13} />}
                  {darkPreview ? 'Fundo claro' : 'Fundo escuro'}
                </button>
              </div>

              <div className="gf-pairing-canvas" data-dark={darkPreview ? 'true' : 'false'}>
                <div
                  style={{
                    fontFamily: accentMeta
                      ? `'${accentMeta.family}', ${getFallbackStack(accentMeta.category)}`
                      : 'var(--font-mono)',
                    fontSize: accentMeta?.category === 'Handwriting' ? 22 : 13,
                    letterSpacing: accentMeta?.category === 'Handwriting' ? '0.01em' : '0.08em',
                    textTransform: accentMeta?.category === 'Handwriting' ? 'none' : 'uppercase',
                    color: darkPreview ? '#e89d84' : activeBoard.accentColor,
                    marginBottom: 10,
                  }}
                >
                  {activeBoard.previewEyebrow}
                </div>

                <div
                  style={{
                    fontFamily: headingMeta
                      ? `'${headingMeta.family}', ${getFallbackStack(headingMeta.category)}`
                      : 'inherit',
                    fontSize: 'clamp(30px, 3.8vw, 48px)',
                    lineHeight: 1.08,
                    letterSpacing: '-0.02em',
                    marginBottom: 14,
                    maxWidth: 720,
                  }}
                >
                  {activeBoard.previewHeadline}
                </div>

                <p
                  style={{
                    fontFamily: bodyMeta
                      ? `'${bodyMeta.family}', ${getFallbackStack(bodyMeta.category)}`
                      : 'inherit',
                    fontSize: 16.5,
                    lineHeight: 1.65,
                    maxWidth: 640,
                    margin: '0 0 18px',
                    opacity: 0.88,
                  }}
                >
                  {activeBoard.previewBody}
                </p>

                <div
                  style={{
                    fontFamily: bodyMeta
                      ? `'${bodyMeta.family}', ${getFallbackStack(bodyMeta.category)}`
                      : 'var(--font-mono)',
                    fontSize: 12.5,
                    opacity: 0.65,
                    borderTop: `1px solid ${darkPreview ? '#2a2723' : 'var(--border-hairline)'}`,
                    paddingTop: 12,
                  }}
                >
                  {activeBoard.previewCaption}
                </div>
              </div>
            </div>

            {/* Individual Recommended Fonts */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {activeBoard.fonts.map((font) => {
                const saved = savedByFamily.get(font.family.toLowerCase());
                const isActive = Boolean(saved?.is_active);
                const isBusy = busyFamily === font.family;

                return (
                  <div
                    key={font.family}
                    style={{
                      background: 'var(--bg-surface)',
                      border: `1px solid ${isActive ? '#b7dfd1' : 'var(--border-hairline)'}`,
                      borderRadius: 12,
                      padding: '16px 18px',
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 16,
                    }}
                  >
                    <div
                      style={{ flex: 1, minWidth: 240, cursor: 'pointer' }}
                      onClick={() => onInspectNicheFont(font)}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: 15.5 }}>{font.family}</strong>
                        <span className="gf-badge gf-badge-accent">{font.role}</span>
                        <span className="gf-badge">{getSourceLabel(font.source)}</span>
                        <span className="gf-badge">{getCategoryLabel(font.category)}</span>
                      </div>

                      <div
                        style={{
                          fontFamily: `'${font.family}', ${getFallbackStack(font.category)}`,
                          fontSize: 30,
                          lineHeight: 1.2,
                          margin: '10px 0 6px',
                        }}
                      >
                        {activeBoard.previewHeadline.slice(0, 46)}
                      </div>

                      <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-secondary)' }}>
                        {font.reason}
                      </p>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <button
                        type="button"
                        className="gf-switch"
                        data-active={isActive ? 'true' : 'false'}
                        disabled={isBusy}
                        onClick={async () => {
                          setBusyFamily(font.family);
                          try {
                            await onActivateNicheFont(font);
                          } finally {
                            setBusyFamily(null);
                          }
                        }}
                        title={
                          isActive
                            ? 'Clique para desativar nos softwares de design'
                            : 'Clique para ativar nos softwares de design'
                        }
                      >
                        <Power size={13} />
                        {isActive ? 'Ativa' : 'Ativar'}
                      </button>

                      <button
                        type="button"
                        className={`gf-btn gf-btn-sm ${saved ? '' : 'gf-btn-primary'}`}
                        disabled={isBusy}
                        onClick={async () => {
                          setBusyFamily(font.family);
                          try {
                            await onSaveNicheFont(font);
                          } finally {
                            setBusyFamily(null);
                          }
                        }}
                      >
                        {saved ? (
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
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
