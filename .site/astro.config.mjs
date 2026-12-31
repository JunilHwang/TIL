import { defineConfig } from 'astro/config';
import { copyFile, mkdir, readFile } from 'node:fs/promises';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import glob from 'glob';

const root = fileURLToPath(new URL('../', import.meta.url));
const base = '/TIL';
const assetPattern = '**/*.{png,jpg,jpeg,gif,webp,svg,ico,mp4,html,js,css,pdf}';
const ignored = ['node_modules/**', 'dist/**', '.site/**'];
const contentTypes = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.ico': 'image/x-icon', '.mp4': 'video/mp4', '.pdf': 'application/pdf',
};
const contentAssets = () => glob.sync(assetPattern, { cwd: root, ignore: ignored, nodir: true });

export default defineConfig({
  site: 'https://junilhwang.github.io',
  base,
  srcDir: './.site/src',
  publicDir: './.site/public',
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  integrations: [{
    name: 'til-content-assets',
    hooks: {
      'astro:server:setup': ({ server }) => {
        let assets = new Set(contentAssets());
        const reloadMarkdown = file => {
          if (file.endsWith('.md')) server.ws.send({ type: 'full-reload' });
        };
        const updateAssets = file => {
          assets = new Set(contentAssets());
          reloadMarkdown(file);
        };
        server.watcher.on('add', updateAssets);
        server.watcher.on('unlink', updateAssets);
        server.watcher.on('change', reloadMarkdown);
        server.middlewares.use(async (request, response, next) => {
          if (!['GET', 'HEAD'].includes(request.method)) return next();
          const url = request.url?.split('?')[0];
          if (!url?.startsWith(base + '/')) return next();

          let file;
          try {
            file = decodeURIComponent(url.slice(base.length + 1));
          } catch {
            return next();
          }
          if (!assets.has(file)) return next();

          try {
            const data = await readFile(join(root, file));
            response.setHeader('Content-Type', contentTypes[extname(file)]);
            response.setHeader('Content-Length', data.length);
            response.end(request.method === 'HEAD' ? undefined : data);
          } catch (error) {
            next(error);
          }
        });
      },
      'astro:build:done': async ({ dir }) => {
        await Promise.all(contentAssets().map(async file => {
          const target = join(fileURLToPath(dir), file);
          await mkdir(dirname(target), { recursive: true });
          await copyFile(join(root, file), target);
        }));
      },
    },
  }],
});
