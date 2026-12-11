import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** Arquivos de public/ que o app precisa offline (os de build entram sozinhos). */
const PUBLIC_FILES = ['/index.html', '/manifest.webmanifest', '/icon.svg', '/icon-192.png', '/icon-512.png', '/icon-maskable-512.png', '/apple-touch-icon.png'];

/** Gera dist/sw.js com a lista exata de arquivos do build. Só no build: no dev não há service worker. */
function serviceWorker(): Plugin {
  return {
    name: 'planner-sw',
    apply: 'build',
    generateBundle(_opts, bundle) {
      const built = Object.keys(bundle).filter((f) => !f.endsWith('.map') && f !== 'index.html').map((f) => '/' + f);
      const files = [...new Set([...PUBLIC_FILES, ...built])].sort();
      const version = createHash('sha256').update(files.join('\n')).digest('hex').slice(0, 12);
      const src = readFileSync(new URL('./sw/sw.template.js', import.meta.url), 'utf8')
        .replace('__VERSION__', version).replace('__PRECACHE__', JSON.stringify(files, null, 2));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: src });
    },
  };
}

/** Origem do Supabase para a CSP: a do .env (inclui Supabase local em http), senão *.supabase.co. */
function supabaseSources(url: string | undefined): string {
  try {
    if (url) { const u = new URL(url); return `${u.origin} ${u.origin.replace(/^http/, 'ws')}`; }
  } catch { /* URL inválida: usa o padrão */ }
  return 'https://*.supabase.co wss://*.supabase.co';
}

/**
 * Cabeçalhos de segurança do `vite preview` (os mesmos do vercel.json, menos os que só
 * fazem sentido em HTTPS: HSTS e upgrade-insecure-requests). Sem 'unsafe-eval': o pdf.js
 * roda com isEvalSupported: false. Supabase só é liberado em connect-src.
 */
export const csp = (supabase: string) => [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data:",
  `connect-src 'self' ${supabase} https://www.googleapis.com`, // API do Google Agenda
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const securityHeaders = (supabase: string) => ({
  'Content-Security-Policy': csp(supabase),
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
});

// Porta fixa: os dados ficam guardados no navegador para http://localhost:5173.
// Se a porta mudar, o navegador trata como outro site e os dados "somem".
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    plugins: [react(), serviceWorker()],
    server: { port: 5173, strictPort: true, open: true, host: 'localhost' },
    preview: { port: 5173, strictPort: true, open: true, host: 'localhost', headers: securityHeaders(supabaseSources(env.VITE_SUPABASE_URL)) },
  };
});
