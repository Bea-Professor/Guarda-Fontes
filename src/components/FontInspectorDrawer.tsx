'use client';

import { useEffect, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Check,
  Copy,
  Download,
  ExternalLink,
  FolderPlus,
  Plus,
  Power,
  RefreshCw,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatDatePtBr,
  generateFontSnippets,
  getCategoryLabel,
  getFallbackStack,
  getSourceLabel,
  loadFontStylesheet,
  TYPOGRAPHY_ROLES,
} from '@/lib/font-utils';
import type {
  CatalogFont,
  CollectionFontLink,
  FontCollection,
  FontSource,
  SavedFont,
} from '@/types/fonts';

export interface InspectedFont {
  family: string;
  source: FontSource;
  sourceId: string;
  category: string;
  designers: string[];
  weights: string[];
  subsets: string[];
  isVariable: boolean;
  axes: CatalogFont['axes'];
  stylesheetUrl: string;
  foundryUrl: string;
  license: string;
  dateAdded: string | null;
  lastModified: string | null;
}

interface FontInspectorDrawerProps {
  font: InspectedFont | null;
  savedRecord: SavedFont | null;
  collections: FontCollection[];
  collectionLinks: CollectionFontLink[];
  darkPreview: boolean;
  onClose: () => void;
  onSaveToggle: () => Promise<void>;
  onActivateToggle: () => Promise<void>;
  onUpdateSavedFont: (
    savedId: number,
    patch: Partial<Pick<SavedFont, 'notes' | 'tags' | 'is_favorite'>>
  ) => Promise<void>;
  onToggleCollectionMembership: (
    collectionId: number,
    savedFontId: number,
    roleHint?: string
  ) => Promise<void>;
  onUpdateCollectionRole: (linkId: number, roleHint: string) => Promise<void>;
  onOpenNewCollection: () => void;
  onOpenDesignSync: () => void;
  onApplyUpdate?: (savedFont: SavedFont) => Promise<void>;
}

type CodeTab = 'css' | 'html' | 'nextjs' | 'tailwind';

