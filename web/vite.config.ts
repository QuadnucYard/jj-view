/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import * as fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig, type Plugin } from 'vite';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(currentDir, '..');
const stubsDir = path.resolve(currentDir, 'src/stubs');

const backendPort = process.env.JJ_VIEW_BACKEND_PORT || '8080';

const browserShimsVitePlugin: Plugin = {
    name: 'browser-shims-vite',
    enforce: 'pre',
    resolveId(id) {
        if (id.startsWith('@parcel/watcher')) {
            return path.join(stubsDir, 'parcel-watcher.ts');
        }
        if (id.includes('node-host-system')) {
            return path.join(stubsDir, 'node-host-system.ts');
        }
        if (id.includes('binary-utils')) {
            return path.join(stubsDir, 'binary-utils.ts');
        }
        if (id === 'detect-libc' || /^(node:)?(fs|child_process|os|path)(\/promises)?$/.test(id)) {
            return path.join(stubsDir, 'empty-stub.ts');
        }
        return null;
    },
};

const htmlDevTransformPlugin: Plugin = {
    name: 'html-dev-transform',
    transformIndexHtml(html) {
        const injectedConfig = `<script>window.__JJ_VIEW_CONFIG__ = { port: ${backendPort} };</script>`;
        return html
            .replace('<link rel="stylesheet" href="/dist/app.css">', '')
            .replace('<script src="/preload.js"></script>', '<script src="/dist/preload.js"></script>')
            .replace(
                /<script[^>]*\bsrc="\/dist\/app\.js"[^>]*><\/script>/,
                `${injectedConfig}\n    <script type="module" src="/src/main.ts"></script>`,
            );
    },
};

const distDir = path.join(currentDir, 'dist');
const distMimeTypes: Record<string, string> = {
    '.css': 'text/css',
    '.js': 'application/javascript',
    '.json': 'application/json',
    '.map': 'application/json',
    '.svg': 'image/svg+xml',
    '.ttf': 'font/ttf',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
};

// `web/dist` holds build artifacts produced by `pnpm build:web` (or copied from
// node_modules). They are consumed verbatim at runtime: `pierre-worker.js` is
// fetched as text and turned into a worker Blob, and its lazy `./wasm-*.js`
// import is never part of the copied output. Vite's import analysis would try
// to resolve that import and fail, so serve `/dist` raw in dev, like the Go
// server does in production.
const rawDistAssetsPlugin: Plugin = {
    name: 'raw-dist-assets',
    configureServer(server) {
        server.middlewares.use((req, res, next) => {
            if (req.method !== 'GET' && req.method !== 'HEAD') {
                return next();
            }
            const pathname = new URL(req.url ?? '/', 'http://127.0.0.1').pathname;
            if (!pathname.startsWith('/dist/')) {
                return next();
            }
            const filePath = path.join(currentDir, pathname);
            if (!filePath.startsWith(`${distDir}${path.sep}`)) {
                return next();
            }
            fs.readFile(filePath, (err, data) => {
                if (err) {
                    return next();
                }
                res.setHeader('Content-Type', distMimeTypes[path.extname(pathname)] ?? 'application/octet-stream');
                res.end(req.method === 'HEAD' ? undefined : data);
            });
        });
    },
};

export default defineConfig({
    root: currentDir,
    plugins: [browserShimsVitePlugin, svelte(), htmlDevTransformPlugin, rawDistAssetsPlugin],
    define: {
        'process.env.NODE_ENV': '"development"',
    },
    optimizeDeps: {
        include: [
            '@pierre/diffs',
            '@pierre/theme',
            'shiki',
            '@shikijs/themes/github-dark',
            '@shikijs/themes/github-dark-dimmed',
            '@shikijs/themes/catppuccin-mocha',
            '@shikijs/themes/catppuccin-macchiato',
            '@shikijs/themes/catppuccin-frappe',
            '@shikijs/themes/dracula',
            '@shikijs/themes/dracula-soft',
            '@shikijs/themes/tokyo-night',
            '@shikijs/themes/nord',
            '@shikijs/themes/one-dark-pro',
            '@shikijs/themes/solarized-dark',
            '@shikijs/themes/monokai',
            '@shikijs/themes/ayu-dark',
            '@shikijs/themes/ayu-mirage',
            '@shikijs/themes/vesper',
            '@shikijs/themes/poimandres',
            '@shikijs/themes/rose-pine',
            '@shikijs/themes/rose-pine-moon',
            '@shikijs/themes/everforest-dark',
            '@shikijs/themes/gruvbox-dark-medium',
            '@shikijs/themes/kanagawa-wave',
            '@shikijs/themes/night-owl',
            '@shikijs/themes/github-light',
            '@shikijs/themes/github-light-default',
            '@shikijs/themes/catppuccin-latte',
            '@shikijs/themes/one-light',
            '@shikijs/themes/solarized-light',
            '@shikijs/themes/rose-pine-dawn',
            '@shikijs/themes/everforest-light',
            '@shikijs/themes/gruvbox-light-medium',
            '@shikijs/themes/vitesse-light',
            '@shikijs/themes/light-plus',
            '@shikijs/langs/typescript',
            '@shikijs/langs/javascript',
            '@shikijs/langs/json',
            '@shikijs/langs/jsonc',
            '@shikijs/langs/go',
            '@shikijs/langs/rust',
            '@shikijs/langs/python',
            '@shikijs/langs/html',
            '@shikijs/langs/css',
            '@shikijs/langs/markdown',
            '@shikijs/langs/yaml',
            '@shikijs/langs/toml',
            '@shikijs/langs/shellscript',
            '@shikijs/langs/diff',
            '@shikijs/langs/c',
            '@shikijs/langs/cpp',
            '@shikijs/langs/csharp',
            '@shikijs/langs/java',
            '@shikijs/langs/dockerfile',
            '@shikijs/langs/xml',
            '@shikijs/langs/sql',
        ],
    },
    server: {
        host: '127.0.0.1',
        port: 5173,
        strictPort: false,
        fs: {
            allow: [rootDir],
        },
        proxy: {
            '/api': {
                target: `http://127.0.0.1:${backendPort}`,
                changeOrigin: true,
            },
        },
    },
});
