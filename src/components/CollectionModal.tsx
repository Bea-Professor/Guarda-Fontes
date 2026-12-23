'use client';

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { COLLECTION_SWATCHES, PROJECT_TYPES } from '@/lib/font-utils';
import type { FontCollection } from '@/types/fonts';

interface CollectionModalProps {
  open: boolean;
  editing: FontCollection | null;
  onClose: () => void;
  onSubmit: (payload: {
    name: string;
    description: string;
    color: string;
    project_type: string;
  }) => Promise<void>;
}

export function CollectionModal({
  open,
  editing,
  onClose,
  onSubmit,
}: CollectionModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState<string>(COLLECTION_SWATCHES[0]);
  const [projectType, setProjectType] = useState<string>(PROJECT_TYPES[0]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (editing) {
      setName(editing.name);
      setDescription(editing.description);
      setColor(editing.color);
      setProjectType(editing.project_type);
    } else {
      setName('');
      setDescription('');
      setColor(COLLECTION_SWATCHES[0]);
      setProjectType(PROJECT_TYPES[0]);
    }
  }, [editing, open]);

  if (!open) return null;

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      await onSubmit({
        name: name.trim(),
        description: description.trim(),
        color,
        project_type: projectType,
      });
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
      aria-labelledby="collection-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="gf-modal">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 18,
          }}
        >
          <h2
            id="collection-modal-title"
            style={{
              fontFamily: 'var(--font-serif), Georgia, serif',
              fontSize: 28,
              fontWeight: 400,
              margin: 0,
            }}
          >
            {editing ? 'Editar coleção' : 'Nova coleção de fontes'}
          </h2>
          <button type="button" className="gf-icon-btn" onClick={onClose} aria-label="Fechar">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="gf-field">
            <label htmlFor="col-name" className="gf-label">
              Nome da coleção *
            </label>
            <input
              id="col-name"
              className="gf-input"
              placeholder="Ex.: Identidade Editorial 2026, Landing SaaS..."
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="gf-field">
            <label htmlFor="col-type" className="gf-label">
              Tipo de projeto
            </label>
            <select
              id="col-type"
              className="gf-select"
              value={projectType}
              onChange={(e) => setProjectType(e.target.value)}
            >
              {PROJECT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          <div className="gf-field">
            <span className="gf-label">Cor de identificação</span>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {COLLECTION_SWATCHES.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setColor(swatch)}
                  aria-label={`Cor ${swatch}`}
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 999,
                    background: swatch,
                    border:
                      color === swatch ? '3px solid var(--ink-primary)' : '2px solid transparent',
                    outline: color === swatch ? '2px solid var(--bg-surface)' : 'none',
                    outlineOffset: -4,
                  }}
                />
              ))}
            </div>
          </div>

          <div className="gf-field">
            <label htmlFor="col-desc" className="gf-label">
              Notas do projeto (opcional)
            </label>
            <textarea
              id="col-desc"
              className="gf-textarea"
              maxLength={400}
              placeholder="Direção criativa, tom de voz ou onde esta paleta tipográfica será usada..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
            <button type="button" className="gf-btn" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="gf-btn gf-btn-primary" disabled={submitting}>
              {submitting ? 'Salvando...' : editing ? 'Salvar alterações' : 'Criar coleção'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
