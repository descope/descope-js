// Fails when the package in the current directory would publish without its build output.
// Run from CI before `pnpm publish`, e.g. `pnpm -r exec node <repo>/tools/scripts/verifyPublishable.mjs`.
// With --exports it also checks every path in the package.json `exports` map.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.cwd();
const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));

// Build output such as dist/cjs/package.json ({"type":"commonjs"}) matches the
// packages/** workspace glob; pnpm publish skips anything without name/version.
if (pkg.private || !pkg.name || !pkg.version) process.exit(0);

const exportPaths = (value) =>
  value && typeof value === 'object'
    ? Object.values(value).flatMap(exportPaths)
    : [value];

const entries = [
  pkg.main,
  pkg.module,
  pkg.types,
  pkg.typings,
  ...(process.argv.includes('--exports') ? exportPaths(pkg.exports) : []),
].filter(Boolean);
const missing = entries.filter((entry) => !existsSync(join(dir, entry)));

if (!entries.length || missing.length) {
  console.error(
    `${pkg.name}@${pkg.version} is not built: missing ${
      entries.length ? missing.join(', ') : 'main/module/types entry points'
    }. Refusing to publish.`,
  );
  process.exit(1);
}