export function FontInspectorDrawer({
  font,
  savedRecord,
  collections,
  collectionLinks,
  darkPreview,
  onClose,
  onSaveToggle,
  onActivateToggle,
  onUpdateSavedFont,
  onToggleCollectionMembership,
  onUpdateCollectionRole,
  onOpenNewCollection,
  onOpenDesignSync,
  onApplyUpdate,
}: FontInspectorDrawerProps) {
  const [sample, setSample] = useState(
    'Design editorial com ritmo, contraste e precisão tipográfica.'
  );
  const [size, setSize] = useState(44);
  const [weight, setWeight] = useState('400');
  const [tracking, setTracking] = useState(0);
  const [lineHeight, setLineHeight] = useState(1.2);
  const [italic, setItalic] = useState(false);
  const [codeTab, setCodeTab] = useState<CodeTab>('css');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [axisValues, setAxisValues] = useState<Record<string, number>>({});
  const [desktopFiles, setDesktopFiles] = useState<
    Array<{ weight: string; style: string; url: string; format: string }>
  >([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [filesLoadedFor, setFilesLoadedFor] = useState<string | null>(null);

  useEffect(() => {
    if (!font) return;
    loadFontStylesheet(
      font.family,
      font.source,
      font.weights,
      font.stylesheetUrl,
      false,
      font.sourceId
    );
    const defaultW = font.weights.includes('400') ? '400' : font.weights[0] ?? '400';
    setWeight(defaultW);
    const initialAxes: Record<string, number> = {};
    for (const axis of font.axes) {
      initialAxes[axis.tag] = axis.defaultValue;
    }
    setAxisValues(initialAxes);
    setDesktopFiles([]);
    setFilesLoadedFor(null);
  }, [font]);

  useEffect(() => {
    setNotesDraft(savedRecord?.notes ?? '');
  }, [savedRecord?.id, savedRecord?.notes]);

  if (!font) return null;

  const snippets = generateFontSnippets({
    family: font.family,
    source: font.source,
    source_id: font.sourceId,
    category: font.category,
    weights: font.weights,
    stylesheet_url: font.stylesheetUrl,
  });

  const activeSnippet =
    codeTab === 'css'
      ? snippets.cssImport
      : codeTab === 'html'
        ? snippets.htmlLink
        : codeTab === 'nextjs'
          ? snippets.nextjsCode
          : snippets.tailwindCode;

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleFetchDesktopFiles = async () => {
    setLoadingFiles(true);
    try {
      const params = new URLSearchParams({
        family: font.family,
        source: font.source,
        sourceId: font.sourceId,
        weights: font.weights.join(','),
        stylesheetUrl: font.stylesheetUrl,
      });
      const res = await fetch(`/api/fonts/files?${params.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as {
          files: Array<{ weight: string; style: string; url: string; format: string }>;
        };
        setDesktopFiles(data.files ?? []);
        setFilesLoadedFor(font.family);
      }
    } finally {
      setLoadingFiles(false);
    }
  };

  const handleSaveNotes = async () => {
    if (!savedRecord) return;
    setSavingNotes(true);
    try {
      await onUpdateSavedFont(savedRecord.id, { notes: notesDraft.trim() });
    } finally {
      setSavingNotes(false);
    }
  };

  const handleAddTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!savedRecord) return;
    const cleaned = tagInput.trim().toLowerCase().replace(/^#/, '');
    if (!cleaned || savedRecord.tags.includes(cleaned)) {
      setTagInput('');
      return;
    }
    await onUpdateSavedFont(savedRecord.id, {
      tags: [...savedRecord.tags, cleaned],
    });
    setTagInput('');
  };

  const handleRemoveTag = async (tag: string) => {
    if (!savedRecord) return;
    await onUpdateSavedFont(savedRecord.id, {
      tags: savedRecord.tags.filter((t) => t !== tag),
    });
  };

  const fontVariationSettings =
    font.axes.length > 0
      ? font.axes
          .map((axis) => `"${axis.tag}" ${axisValues[axis.tag] ?? axis.defaultValue}`)
          .join(', ')
      : undefined;

  const membershipByCollection = new Map<number, CollectionFontLink>();
  if (savedRecord) {
    for (const link of collectionLinks) {
      if (link.saved_font_id === savedRecord.id) {
        membershipByCollection.set(link.collection_id, link);
      }
    }
  }

  return (
    <div
      className="gf-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="inspector-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="gf-drawer">
        <div className="gf-drawer-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h2
                id="inspector-title"
                style={{
                  fontFamily: 'var(--font-serif), Georgia, serif',
                  fontSize: 30,
                  fontWeight: 400,
                  margin: 0,
                  lineHeight: 1.05,
                }}
              >
                {font.family}
              </h2>
              <span className="gf-badge gf-badge-accent">{getSourceLabel(font.source)}</span>
              <span className="gf-badge">{getCategoryLabel(font.category)}</span>
              {font.isVariable && <span className="gf-badge">Variável</span>}
            </div>
            <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--ink-secondary)' }}>
              {font.designers.length > 0 ? font.designers.join(', ') : getSourceLabel(font.source)} •{' '}
              {font.license}
              {font.lastModified ? ` • Atualizada em ${formatDatePtBr(font.lastModified)}` : ''}
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="gf-switch"
              data-active={savedRecord?.is_active ? 'true' : 'false'}
              onClick={onActivateToggle}
              title={
                savedRecord?.is_active
                  ? 'Ativa nos softwares de design — clique para desativar'
                  : 'Ativar esta fonte nos seus softwares de design'
              }
            >
              <Power size={13} />
              {savedRecord?.is_active ? 'Ativa no software' : 'Ativar no software'}
            </button>

            {savedRecord && (
              <button
                type="button"
                className="gf-icon-btn"
                data-active={savedRecord.is_favorite ? 'true' : 'false'}
                onClick={() =>
                  onUpdateSavedFont(savedRecord.id, { is_favorite: !savedRecord.is_favorite })
                }
                title="Favoritar"
                aria-label="Favoritar"
              >
                <Star size={15} fill={savedRecord.is_favorite ? 'currentColor' : 'none'} />
              </button>
            )}

            <button
              type="button"
              className={`gf-btn gf-btn-sm ${savedRecord ? '' : 'gf-btn-primary'}`}
              onClick={onSaveToggle}
            >
              {savedRecord ? (
                <>
                  <BookmarkCheck size={14} />
                  Guardada
                </>
              ) : (
                <>
                  <Bookmark size={14} />
                  Guardar
                </>
              )}
            </button>

            <button type="button" className="gf-icon-btn" onClick={onClose} aria-label="Fechar">
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="gf-drawer-body">
          {/* Desktop Activation Helper Bar */}
          <div
            style={{
              padding: '12px 16px',
              borderRadius: 10,
              background: savedRecord?.is_active ? 'var(--success-soft)' : 'var(--bg-paper)',
              border: `1px solid ${savedRecord?.is_active ? '#b7dfd1' : 'var(--border-hairline)'}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ fontSize: 13 }}>
              {savedRecord?.is_active ? (
                <span style={{ color: 'var(--success)', fontWeight: 600 }}>
                  Ativa na sua biblioteca de design — disponível nos seus softwares até você desligar.
                </span>
              ) : (
                <span style={{ color: 'var(--ink-secondary)' }}>
                  Quer usar <strong>{font.family}</strong> no Figma, Photoshop ou Illustrator? Ative
                  com um clique ou baixe os arquivos `.ttf`.
                </span>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="gf-btn gf-btn-sm"
                onClick={handleFetchDesktopFiles}
                disabled={loadingFiles}
              >
                <Download size={13} />
                {loadingFiles ? 'Buscando...' : 'Baixar .ttf'}
              </button>
              <button type="button" className="gf-btn gf-btn-sm" onClick={onOpenDesignSync}>
                Conectar Desktop
              </button>
            </div>
          </div>

          {filesLoadedFor === font.family && (
            <div
              style={{
                padding: '12px 14px',
                borderRadius: 10,
                background: 'var(--bg-paper)',
                border: '1px solid var(--border-hairline)',
              }}
            >
              <span className="gf-label" style={{ display: 'block', marginBottom: 8 }}>
                Arquivos desktop disponíveis ({desktopFiles.length})
              </span>
              {desktopFiles.length === 0 ? (
                <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                  Esta fundição não disponibiliza link `.ttf` direto por CSS. Use a página oficial
                  da fundição para download manual.
                </p>
              ) : (
                <div className="gf-chip-row">
                  {desktopFiles.map((file, idx) => (
                    <a
                      key={`${file.url}-${idx}`}
                      href={file.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      download
                      className="gf-btn gf-btn-sm"
                    >
                      <Download size={12} />
                      Peso {file.weight} {file.style === 'italic' ? 'Itálico' : ''} ({file.format})
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}

          {savedRecord?.has_update && onApplyUpdate && (
            <div
              style={{
                padding: '12px 16px',
                borderRadius: 10,
                background: 'var(--warning-soft)',
                border: '1px solid #e9cf9f',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <div>
                <strong style={{ fontSize: 13.5, color: 'var(--warning)' }}>
                  Nova atualização detectada no catálogo
                </strong>
                <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                  Versão salva: {formatDatePtBr(savedRecord.saved_catalog_modified)} → Catálogo
                  atual: {formatDatePtBr(savedRecord.latest_catalog_modified)}
                </p>
              </div>
              <button
                type="button"
                className="gf-btn gf-btn-sm gf-btn-accent"
                onClick={() => onApplyUpdate(savedRecord)}
              >
                <RefreshCw size={13} />
                Atualizar metadados
              </button>
            </div>
          )}

          {/* Live Interactive Tester */}
          <section>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 10,
              }}
            >
              <span className="gf-label">Testador Tipográfico ao Vivo</span>
              {font.foundryUrl && (
                <a
                  href={font.foundryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    fontSize: 12,
                    color: 'var(--accent)',
                    fontWeight: 500,
                  }}
                >
                  Página da fundição <ExternalLink size={12} />
                </a>
              )}
            </div>

            <div
              style={{
                borderRadius: 12,
                border: '1px solid var(--border-hairline)',
                background: darkPreview ? 'var(--specimen-dark-bg)' : 'var(--bg-paper)',
                color: darkPreview ? 'var(--specimen-dark-ink)' : 'var(--ink-primary)',
                padding: 20,
              }}
            >
              <textarea
                aria-label="Texto de teste"
                value={sample}
                onChange={(e) => setSample(e.target.value)}
                rows={2}
                style={{
                  width: '100%',
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  resize: 'vertical',
                  color: 'inherit',
                  fontFamily: `'${font.family}', ${getFallbackStack(font.category)}`,
                  fontSize: `${size}px`,
                  fontWeight: Number(weight) || 400,
                  fontStyle: italic ? 'italic' : 'normal',
                  letterSpacing: `${tracking}em`,
                  lineHeight,
                  fontVariationSettings,
                }}
              />
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                gap: 10,
                marginTop: 12,
              }}
            >
              <div className="gf-range-group" style={{ justifyContent: 'space-between' }}>
                <span>Tam.</span>
                <input
                  type="range"
                  className="gf-range"
                  min={16}
                  max={96}
                  value={size}
                  onChange={(e) => setSize(Number(e.target.value))}
                />
                <span className="gf-card-meta-text">{size}px</span>
              </div>

              <div className="gf-range-group" style={{ justifyContent: 'space-between' }}>
                <span>Tracking</span>
                <input
                  type="range"
                  className="gf-range"
                  min={-0.06}
                  max={0.2}
                  step={0.01}
                  value={tracking}
                  onChange={(e) => setTracking(Number(e.target.value))}
                />
                <span className="gf-card-meta-text">{tracking.toFixed(2)}</span>
              </div>

              <div className="gf-range-group" style={{ justifyContent: 'space-between' }}>
                <span>Altura</span>
                <input
                  type="range"
                  className="gf-range"
                  min={0.95}
                  max={2}
                  step={0.05}
                  value={lineHeight}
                  onChange={(e) => setLineHeight(Number(e.target.value))}
                />
                <span className="gf-card-meta-text">{lineHeight.toFixed(2)}</span>
              </div>
            </div>

            <div className="gf-chip-row" style={{ marginTop: 10 }}>
              {font.weights.map((w) => (
                <button
                  key={w}
                  type="button"
                  className="gf-chip"
                  data-active={weight === w ? 'true' : 'false'}
                  onClick={() => setWeight(w)}
                >
                  {w}
                </button>
              ))}
              <button
                type="button"
                className="gf-chip"
                data-active={italic ? 'true' : 'false'}
                onClick={() => setItalic((v) => !v)}
              >
                Itálico
              </button>
            </div>

            {font.axes.length > 0 && (
              <div
                style={{
                  marginTop: 12,
                  padding: 12,
                  borderRadius: 10,
                  background: 'var(--bg-paper)',
                  border: '1px solid var(--border-hairline)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <span className="gf-label">Eixos Variáveis</span>
                {font.axes.map((axis) => (
                  <div
                    key={axis.tag}
                    style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 12.5 }}
                  >
                    <code style={{ fontFamily: 'var(--font-mono), monospace', width: 42 }}>
                      {axis.tag}
                    </code>
                    <input
                      type="range"
                      style={{ flex: 1, accentColor: 'var(--accent)' }}
                      min={axis.min}
                      max={axis.max}
                      step={axis.max - axis.min > 20 ? 1 : 0.1}
                      value={axisValues[axis.tag] ?? axis.defaultValue}
                      onChange={(e) =>
                        setAxisValues((prev) => ({
                          ...prev,
                          [axis.tag]: Number(e.target.value),
                        }))
                      }
                    />
                    <span className="gf-card-meta-text" style={{ width: 46, textAlign: 'right' }}>
                      {axisValues[axis.tag] ?? axis.defaultValue}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Collections & Notes (when saved) */}
          {savedRecord ? (
            <section
              style={{
                padding: 18,
                borderRadius: 12,
                background: 'var(--bg-paper)',
                border: '1px solid var(--border-hairline)',
                display: 'flex',
                flexDirection: 'column',
                gap: 16,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span className="gf-label">Coleções & Projetos</span>
                <button type="button" className="gf-btn gf-btn-sm" onClick={onOpenNewCollection}>
                  <FolderPlus size={13} />
                  Nova coleção
                </button>
              </div>

              {collections.length === 0 ? (
                <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-secondary)' }}>
                  Você ainda não criou nenhuma coleção. Crie uma coleção para agrupar fontes por
                  projeto.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {collections.map((col) => {
                    const link = membershipByCollection.get(col.id);
                    return (
                      <div
                        key={col.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                          padding: '9px 12px',
                          borderRadius: 8,
                          background: 'var(--bg-surface)',
                          border: `1px solid ${link ? 'var(--ink-primary)' : 'var(--border-hairline)'}`,
                        }}
                      >
                        <label
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 10,
                            cursor: 'pointer',
                            flex: 1,
                            fontSize: 13.5,
                            fontWeight: 500,
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(link)}
                            onChange={() => onToggleCollectionMembership(col.id, savedRecord.id)}
                          />
                          <span className="gf-swatch" style={{ background: col.color, marginTop: 0 }} />
                          <span>{col.name}</span>
                          <span className="gf-badge">{col.project_type}</span>
                        </label>

                        {link && (
                          <select
                            aria-label={`Papel tipográfico em ${col.name}`}
                            className="gf-select"
                            style={{ height: 30, fontSize: 12 }}
                            value={link.role_hint}
                            onChange={(e) => onUpdateCollectionRole(link.id, e.target.value)}
                          >
                            {TYPOGRAPHY_ROLES.map((role) => (
                              <option key={role} value={role}>
                                {role}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Tags */}
              <div className="gf-field">
                <span className="gf-label">Tags</span>
                <div className="gf-chip-row">
                  {savedRecord.tags.map((tag) => (
                    <span key={tag} className="gf-badge" style={{ gap: 6, padding: '4px 8px' }}>
                      #{tag}
                      <button
                        type="button"
                        onClick={() => handleRemoveTag(tag)}
                        aria-label={`Remover tag ${tag}`}
                        style={{
                          border: 'none',
                          background: 'none',
                          padding: 0,
                          display: 'inline-flex',
                          color: 'var(--ink-muted)',
                        }}
                      >
                        <X size={11} />
                      </button>
                    </span>
                  ))}
                </div>
                <form onSubmit={handleAddTag} style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                  <input
                    className="gf-input"
                    style={{ height: 34 }}
                    placeholder="Adicionar tag (ex.: cafeteria, editorial, títulos)..."
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                  />
                  <button type="submit" className="gf-btn gf-btn-sm" style={{ height: 34 }}>
                    <Plus size={13} />
                    Tag
                  </button>
                </form>
              </div>

              {/* Personal notes */}
              <div className="gf-field">
                <label htmlFor="inspector-notes" className="gf-label">
                  Anotações pessoais de uso
                </label>
                <textarea
                  id="inspector-notes"
                  className="gf-textarea"
                  placeholder="Ex.: Excelente contraste em títulos H1 acima de 40px; combina muito bem com Satoshi..."
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="gf-btn gf-btn-sm gf-btn-danger"
                    onClick={onSaveToggle}
                  >
                    <Trash2 size={13} />
                    Remover do acervo
                  </button>
                  <button
                    type="button"
                    className="gf-btn gf-btn-sm gf-btn-primary"
                    onClick={handleSaveNotes}
                    disabled={savingNotes || notesDraft === savedRecord.notes}
                  >
                    {savingNotes ? 'Salvando...' : 'Salvar notas'}
                  </button>
                </div>
              </div>
            </section>
          ) : (
            <div
              style={{
                padding: '14px 16px',
                borderRadius: 10,
                background: 'var(--bg-paper)',
                border: '1px dashed var(--border-strong)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <span style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                Guarde ou ative esta fonte para incluí-la em coleções, criar tags e receber alertas
                de atualização.
              </span>
              <button type="button" className="gf-btn gf-btn-sm gf-btn-primary" onClick={onSaveToggle}>
                <Bookmark size={13} />
                Guardar agora
              </button>
            </div>
          )}

          {/* Code Export Section */}
          <section>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                marginBottom: 10,
                flexWrap: 'wrap',
              }}
            >
              <span className="gf-label">Código pronto para usar em projetos web</span>
              <div className="gf-chip-row">
                {(
                  [
                    ['css', 'CSS @import'],
                    ['html', 'HTML <link>'],
                    ['nextjs', 'Next.js'],
                    ['tailwind', 'Tailwind'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className="gf-chip"
                    data-active={codeTab === key ? 'true' : 'false'}
                    onClick={() => setCodeTab(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ position: 'relative' }}>
              <pre className="gf-code-block">{activeSnippet}</pre>
              <button
                type="button"
                className="gf-btn gf-btn-sm"
                onClick={() => handleCopy(activeSnippet, codeTab)}
                style={{ position: 'absolute', top: 10, right: 10 }}
              >
                {copiedKey === codeTab ? <Check size={13} /> : <Copy size={13} />}
                {copiedKey === codeTab ? 'Copiado!' : 'Copiar'}
              </button>
            </div>
          </section>

          {/* Weight Waterfall & Glyph Specimen */}
          <section>
            <span className="gf-label" style={{ display: 'block', marginBottom: 10 }}>
              Escala de Pesos & Glifos em Português
            </span>
            <div
              style={{
                borderRadius: 12,
                border: '1px solid var(--border-hairline)',
                background: 'var(--bg-paper)',
                padding: 16,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              {font.weights.map((w) => (
                <div
                  key={w}
                  style={{
                    display: 'flex',
                    alignItems: 'baseline',
                    gap: 14,
                    paddingBottom: 8,
                    borderBottom: '1px solid var(--border-hairline)',
                  }}
                >
                  <span className="gf-card-meta-text" style={{ width: 34, flexShrink: 0 }}>
                    {w}
                  </span>
                  <span
                    style={{
                      fontFamily: `'${font.family}', ${getFallbackStack(font.category)}`,
                      fontWeight: Number(w) || 400,
                      fontSize: 22,
                    }}
                  >
                    Atenção aos detalhes tipográficos — 0123456789
                  </span>
                </div>
              ))}
              <div
                style={{
                  fontFamily: `'${font.family}', ${getFallbackStack(font.category)}`,
                  fontSize: 20,
                  lineHeight: 1.5,
                  letterSpacing: '0.04em',
                  paddingTop: 4,
                  color: 'var(--ink-secondary)',
                }}
              >
                ABCDEFGHIJKLMNOPQRSTUVWXYZ
                <br />
                abcdefghijklmnopqrstuvwxyz
                <br />
                0123456789 • ÁÀÂÃÉÊÍÓÔÕÚÇ áàâãéêíóôõúç • &amp;@#%?!
              </div>
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
}
