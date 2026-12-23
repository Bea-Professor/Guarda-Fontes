'use client';

import { useState } from 'react';
import { Lock, Mail, Sparkles, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (message: string) => void;
  reason?: string;
}

type AuthMode = 'login' | 'signup' | 'magic';

export function AuthModal({ open, onClose, onSuccess, reason }: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMsg('Informe um e-mail válido.');
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();

      if (mode === 'magic') {
        const redirectTo = `${window.location.origin}/auth/callback`;
        const { error } = await supabase.auth.signInWithOtp({
          email: trimmedEmail,
          options: { emailRedirectTo: redirectTo },
        });
        if (error) throw error;
        setInfoMsg(
          'Enviamos um link de acesso para o seu e-mail. Abra sua caixa de entrada para entrar automaticamente.'
        );
        return;
      }

      if (password.length < 6) {
        setErrorMsg('A senha precisa ter pelo menos 6 caracteres.');
        return;
      }

      if (mode === 'signup') {
        const redirectTo = `${window.location.origin}/auth/callback`;
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: { emailRedirectTo: redirectTo },
        });
        if (error) throw error;

        if (data.session) {
          onSuccess('Conta criada e sincronizada com sucesso!');
          onClose();
        } else {
          setInfoMsg(
            'Conta criada! Verifique seu e-mail para confirmar o cadastro e depois clique em Entrar.'
          );
          setMode('login');
        }
        return;
      }

      const { error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });
      if (error) throw error;
      onSuccess('Bem-vinda de volta ao Guarda-Fontes!');
      onClose();
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Não foi possível autenticar.';
      if (/invalid login credentials/i.test(raw)) {
        setErrorMsg('E-mail ou senha incorretos.');
      } else if (/email not confirmed/i.test(raw)) {
        setErrorMsg('Confirme seu e-mail na caixa de entrada antes de entrar.');
      } else if (/already registered/i.test(raw)) {
        setErrorMsg('Este e-mail já possui conta. Tente entrar ou usar o link mágico.');
      } else {
        setErrorMsg(raw);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="gf-backdrop gf-backdrop-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="gf-modal">
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <div>
            <p className="gf-hero-eyebrow" style={{ marginBottom: 4 }}>
              Acervo sincronizado na nuvem
            </p>
            <h2
              id="auth-modal-title"
              style={{
                fontFamily: 'var(--font-serif), Georgia, serif',
                fontSize: 30,
                fontWeight: 400,
                margin: 0,
                lineHeight: 1.1,
              }}
            >
              {mode === 'login'
                ? 'Entrar no Guarda-Fontes'
                : mode === 'signup'
                  ? 'Criar sua conta'
                  : 'Entrar com link mágico'}
            </h2>
          </div>

          <button
            type="button"
            className="gf-icon-btn"
            onClick={onClose}
            aria-label="Fechar"
          >
            <X size={16} />
          </button>
        </div>

        {reason && (
          <p
            style={{
              margin: '0 0 16px',
              padding: '10px 12px',
              borderRadius: 8,
              background: 'var(--bg-paper)',
              border: '1px solid var(--border-hairline)',
              fontSize: 13,
              color: 'var(--ink-secondary)',
            }}
          >
            {reason}
          </p>
        )}

        <div className="gf-nav" style={{ marginBottom: 18, width: '100%' }}>
          <button
            type="button"
            className="gf-nav-btn"
            style={{ flex: 1, justifyContent: 'center' }}
            data-active={mode === 'login'}
            onClick={() => {
              setMode('login');
              setErrorMsg(null);
              setInfoMsg(null);
            }}
          >
            Entrar
          </button>
          <button
            type="button"
            className="gf-nav-btn"
            style={{ flex: 1, justifyContent: 'center' }}
            data-active={mode === 'signup'}
            onClick={() => {
              setMode('signup');
              setErrorMsg(null);
              setInfoMsg(null);
            }}
          >
            Criar conta
          </button>
          <button
            type="button"
            className="gf-nav-btn"
            style={{ flex: 1, justifyContent: 'center' }}
            data-active={mode === 'magic'}
            onClick={() => {
              setMode('magic');
              setErrorMsg(null);
              setInfoMsg(null);
            }}
          >
            Link mágico
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="gf-field">
            <label htmlFor="auth-email" className="gf-label">
              E-mail
            </label>
            <div className="gf-input-wrap">
              <Mail size={15} className="gf-input-icon" />
              <input
                id="auth-email"
                type="email"
                className="gf-input gf-input-with-icon"
                placeholder="voce@exemplo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>
          </div>

          {mode !== 'magic' && (
            <div className="gf-field">
              <label htmlFor="auth-password" className="gf-label">
                Senha
              </label>
              <div className="gf-input-wrap">
                <Lock size={15} className="gf-input-icon" />
                <input
                  id="auth-password"
                  type="password"
                  className="gf-input gf-input-with-icon"
                  placeholder="Mínimo de 6 caracteres"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                />
              </div>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              style={{
                padding: '10px 12px',
                borderRadius: 8,
                background: 'var(--danger-soft)',
                color: 'var(--danger)',
                fontSize: 13,
              }}
            >
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div
              role="status"
              style={{
                padding: '10px 12px',
                borderRadius: 8,
                background: 'var(--success-soft)',
                color: 'var(--success)',
                fontSize: 13,
              }}
            >
              {infoMsg}
            </div>
          )}

          <button
            type="submit"
            className="gf-btn gf-btn-primary"
            style={{ height: 42, marginTop: 4 }}
            disabled={loading}
          >
            {mode === 'magic' && <Sparkles size={15} />}
            {loading
              ? 'Processando...'
              : mode === 'login'
                ? 'Entrar no acervo'
                : mode === 'signup'
                  ? 'Criar conta gratuita'
                  : 'Enviar link por e-mail'}
          </button>
        </form>
      </div>
    </div>
  );
}
