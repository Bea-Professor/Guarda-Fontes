'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Edit3,
  FolderPlus,
  Moon,
  Plus,
  Sun,
  Trash2,
} from 'lucide-react';
import {
  generateCollectionCssBundle,
  getCategoryLabel,
  getFallbackStack,
  loadFontStylesheet,
  TYPOGRAPHY_ROLES,
} from '@/lib/font-utils';
import type { CollectionFontLink, FontCollection, SavedFont } from '@/types/fonts';

interface CollectionsViewProps {
  isAuthenticated: boolean;
  collections: FontCollection[];
  savedFonts: SavedFont[];
  collectionLinks: CollectionFontLink[];
  onRequireAuth: (reason: string) => void;
  onCreateCollection: () => void;
  onEditCollection: (collection: FontCollection) => void;
  onDeleteCollection: (collection: FontCollection) => Promise<void>;
  onRemoveFontFromCollection: (collectionId: number, savedFontId: number) => Promise<void>;
  onAddFontToCollection: (collectionId: number, savedFontId: number, roleHint?: string) => Promise<void>;
  onUpdateLinkRole: (linkId: number, roleHint: string) => Promise<void>;
  onInspectSavedFont: (font: SavedFont) => void;
}

export function CollectionsView({
  isAuthenticated,
  collections,
  savedFonts,
  collectionLinks,
  onRequireAuth,
  onCreateCollection,
  onEditCollection,
  onDeleteCollection,
  onRemoveFontFromCollection,
  onAddFontToCollection,
  onUpdateLinkRole,
  onInspectSavedFont,
}: CollectionsViewProps) {
  const [selectedId, setSelectedId] = useState<number | null>(collections[0]?.id ?? null);
  const [darkPairing, setDarkPairing] = useState(false);
  const [headingFontId, setHeadingFontId] = useState<number | ''>('');
  const [bodyFontId, setBodyFontId] = useState<number | ''>('');
  const [pairingTitle, setPairingTitle] = useState(
    'A arte de organizar tipografia para projetos memoráveis'
  );
  const [pairingBody, setPairingBody] = useState(
    'Uma boa combinação de fontes cria hierarquia imediata, ritmo confortável de leitura e uma identidade visual consistente em títulos, subtítulos e blocos longos de conteúdo.'
  );
  const [copiedCss, setCopiedCss] = useState(false);
  const [fontToAdd, setFontToAdd] = useState<string>('');

  useEffect(() => {
    if (collections.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !collections.some((c) => c.id === selectedId)) {
      setSelectedId(collections[0].id);
    }
  }, [collections, selectedId]);

  const activeCollection = useMemo(
    () => collections.find((c) => c.id === selectedId) ?? null,
    [collections, selectedId]
  );

  const fontById = useMemo(() => {
    const map = new Map<number, SavedFont>();
    for (const f of savedFonts) map.set(f.id, f);
    return map;
  }, [savedFonts]);

  const activeItems = useMemo(() => {
    if (!activeCollection) return [];
    return collectionLinks
      .filter((l) => l.collection_id === activeCollection.id)
      .map((link) => ({ link, font: fontById.get(link.saved_font_id) }))
      .filter((item): item is { link: CollectionFontLink; font: SavedFont } => Boolean(item.font));
  }, [activeCollection, collectionLinks, fontById]);

  const availableToAdd = useMemo(() => {
    const existingIds = new Set(activeItems.map((i) => i.font.id));
    return savedFonts.filter((f) => !existingIds.has(f.id));
  }, [activeItems, savedFonts]);

  useEffect(() => {
    for (const { font } of activeItems) {
      loadFontStylesheet(font.family, font.source, font.weights, font.stylesheet_url, false);
    }
  }, [activeItems]);

  useEffect(() => {
    if (activeItems.length === 0) {
      setHeadingFontId('');
      setBodyFontId('');
      return;
    }
    const preferredHeading =
      activeItems.find((i) => i.link.role_hint === 'Títulos' || i.link.role_hint === 'Destaque') ??
      activeItems[0];
    const preferredBody =
      activeItems.find((i) => i.link.role_hint === 'Corpo') ??
      activeItems.find((i) => i.font.id !== preferredHeading.font.id) ??
      activeItems[0];

    setHeadingFontId(preferredHeading.font.id);
    setBodyFontId(preferredBody.font.id);
  }, [activeCollection?.id, activeItems.length]);

  const headingFont = headingFontId ? fontById.get(Number(headingFontId)) ?? null : null;
  const bodyFont = bodyFontId ? fontById.get(Number(bodyFontId)) ?? null : null;

  const handleCopyKitCss = async () => {
    if (!activeCollection) return;
    const css = generateCollectionCssBundle(
      activeCollection,
      activeItems.map((i) => ({ font: i.font, role_hint: i.link.role_hint }))
    );
    await navigator.clipboard.writeText(css);
    setCopiedCss(true);
    window.setTimeout(() => setCopiedCss(false), 1800);
  };

  const handleDownloadKitCss = () => {
    if (!activeCollection) return;
    const css = generateCollectionCssBundle(
      activeCollection,
      activeItems.map((i) => ({ font: i.font, role_hint: i.link.role_hint }))
    );
    const blob = new Blob([css], { type: 'text/css;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeCollection.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-tipografia.css`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!isAuthenticated) {
    return (
      <div className="gf-empty">
        <FolderPlus size={36} color="var(--accent)" />
        <h2 className="gf-section-title">Organize coleções para cada projeto</h2>
        <p style={{ maxWidth: 460, margin: 0, color: 'var(--ink-secondary)', fontSize: 14.5 }}>
          Entre na sua conta para criar kits tipográficos por cliente ou projeto, combinar títulos e
          corpo ao vivo e exportar tudo em CSS pronto para produção.
        </p>
        <button
          type="button"
          className="gf-btn gf-btn-primary"
          onClick={() => onRequireAuth('Entre ou crie sua conta para salvar e gerenciar coleções.')}
        >
          Entrar ou criar conta
        </button>
      </div>
    );
  }

  return (
    <div className="gf-collections-layout">
      <aside className="gf-collections-sidebar">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 4,
          }}
        >
          <span className="gf-label">Suas Coleções ({collections.length})</span>
          <button type="button" className="gf-btn gf-btn-sm gf-btn-primary" onClick={onCreateCollection}>
            <Plus size={13} />
            Nova
          </button>
        </div>

        {collections.length === 0 ? (
          <p style={{ margin: '8px 0', fontSize: 13, color: 'var(--ink-secondary)' }}>
            Nenhuma coleção criada ainda. Clique em <strong>Nova</strong> para começar.
          </p>
        ) : (
          collections.map((col) => {
            const count = collectionLinks.filter((l) => l.collection_id === col.id).length;
            return (
              <button
                key={col.id}
                type="button"
                className="gf-collection-item"
                data-active={activeCollection?.id === col.id ? 'true' : 'false'}
                onClick={() => setSelectedId(col.id)}
              >
                <span className="gf-swatch" style={{ background: col.color }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: 600,
                      fontSize: 14,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {col.name}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
                    {col.project_type} • {count} {count === 1 ? 'fonte' : 'fontes'}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </aside>

      <div>
        {!activeCollection ? (
          <div className="gf-empty">
            <FolderPlus size={34} color="var(--ink-muted)" />
            <h2 className="gf-section-title">Crie sua primeira coleção</h2>
            <p style={{ maxWidth: 440, margin: 0, color: 'var(--ink-secondary)', fontSize: 14 }}>
              Agrupe fontes por cliente, estilo editorial ou produto digital para reutilizar sempre
              que iniciar um novo projeto.
            </p>
            <button type="button" className="gf-btn gf-btn-primary" onClick={onCreateCollection}>
              <FolderPlus size={15} />
              Criar primeira coleção
            </button>
          </div>
        ) : (
          <>
            <div
              style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-hairline)',
                borderRadius: 14,
                padding: '20px 22px',
                marginBottom: 20,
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
                    style={{ background: activeCollection.color, width: 14, height: 14, marginTop: 0 }}
                  />
                  <h2 className="gf-section-title">{activeCollection.name}</h2>
                  <span className="gf-badge">{activeCollection.project_type}</span>
                </div>
                {activeCollection.description && (
                  <p style={{ margin: '8px 0 0', color: 'var(--ink-secondary)', fontSize: 14 }}>
                    {activeCollection.description}
                  </p>
                )}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {activeItems.length > 0 && (
                  <>
                    <button type="button" className="gf-btn gf-btn-sm" onClick={handleCopyKitCss}>
                      {copiedCss ? <Check size={13} /> : <Copy size={13} />}
                      {copiedCss ? 'Kit CSS copiado!' : 'Copiar Kit CSS'}
                    </button>
                    <button
                      type="button"
                      className="gf-btn gf-btn-sm"
                      onClick={handleDownloadKitCss}
                    >
                      <Download size={13} />
                      Baixar .css
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className="gf-btn gf-btn-sm"
                  onClick={() => onEditCollection(activeCollection)}
                >
                  <Edit3 size={13} />
                  Editar
                </button>
                <button
                  type="button"
                  className="gf-btn gf-btn-sm gf-btn-danger"
                  onClick={() => onDeleteCollection(activeCollection)}
                >
                  <Trash2 size={13} />
                  Excluir
                </button>
              </div>
            </div>

            {/* Live Font Pairing Workbench */}
            {activeItems.length > 0 && (
              <div className="gf-pairing-stage">
                <div className="gf-pairing-bar">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <span className="gf-label">Prévia de Combinação</span>
                    <select
                      aria-label="Fonte para título"
                      className="gf-select"
                      style={{ height: 32, fontSize: 12.5 }}
                      value={headingFontId}
                      onChange={(e) => setHeadingFontId(Number(e.target.value))}
                    >
                      {activeItems.map(({ font }) => (
                        <option key={font.id} value={font.id}>
                          Título: {font.family}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Fonte para corpo"
                      className="gf-select"
                      style={{ height: 32, fontSize: 12.5 }}
                      value={bodyFontId}
                      onChange={(e) => setBodyFontId(Number(e.target.value))}
                    >
                      {activeItems.map(({ font }) => (
                        <option key={font.id} value={font.id}>
                          Corpo: {font.family}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    className="gf-btn gf-btn-sm"
                    onClick={() => setDarkPairing((v) => !v)}
                  >
                    {darkPairing ? <Sun size={13} /> : <Moon size={13} />}
                    {darkPairing ? 'Fundo claro' : 'Fundo escuro'}
                  </button>
                </div>

                <div className="gf-pairing-canvas" data-dark={darkPairing ? 'true' : 'false'}>
                  <div
                    contentEditable
                    suppressContentEditableWarning
                    onBlur={(e) => setPairingTitle(e.currentTarget.textContent ?? pairingTitle)}
                    style={{
                      fontFamily: headingFont
                        ? `'${headingFont.family}', ${getFallbackStack(headingFont.category)}`
                        : 'inherit',
                      fontSize: 'clamp(28px, 3.5vw, 44px)',
                      lineHeight: 1.12,
                      letterSpacing: '-0.02em',
                      marginBottom: 14,
                      outline: 'none',
                    }}
                  >
                    {pairingTitle}
                  </div>
                  <div
                    contentEditable
                    suppressContentEditableWarning
                    onBlur={(e) => setPairingBody(e.currentTarget.textContent ?? pairingBody)}
                    style={{
                      fontFamily: bodyFont
                        ? `'${bodyFont.family}', ${getFallbackStack(bodyFont.category)}`
                        : 'inherit',
                      fontSize: 17,
                      lineHeight: 1.65,
                      maxWidth: 680,
                      opacity: 0.86,
                      outline: 'none',
                    }}
                  >
                    {pairingBody}
                  </div>
                </div>
              </div>
            )}

            {/* Quick Add Saved Font into this Collection */}
            {availableToAdd.length > 0 && (
              <div
                style={{
                  display: 'flex',
                  gap: 10,
                  marginBottom: 16,
                  flexWrap: 'wrap',
                  alignItems: 'center',
                }}
              >
                <select
                  aria-label="Adicionar fonte do acervo à coleção"
                  className="gf-select"
                  style={{ flex: 1, minWidth: 220 }}
                  value={fontToAdd}
                  onChange={(e) => setFontToAdd(e.target.value)}
                >
                  <option value="">Adicionar uma fonte do seu acervo a esta coleção...</option>
                  {availableToAdd.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.family} ({getCategoryLabel(f.category)})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="gf-btn gf-btn-primary"
                  disabled={!fontToAdd}
                  onClick={async () => {
                    if (!fontToAdd) return;
                    await onAddFontToCollection(activeCollection.id, Number(fontToAdd), 'Geral');
                    setFontToAdd('');
                  }}
                >
                  <Plus size={14} />
                  Adicionar
                </button>
              </div>
            )}

            {/* Collection Fonts List */}
            {activeItems.length === 0 ? (
              <div className="gf-empty">
                <p style={{ margin: 0, color: 'var(--ink-secondary)', fontSize: 14 }}>
                  Esta coleção ainda está vazia. Guarde fontes do catálogo e adicione-as aqui pelo
                  seletor acima ou pelo Inspetor de Fonte.
                </p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {activeItems.map(({ link, font }) => (
                  <div
                    key={link.id}
                    style={{
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-hairline)',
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
                      style={{ flex: 1, minWidth: 220, cursor: 'pointer' }}
                      onClick={() => onInspectSavedFont(font)}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                        <strong>{font.family}</strong>
                        <span className="gf-badge">{getCategoryLabel(font.category)}</span>
                        {font.is_variable && <span className="gf-badge">Variável</span>}
                      </div>
                      <div
                        style={{
                          fontFamily: `'${font.family}', ${getFallbackStack(font.category)}`,
                          fontSize: 28,
                          lineHeight: 1.2,
                        }}
                      >
                        AaBbCc — Tipografia pronta para seu próximo projeto
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <select
                        aria-label={`Papel tipográfico de ${font.family}`}
                        className="gf-select"
                        style={{ height: 32, fontSize: 12.5 }}
                        value={link.role_hint}
                        onChange={(e) => onUpdateLinkRole(link.id, e.target.value)}
                      >
                        {TYPOGRAPHY_ROLES.map((role) => (
                          <option key={role} value={role}>
                            Papel: {role}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        className="gf-btn gf-btn-sm"
                        onClick={() => onInspectSavedFont(font)}
                      >
                        Código
                      </button>

                      <button
                        type="button"
                        className="gf-icon-btn"
                        title="Remover desta coleção"
                        aria-label={`Remover ${font.family} desta coleção`}
                        onClick={() => onRemoveFontFromCollection(activeCollection.id, font.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
