#!/usr/bin/env node
// Prepare local artifacts only. This script makes no network calls and takes no credentials.
// Hash convention follows Cloudflare's direct-upload example:
// https://developers.cloudflare.com/workers/static-assets/direct-upload/
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const options = { dist: resolve(projectRoot, 'dist'), out: undefined };
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === '--help') {
    console.log(
      'Usage: node scripts/build-asset-manifest.mjs [--dist dist] [--out /tmp/portfolio-assets]\nPrepares manifest.json, upload-assets.json, asset-config.json and base64 asset parts. Makes no API calls.',
    );
    process.exit(0);
  }
  if (args[i] !== '--dist' && args[i] !== '--out') throw new Error(`Unknown option: ${args[i]}`);
  const key = args[i].slice(2);
  const value = args[++i];
  if (!value || value.startsWith('--')) throw new Error(`--${key} requires a path.`);
  options[key] = resolve(value);
}

function within(parent, child) {
  const path = relative(parent, child);
  return path === '' || (!path.startsWith(`..${sep}`) && path !== '..' && !isAbsolute(path));
}

const output = options.out ?? (await mkdtemp(join(tmpdir(), 'portfolio-assets-')));
if (
  !within(resolve(tmpdir()), output) ||
  within(projectRoot, output) ||
  within(options.dist, output)
) {
  throw new Error(
    'Deployment artifacts must be written outside the repository under the system temporary directory.',
  );
}
await mkdir(join(output, 'base64'), { recursive: true, mode: 0o700 });

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript',
  '.mjs': 'application/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
  '.pdf': 'application/pdf',
  '.wasm': 'application/wasm',
  '.webmanifest': 'application/manifest+json',
};
const manifest = {};
const assets = {};
const config = {
  run_worker_first: ['/api/*'],
  html_handling: 'auto-trailing-slash',
  not_found_handling: 'single-page-application',
};
let totalBytes = 0;

async function walk(directory) {
  const entries = (await readdir(directory, { withFileTypes: true })).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  for (const entry of entries) {
    const path = join(directory, entry.name);
    const urlPath = `/${relative(options.dist, path).split(sep).join('/')}`;
    if (entry.isSymbolicLink()) throw new Error(`Refusing symbolic link: ${urlPath}`);
    if (entry.name.startsWith('.') || entry.name.endsWith('.map'))
      throw new Error(`Refusing hidden file or source map in deployment: ${urlPath}`);
    if (entry.isDirectory()) {
      await walk(path);
      continue;
    }
    if (!entry.isFile()) throw new Error(`Unsupported filesystem entry: ${urlPath}`);
    const bytes = await readFile(path);
    if (urlPath === '/_headers' || urlPath === '/_redirects') {
      config[entry.name] = bytes.toString('utf8');
      continue;
    }
    const extension = extname(entry.name).slice(1);
    const base64 = bytes.toString('base64');
    const hash = createHash('sha256')
      .update(base64 + extension)
      .digest('hex')
      .slice(0, 32);
    const contentType = mimeTypes[extname(entry.name).toLowerCase()] ?? 'application/octet-stream';
    if (
      assets[hash] &&
      (assets[hash].base64 !== base64 || assets[hash].contentType !== contentType)
    ) {
      throw new Error(`Asset hash collision: ${urlPath}`);
    }
    manifest[urlPath] = { hash, size: bytes.byteLength };
    totalBytes += bytes.byteLength;
    if (!assets[hash]) {
      const base64File = join(output, 'base64', `${hash}.b64`);
      assets[hash] = { paths: [], contentType, size: bytes.byteLength, base64File, base64 };
      await writeFile(base64File, base64, { mode: 0o600 });
    }
    assets[hash].paths.push(urlPath);
  }
}

await walk(options.dist);
if (!manifest['/index.html'])
  throw new Error('The asset directory must contain index.html. Run npm run build first.');
await writeFile(join(output, 'manifest.json'), JSON.stringify({ manifest }, null, 2) + '\n', {
  mode: 0o600,
});
await writeFile(join(output, 'upload-assets.json'), JSON.stringify(assets) + '\n', { mode: 0o600 });
await writeFile(join(output, 'asset-config.json'), JSON.stringify(config, null, 2) + '\n', {
  mode: 0o600,
});
console.log(
  JSON.stringify(
    {
      output,
      files: Object.keys(manifest).length,
      uniqueAssets: Object.keys(assets).length,
      totalBytes,
    },
    null,
    2,
  ),
);
