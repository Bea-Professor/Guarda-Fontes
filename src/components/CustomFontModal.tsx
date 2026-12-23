'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { CATEGORY_OPTIONS, getCategoryLabel } from '@/lib/font-utils';

interface CustomFontModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    family: string;
    category: string;
    designers: string[];
    weights: string[];
    stylesheet_url: string;
    foundry_url: string;
    license: string;
    notes: string;
    tags: string[];
  }) => Promise<void>;
}

export function CustomFontModal({ open, onClose, onSubmit }: CustomFontModalProps) {
  const [family, setFamily] = useState('');
  const [category, setCategory] = useState('Sans Serif');
  const [designer, setDesigner] = useState('');
  const [weightsInput, setWeightsInput] = useState('400, 500, 700');
  const [stylesheetUrl, setStylesheetUrl] = useState('');
  const [foundryUrl, setFoundryUrl] = useState('');
  const [license, setLicense] = useState('Comercial / Licença própria');
  const [tagsInput, setTagsInput] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!family.trim()) return;
    setSubmitting(true);
    try {
      const weights = weightsInput
        .split(',')
        .map((w) => w.trim().replace(/[^0-9]/g, ''))
        .filter((w) => /^\d{3}$/.test(w));

      const tags = tagsInput
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean);

      await onSubmit({
        family: family.trim(),
        category,
        designers: designer.trim() ? [designer.trim()] : [],
        weights: weights.length > 0 ? weights : ['400'],
        stylesheet_url: stylesheetUrl.trim(),
        foundry_url: foundryUrl.trim(),
        license: license.trim() || 'Personalizada',
        notes: notes.trim(),
        tags,
      });

      setFamily('');
      setDesigner('');
      setStylesheetUrl('');
      setFoundryUrl('');
      setTagsInput('');
      setNotes('');
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="gf-backdrop gf-backdrop-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-font-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="gf-modal" style={{ width: 'min(560px, 100%)' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 16,
          }}
        >
          <div>
            <p className="gf-hero-eyebrow" style={{ marginBottom: 3 }}>
              Fundições externas & arquivos próprios
            </p>
            <h2
              id="custom-font-title"
              style={{
                fontFamily: 'var(--font-serif), Georgia, serif',
                fontSize: 28,
                fontWeight: 400,
                margin: 0,
              }}
            >
              Cadastrar fonte personalizada
            </h2>
          </div>
          <button type="button" className="gf-icon-btn" onClick={onClose} aria-label="Fechar">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 160px', gap: 12 }}>
            <div className="gf-field">
              <label htmlFor="cf-family" className="gf-label">
                Nome da família *
              </label>
              <input
                id="cf-family"
                className="gf-input"
                placeholder="Ex.: Satoshi, Clash Display, Neue Haas..."
                maxLength={120}
                value={family}
                onChange={(e) => setFamily(e.target.value)}
                required
              />
            </div>

            <div className="gf-field">
              <label htmlFor="cf-category" className="gf-label">
                Categoria
              </label>
              <select
                id="cf-category"
                className="gf-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {CATEGORY_OPTIONS.filter((c) => c !== 'Todas').map((cat) => (
                  <option key={cat} value={cat}>
                    {getCategoryLabel(cat)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="gf-field">
              <label htmlFor="cf-designer" className="gf-label">
                Designer / Fundição
              </label>
              <input
                id="cf-designer"
                className="gf-input"
                placeholder="Ex.: Indian Type Foundry"
                value={designer}
                onChange={(e) => setDesigner(e.target.value)}
              />
            </div>

            <div className="gf-field">
              <label htmlFor="cf-weights" className="gf-label">
                Pesos disponíveis
              </label>
              <input
                id="cf-weights"
                className="gf-input"
                placeholder="300, 400, 500, 700"
                value={weightsInput}
                onChange={(e) => setWeightsInput(e.target.value)}
              />
            </div>
          </div>

          <div className="gf-field">
            <label htmlFor="cf-css" className="gf-label">
              URL do CSS da fonte (opcional — ativa prévia ao vivo)
            </label>
            <input
              id="cf-css"
              type="url"
              className="gf-input"
              placeholder="https://api.fontshare.com/v2/css?f[]=satoshi@400,500,700&display=swap"
              value={stylesheetUrl}
              onChange={(e) => setStylesheetUrl(e.target.value)}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="gf-field">
              <label htmlFor="cf-foundry" className="gf-label">
                Link da fundição / download
              </label>
              <input
                id="cf-foundry"
                type="url"
                className="gf-input"
                placeholder="https://www.fontshare.com/fonts/satoshi"
                value={foundryUrl}
                onChange={(e) => setFoundryUrl(e.target.value)}
              />
            </div>

            <div className="gf-field">
              <label htmlFor="cf-license" className="gf-label">
                Licença
              </label>
              <input
                id="cf-license"
                className="gf-input"
                placeholder="Gratuita comercial, OFL, Paga..."
                value={license}
                onChange={(e) => setLicense(e.target.value)}
              />
            </div>
          </div>

          <div className="gf-field">
            <label htmlFor="cf-tags" className="gf-label">
              Tags (separadas por vírgula)
            </label>
            <input
              id="cf-tags"
              className="gf-input"
              placeholder="moderna, tech, hero, minimalista"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
            />
          </div>

          <div className="gf-field">
            <label htmlFor="cf-notes" className="gf-label">
              Notas de uso
            </label>
            <textarea
              id="cf-notes"
              className="gf-textarea"
              placeholder="Quando usar, combinações que funcionam bem, observações de licença..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
            <button type="button" className="gf-btn" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="gf-btn gf-btn-primary" disabled={submitting}>
              {submitting ? 'Guardando...' : 'Adicionar ao acervo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
