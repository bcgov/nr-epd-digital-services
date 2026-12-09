import {
  defineConfig,
  loadEnv,
  Plugin,
  createFilter,
  transformWithEsbuild,
  type Connect,
  type ViteDevServer,
} from 'vite';
import react from '@vitejs/plugin-react';
import tsconfigPaths from 'vite-tsconfig-paths';
import {
  copyFileSync,
  createReadStream,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
} from 'fs';
import path from 'path';
const DEFAULT_PORT = 3000;

const CHEFS_FORMIO_DIR = path.resolve(__dirname, 'vendor/chefs-formio');
const CHEFS_FORMIO_URL = '/chefs-formio';

/** Keys index.html's /config/config.js is expected to publish as window._env_. */
const RUNTIME_CONFIG_KEYS = [
  'VITE_BACKEND_API',
  'VITE_GEOCODER_API',
  'VITE_AUTH_AUTHORITY',
  'VITE_AUTH_CLIENT_ID',
  'VITE_AUTH_REDIRECT_URI',
  'VITE_AUTH_LOGOUT_REDIRECT_URI',
  'VITE_AUTH_RESPONSE_TYPE',
  'VITE_AUTH_SCOPE',
  'VITE_AUTH_FILTER_PROTOCOL_CLAIMS',
  'VITE_AUTH_LOAD_USER_INFO',
  'VITE_AUTH_REVOKE_TOKENS_ON_SIGNOUT',
  'VITE_INTERNAL_USER_ROLE',
  'VITE_CATS_CSSA_MANAGER_ROLE',
  'VITE_SITE_REGISTRAR_USER_ROLE',
  'VITE_SITE_REGISTRY_URL',
  'VITE_CHEFS_APP_URL',
  'VITE_BCBOX_APP_URL',
  'VITE_BCBOX_BUCKET_URL',
  'VITE_COMS_ENDPOINT',
  'VITE_COMS_BUCKET',
  'VITE_COMS_ACCESS_REGION',
  'VITE_COMS_ACCESS_KEY_ID',
  'VITE_COMS_ACCESS_KEY',
] as const;

// https://vitejs.dev/config/
export default defineConfig(() => {
  return {
    server: {
      port: DEFAULT_PORT,
      host: process.env.VITE_DOCKER === '1' ? true : undefined,
      watch:
        process.env.VITE_DOCKER === '1' ? { usePolling: true } : undefined,
    },
    preview: {
      port: DEFAULT_PORT,
    },
    plugins: [
      react(),
      tsconfigPaths(),
      sourcemapPlugin(),
      svgrPlugin(),
      chefsFormioStaticPlugin(),
      runtimeConfigPlugin(),
    ],
    resolve: {
      alias: {
        '@cats': path.resolve(__dirname, './src/app'),
        formiojs: path.resolve(__dirname, './node_modules/formiojs'),
      },
    },
  };
});

/**
 * OpenShift mounts ConfigMap config.js at this path. Local Vite has no such file,
 * so index.html's script tag 404s. Publish the same window._env_ object from .env.
 * Production images still get the ConfigMap mount and do not use this response.
 */
function runtimeConfigPlugin(): Plugin {
  const attach = (
    server:
      | ViteDevServer
      | {
          middlewares: Connect.Server;
          config: { mode: string; envDir: string };
        },
  ) => {
    server.middlewares.use((req, res, next) => {
      const url = req.url?.split('?')[0] ?? '';
      if (url !== '/config/config.js') {
        return next();
      }

      const env = loadEnv(server.config.mode, server.config.envDir, 'VITE_');
      const runtime: Record<string, string> = {};
      for (const key of RUNTIME_CONFIG_KEYS) {
        const value = env[key];
        if (value !== undefined) {
          runtime[key] = value;
        }
      }

      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(
        `// local runtime config\nwindow["_env_"] = ${JSON.stringify(runtime, null, 2)};\n`,
      );
    });
  };

  return {
    name: 'runtime-config',
    configureServer: attach,
    configurePreviewServer: attach,
  };
}

/** Serve the vendored CHEFS UMD at /chefs-formio so we do not duplicate it in public/. */
function chefsFormioStaticPlugin(): Plugin {
  const attach = (server: ViteDevServer | { middlewares: Connect.Server }) => {
    server.middlewares.use((req, res, next) => {
      const url = req.url?.split('?')[0] ?? '';
      if (!url.startsWith(`${CHEFS_FORMIO_URL}/`)) {
        return next();
      }

      const rel = decodeURIComponent(url.slice(CHEFS_FORMIO_URL.length + 1));
      if (!rel || rel.includes('..')) {
        return next();
      }

      const file = path.normalize(path.join(CHEFS_FORMIO_DIR, rel));
      if (
        !file.startsWith(CHEFS_FORMIO_DIR + path.sep) ||
        !existsSync(file) ||
        !statSync(file).isFile()
      ) {
        return next();
      }

      const types: Record<string, string> = {
        '.js': 'application/javascript; charset=utf-8',
        '.png': 'image/png',
        '.svg': 'image/svg+xml',
        '.css': 'text/css; charset=utf-8',
      };
      res.setHeader(
        'Content-Type',
        types[path.extname(file)] || 'application/octet-stream',
      );
      createReadStream(file).pipe(res);
    });
  };

  return {
    name: 'chefs-formio-static',
    configureServer: attach,
    configurePreviewServer: attach,
    closeBundle() {
      const outDir = path.resolve(__dirname, 'dist/chefs-formio');
      mkdirSync(outDir, { recursive: true });
      for (const name of readdirSync(CHEFS_FORMIO_DIR)) {
        if (/\.(js|png|svg)$/.test(name)) {
          copyFileSync(path.join(CHEFS_FORMIO_DIR, name), path.join(outDir, name));
        }
      }
    },
  };
}

function sourcemapPlugin(): Plugin {
  return {
    name: 'sourcemap-plugin',
    config(_, { mode }) {
      const { GENERATE_SOURCEMAP } = loadEnv(mode, '.', ['GENERATE_SOURCEMAP']);
      return {
        build: {
          sourcemap: GENERATE_SOURCEMAP === 'true',
        },
      };
    },
  };
}

// In Create React App, SVGs can be imported directly as React components. This is achieved by svgr libraries.
// https://create-react-app.dev/docs/adding-images-fonts-and-files/#adding-svgs
function svgrPlugin(): Plugin {
  const filter = createFilter('**/*.svg');
  const postfixRE = /[?#].*$/s;

  return {
    name: 'svgr-plugin',
    async transform(code, id) {
      if (filter(id)) {
        const { transform } = await import('@svgr/core');
        const { default: jsx } = await import('@svgr/plugin-jsx');

        const filePath = id.replace(postfixRE, '');
        const svgCode = readFileSync(filePath, 'utf8');

        const componentCode = await transform(svgCode, undefined, {
          filePath,
          caller: {
            previousExport: code,
            defaultPlugins: [jsx],
          },
        });

        const res = await transformWithEsbuild(componentCode, id, {
          loader: 'jsx',
        });

        return {
          code: res.code,
          map: null,
        };
      }
    },
  };
}
