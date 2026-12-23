'use client';

import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Laptop,
  Power,
  PowerOff,
  Terminal,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  DESIGN_SOFTWARES,
  formatRelativeSeconds,
  getCategoryLabel,
  getSourceLabel,
  isBridgeOnline,
} from '@/lib/font-utils';
import type { BridgeDevice, SavedFont } from '@/types/fonts';

interface DesignSyncModalProps {
  open: boolean;
  isAuthenticated: boolean;
  activeFonts: SavedFont[];
  bridgeDevices: BridgeDevice[];
  onClose: () => void;
  onRequireAuth: (reason: string) => void;
  onDeactivateFont: (font: SavedFont) => Promise<void>;
  onDeactivateAll: () => Promise<void>;
  onInspectSavedFont: (font: SavedFont) => void;
}

export function DesignSyncModal({
  open,
  isAuthenticated,
  activeFonts,
  bridgeDevices,
  onClose,
  onRequireAuth,
  onDeactivateFont,
  onDeactivateAll,
  onInspectSavedFont,
}: DesignSyncModalProps) {
  const [copiedCmd, setCopiedCmd] = useState(false);

  if (!open) return null;

  const latestDevice = bridgeDevices[0] ?? null;
  const online = isBridgeOnline(latestDevice?.last_seen_at);
  const runCommand = 'node guarda-fontes-sync.mjs';

  const handleCopyCommand = async () => {
    try {
      await navigator.clipboard.writeText(runCommand);
      setCopiedCmd(true);
      window.setTimeout(() => setCopiedCmd(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div
      className="gf-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="design-sync-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="gf-drawer">
        <div className="gf-drawer-header">
          <div>
            <p className="gf-hero-eyebrow" style={{ marginBottom: 4 }}>
              Ativação Estilo FontBase / Adobe Fonts
            </p>
            <h2
              id="design-sync-title"
              style={{
                fontFamily: 'var(--font-serif), Georgia, serif',
                fontSize: 29,
                fontWeight: 400,
                margin: 0,
                lineHeight: 1.08,
              }}
            >
              Biblioteca Ativa nos Softwares
            </h2>
          </div>

          <button type="button" className="gf-icon-btn" onClick={onClose} aria-label="Fechar">
            <X size={16} />
          </button>
        </div>

        <div className="gf-drawer-body">
          {!isAuthenticated ? (
            <div className="gf-empty">
              <Laptop size={34} color="var(--accent)" />
              <h3 className="gf-section-title">Conecte sua conta para ativar fontes</h3>
              <p style={{ margin: 0, maxWidth: 420, fontSize: 14, color: 'var(--ink-secondary)' }}>
                Entre na sua conta para ligar e desligar fontes com um clique e sincronizá-las
                automaticamente com Figma, Photoshop, Illustrator, InDesign e Affinity.
              </p>
              <button
                type="button"
                className="gf-btn gf-btn-primary"
                onClick={() => {
                  onClose();
                  onRequireAuth(
                    'Entre ou crie sua conta para ativar fontes diretamente nos seus softwares de design.'
                  );
                }}
              >
                Entrar ou criar conta
              </button>
            </div>
          ) : (
            <>
              {/* Bridge Connection Status Card */}
              <section
                style={{
                  padding: 18,
                  borderRadius: 12,
                  border: `1px solid ${online ? '#b7dfd1' : 'var(--border-hairline)'}`,
                  background: online ? 'var(--success-soft)' : 'var(--bg-paper)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {online ? (
                      <Wifi size={18} color="var(--success)" />
                    ) : (
                      <WifiOff size={18} color="var(--ink-muted)" />
                    )}
                    <div>
                      <strong style={{ fontSize: 14.5 }}>
                        {online
                          ? `Sincronizador conectado (${latestDevice?.device_name})`
                          : 'Sincronizador Desktop desconectado'}
                      </strong>
                      <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginTop: 2 }}>
                        {online
                          ? `Ativo ${formatRelativeSeconds(latestDevice?.last_seen_at)} • ${latestDevice?.synced_count ?? 0} fonte(s) instaladas no sistema`
                          : latestDevice
                            ? `Última conexão: ${latestDevice.device_name} (${formatRelativeSeconds(latestDevice.last_seen_at)})`
                            : 'Baixe o agente leve abaixo para ativar e desativar fontes direto nos seus programas.'}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="gf-chip-row">
                  {DESIGN_SOFTWARES.map((sw) => (
                    <span key={sw} className="gf-badge">
                      {sw}
                    </span>
                  ))}
                </div>
              </section>

              {/* Active Fonts Queue */}
              <section>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 12,
                  }}
                >
                  <div>
                    <span className="gf-label">
                      Fontes Ativas Agora ({activeFonts.length})
                    </span>
                    <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--ink-muted)' }}>
                      Ligue qualquer fonte no catálogo ou acervo para ela aparecer nos seus
                      programas. Desligue quando terminar o projeto.
                    </p>
                  </div>

                  {activeFonts.length > 0 && (
                    <button
                      type="button"
                      className="gf-btn gf-btn-sm gf-btn-danger"
                      onClick={onDeactivateAll}
                    >
                      <PowerOff size={13} />
                      Desativar todas
                    </button>
                  )}
                </div>

                {activeFonts.length === 0 ? (
                  <div
                    style={{
                      padding: 20,
                      borderRadius: 10,
                      border: '1px dashed var(--border-strong)',
                      textAlign: 'center',
                      fontSize: 13.5,
                      color: 'var(--ink-secondary)',
                    }}
                  >
                    Nenhuma fonte ativa no momento. Clique no botão <strong>Ativar</strong> em
                    qualquer fonte do catálogo, acervo ou nichos de projeto.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {activeFonts.map((font) => (
                      <div
                        key={font.id}
                        style={{
                          padding: '12px 14px',
                          borderRadius: 10,
                          background: 'var(--bg-paper)',
                          border: '1px solid var(--border-hairline)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 12,
                        }}
                      >
                        <div
                          style={{ cursor: 'pointer', flex: 1, minWidth: 0 }}
                          onClick={() => {
                            onClose();
                            onInspectSavedFont(font);
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <span
                              style={{
                                width: 8,
                                height: 8,
                                borderRadius: 999,
                                background: 'var(--success)',
                                flexShrink: 0,
                              }}
                            />
                            <strong style={{ fontSize: 14.5 }}>{font.family}</strong>
                            <span className="gf-badge">{getSourceLabel(font.source)}</span>
                            <span className="gf-badge">{getCategoryLabel(font.category)}</span>
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 3 }}>
                            {font.weights.length} peso(s) • Ativa no sistema até você desligar
                          </div>
                        </div>

                        <button
                          type="button"
                          className="gf-switch"
                          data-active="true"
                          onClick={() => onDeactivateFont(font)}
                          title={`Desativar ${font.family}`}
                        >
                          <Power size={13} />
                          Ativa
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Desktop Sync Agent Setup Guide */}
              <section
                style={{
                  padding: 18,
                  borderRadius: 12,
                  background: 'var(--bg-paper)',
                  border: '1px solid var(--border-hairline)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                }}
              >
                <div>
                  <span className="gf-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Terminal size={14} />
                    Como conectar ao seu computador (macOS, Windows ou Linux)
                  </span>
                  <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
                    Como navegadores não podem instalar arquivos diretamente na pasta de fontes do
                    sistema por segurança, o <strong>Sincronizador Guarda-Fontes</strong> faz essa
                    ponte em segundo plano: quando você clica em <strong>Ativar</strong> aqui, ele
                    instala o <code>.ttf</code> na pasta gerenciada do seu computador; quando você
                    clica em <strong>Desativar</strong>, ele remove automaticamente — deixando seu
                    Figma, Photoshop e Illustrator sempre leves.
                  </p>
                </div>

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <a
                    href="/api/bridge/script"
                    download="guarda-fontes-sync.mjs"
                    className="gf-btn gf-btn-primary"
                  >
                    <Download size={14} />
                    Baixar guarda-fontes-sync.mjs
                  </a>
                </div>

                <div>
                  <span className="gf-card-meta-text" style={{ display: 'block', marginBottom: 6 }}>
                    Depois de baixar, execute no terminal na pasta do arquivo (requer Node.js 18+):
                  </span>
                  <div style={{ position: 'relative' }}>
                    <pre className="gf-code-block">{runCommand}</pre>
                    <button
                      type="button"
                      className="gf-btn gf-btn-sm"
                      onClick={handleCopyCommand}
                      style={{ position: 'absolute', top: 8, right: 8 }}
                    >
                      {copiedCmd ? <Check size={12} /> : <Copy size={12} />}
                      {copiedCmd ? 'Copiado!' : 'Copiar'}
                    </button>
                  </div>
                </div>

                <ol
                  style={{
                    margin: 0,
                    paddingLeft: 18,
                    fontSize: 12.5,
                    color: 'var(--ink-secondary)',
                    lineHeight: 1.6,
                  }}
                >
                  <li>Na primeira vez, informe seu e-mail e senha do Guarda-Fontes no terminal.</li>
                  <li>
                    As fontes ativadas vão para a pasta isolada <code>Guarda-Fontes</code> dentro
                    das fontes do seu usuário (nunca mexe nas fontes originais do seu computador).
                  </li>
                  <li>
                    Ligue ou desligue qualquer fonte aqui no site — em até 4 segundos ela entra ou
                    sai dos seus softwares de design!
                  </li>
                </ol>
              </section>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
