import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  // Monorepo: o tracing precisa enxergar a raiz para incluir packages/shared no build standalone.
  outputFileTracingRoot: path.join(here, '../..'),
  poweredByHeader: false,
  // O gerador de PDF carrega fontes do próprio pacote; não pode ser embutido no bundle do servidor.
  serverExternalPackages: ['@react-pdf/renderer', 'pdfkit'],
  reactStrictMode: true,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  webpack: (config) => {
    // @react-pdf/renderer referencia "canvas" (só existe no Node); no navegador não é necessário.
    config.resolve.alias.canvas = false;
    return config;
  },
};

export default nextConfig;
