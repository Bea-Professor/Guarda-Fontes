import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';

  const script = `#!/usr/bin/env node
/**
 * Guarda-Fontes Desktop Sync Agent
 * --------------------------------
 * Ativa e desativa fontes automaticamente no seu computador (macOS, Windows e Linux)
 * conforme voce liga ou desliga cada fonte no app web Guarda-Fontes.
 *
 * Softwares compativeis: Figma Desktop, Photoshop, Illustrator, InDesign, Affinity,
 * Canva Desktop, Keynote, Word e qualquer aplicativo que usa fontes do sistema.
 *
 * Requisitos: Node.js 18+ (nenhum pacote extra necessario).
 * Como rodar: node guarda-fontes-sync.mjs
 * Trocar de conta: node guarda-fontes-sync.mjs --logout
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import readline from 'node:readline/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const SUPABASE_URL = ${JSON.stringify(supabaseUrl)};
const SUPABASE_KEY = ${JSON.stringify(supabaseKey)};
const POLL_INTERVAL_MS = 4000;

const CONFIG_DIR = path.join(os.homedir(), '.guarda-fontes');
const SESSION_FILE = path.join(CONFIG_DIR, 'session.json');
const MANIFEST_FILE = path.join(CONFIG_DIR, 'manifest.json');

function getFontsDir() {
  const platform = os.platform();
  if (platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Fonts', 'Guarda-Fontes');
  }
  if (platform === 'win32') {
    const localAppData =
      process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
    return path.join(localAppData, 'Microsoft', 'Windows', 'Fonts', 'Guarda-Fontes');
  }
  return path.join(os.homedir(), '.local', 'share', 'fonts', 'Guarda-Fontes');
}

function slugify(text) {
  return String(text || 'font')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

async function readJson(file, fallback) {
  try {
    const raw = await fs.readFile(file, 'utf8');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

async function writeJson(file, data, mode = 0o600) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(data, null, 2), { mode });
}

async function signInInteractive() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  console.log('\\n=== Guarda-Fontes — Conectar Softwares de Design ===');
  console.log('Entre com o mesmo e-mail e senha da sua conta no Guarda-Fontes.\\n');
  const email = (await rl.question('E-mail: ')).trim();
  const password = await rl.question('Senha: ');
  rl.close();

  const res = await fetch(\`\${SUPABASE_URL}/auth/v1/token?grant_type=password\`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password }),
  });

  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.msg || 'Falha ao autenticar.');
  }

  const session = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Math.floor(Date.now() / 1000) + Number(data.expires_in || 3600),
    user_id: data.user?.id,
    email: data.user?.email || email,
  };
  await writeJson(SESSION_FILE, session, 0o600);
  console.log(\`\\nConectado como \${session.email}!\\n\`);
  return session;
}

async function ensureValidSession(session) {
  const nowSec = Math.floor(Date.now() / 1000);
  if (session.expires_at && session.expires_at - nowSec > 90) {
    return session;
  }
  const res = await fetch(\`\${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token\`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ refresh_token: session.refresh_token }),
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) {
    return signInInteractive();
  }
  const updated = {
    access_token: data.access_token,
    refresh_token: data.refresh_token || session.refresh_token,
    expires_at: Math.floor(Date.now() / 1000) + Number(data.expires_in || 3600),
    user_id: data.user?.id || session.user_id,
    email: data.user?.email || session.email,
  };
  await writeJson(SESSION_FILE, updated, 0o600);
  return updated;
}

async function resolveDownloadableFontUrls(font) {
  const cssUrl =
    font.source === 'google'
      ? \`https://fonts.googleapis.com/css2?family=\${encodeURIComponent(font.family).replace(/%20/g, '+')}:wght@\${(font.weights?.length ? font.weights : ['400', '700']).join(';')}&display=swap\`
      : font.stylesheet_url;

  if (!cssUrl) return [];

  // Legacy User-Agent makes Google Fonts return .ttf URLs compatible with desktop OSes
  const res = await fetch(cssUrl, {
    headers: { 'User-Agent': 'GuardaFontesDesktop/1.0' },
  });
  if (!res.ok) return [];
  const css = await res.text();

  const matches = [...css.matchAll(/url\\((['"]?)([^)'"\\s]+)\\1\\)/g)];
  const urls = [];
  const seen = new Set();

  for (const m of matches) {
    let rawUrl = m[2];
    if (rawUrl.startsWith('//')) rawUrl = 'https:' + rawUrl;
    else if (rawUrl.startsWith('./') || rawUrl.startsWith('../')) {
      rawUrl = new URL(rawUrl, cssUrl).toString();
    }
    if (/\\.(ttf|otf)(\\?.*)?$/i.test(rawUrl) && !seen.has(rawUrl)) {
      seen.add(rawUrl);
      urls.push(rawUrl);
    }
  }
  return urls;
}

async function notifyOsFontsChanged(addedFiles = [], removedFiles = []) {
  const platform = os.platform();

  if (platform === 'linux') {
    try {
      await execFileAsync('fc-cache', ['-f', getFontsDir()]);
    } catch {
      // fc-cache optional
    }
    return;
  }

  if (platform === 'win32') {
    const regKey = 'HKCU\\\\Software\\\\Microsoft\\\\Windows NT\\\\CurrentVersion\\\\Fonts';
    for (const filePath of addedFiles) {
      const name = path.basename(filePath, path.extname(filePath)) + ' (TrueType)';
      try {
        await execFileAsync('reg', ['add', regKey, '/v', name, '/t', 'REG_SZ', '/d', filePath, '/f']);
      } catch {
        // Ignore registry errors on restricted systems
      }
    }
    for (const filePath of removedFiles) {
      const name = path.basename(filePath, path.extname(filePath)) + ' (TrueType)';
      try {
        await execFileAsync('reg', ['delete', regKey, '/v', name, '/f']);
      } catch {
        // Ignore if not present
      }
    }
    try {
      const psScript = \`
        Add-Type -TypeDefinition @"
        using System;
        using System.Runtime.InteropServices;
        public class FontNotify {
          [DllImport("gdi32.dll", CharSet=CharSet.Unicode)] public static extern int AddFontResourceW(string lpFileName);
          [DllImport("gdi32.dll", CharSet=CharSet.Unicode)] public static extern int RemoveFontResourceW(string lpFileName);
          [DllImport("user32.dll")] public static extern IntPtr SendMessageTimeout(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam, uint fuFlags, uint uTimeout, out IntPtr lpdwResult);
        }
"@
        \${addedFiles.map((f) => \`[FontNotify]::AddFontResourceW('\${f.replace(/'/g, "''")}') | Out-Null\`).join('; ')}
        \${removedFiles.map((f) => \`[FontNotify]::RemoveFontResourceW('\${f.replace(/'/g, "''")}') | Out-Null\`).join('; ')}
        $r = [IntPtr]::Zero
        [FontNotify]::SendMessageTimeout([IntPtr]0xffff, 0x001D, [IntPtr]::Zero, [IntPtr]::Zero, 2, 1000, [ref]$r) | Out-Null
      \`;
      await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psScript]);
    } catch {
      // Best-effort live Windows font notification
    }
  }
}

async function activateFont(font, fontsDir) {
  const urls = await resolveDownloadableFontUrls(font);
  if (urls.length === 0) {
    console.log(\`[aviso] "\${font.family}" nao possui arquivo .ttf/.otf direto disponivel.\`);
    return [];
  }

  await fs.mkdir(fontsDir, { recursive: true });
  const installed = [];
  const baseSlug = slugify(font.family);

  for (let i = 0; i < urls.length; i += 1) {
    const url = urls[i];
    const ext = /\\.otf(\\?|$)/i.test(url) ? '.otf' : '.ttf';
    const fileName = \`\${baseSlug}-\${i + 1}\${ext}\`;
    const dest = path.join(fontsDir, fileName);

    const res = await fetch(url);
    if (!res.ok) continue;
    const buf = Buffer.from(await res.arrayBuffer());
    await fs.writeFile(dest, buf);
    installed.push(dest);
  }

  if (installed.length > 0) {
    await notifyOsFontsChanged(installed, []);
    console.log(\`[+] Ativada no sistema: \${font.family} (\${installed.length} arquivo(s))\`);
  }
  return installed;
}

async function deactivateFont(family, files) {
  const removed = [];
  for (const filePath of files) {
    try {
      await fs.unlink(filePath);
      removed.push(filePath);
    } catch {
      // Already removed
    }
  }
  if (removed.length > 0) {
    await notifyOsFontsChanged([], removed);
    console.log(\`[-] Desativada do sistema: \${family}\`);
  }
}

async function sendHeartbeat(session, syncedCount) {
  const deviceKey = slugify(\`\${os.hostname()}-\${os.platform()}\`).slice(0, 70);
  await fetch(\`\${SUPABASE_URL}/rest/v1/bridge_devices?on_conflict=user_id,device_key\`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: \`Bearer \${session.access_token}\`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates',
    },
    body: JSON.stringify({
      user_id: session.user_id,
      device_key: deviceKey,
      device_name: os.hostname(),
      platform: os.platform(),
      synced_count: syncedCount,
      last_seen_at: new Date().toISOString(),
    }),
  });
}

async function main() {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    console.error('Configuracao do Supabase ausente no script.');
    process.exit(1);
  }

  if (process.argv.includes('--logout')) {
    await fs.rm(SESSION_FILE, { force: true });
    console.log('Sessao local removida.');
  }

  let session = await readJson(SESSION_FILE, null);
  if (!session || !session.refresh_token) {
    session = await signInInteractive();
  }

  const fontsDir = getFontsDir();
  await fs.mkdir(fontsDir, { recursive: true });
  let manifest = await readJson(MANIFEST_FILE, {});

  console.log(\`Pasta gerenciada: \${fontsDir}\`);
  console.log('Sincronizando fontes ativas a cada 4 segundos... (Ctrl+C para encerrar)\\n');

  const tick = async () => {
    try {
      session = await ensureValidSession(session);
      const url = \`\${SUPABASE_URL}/rest/v1/saved_fonts?user_id=eq.\${session.user_id}&is_active=eq.true&select=id,family,source,source_id,weights,stylesheet_url\`;
      const res = await fetch(url, {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: \`Bearer \${session.access_token}\`,
        },
      });
      if (!res.ok) throw new Error(\`HTTP \${res.status}\`);
      const activeFonts = await res.json();
      const activeKeys = new Set(activeFonts.map((f) => f.family));

      // Activate newly enabled fonts
      for (const font of activeFonts) {
        if (!manifest[font.family]) {
          const files = await activateFont(font, fontsDir);
          if (files.length > 0) {
            manifest[font.family] = files;
            await writeJson(MANIFEST_FILE, manifest, 0o644);
          }
        }
      }

      // Deactivate fonts turned OFF in the web app
      for (const [family, files] of Object.entries(manifest)) {
        if (!activeKeys.has(family)) {
          await deactivateFont(family, files);
          delete manifest[family];
          await writeJson(MANIFEST_FILE, manifest, 0o644);
        }
      }

      await sendHeartbeat(session, Object.keys(manifest).length);
    } catch (err) {
      console.error('[erro de sincronizacao]', err.message);
    }
  };

  await tick();
  setInterval(tick, POLL_INTERVAL_MS);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
`;

  return new NextResponse(script, {
    status: 200,
    headers: {
      'Content-Type': 'text/javascript; charset=utf-8',
      'Content-Disposition': 'attachment; filename="guarda-fontes-sync.mjs"',
      'Cache-Control': 'no-store',
    },
  });
}
