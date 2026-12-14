// Fails when the package in the current directory would publish without its build output.
// Run from CI before `pnpm publish`, e.g. `pnpm -r exec node <repo>/tools/scripts/verifyPublishable.mjs`.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.cwd();
const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));

if (pkg.private) process.exit(0);

const entries = [pkg.main, pkg.module, pkg.types, pkg.typings].filter(Boolean);
const missing = entries.filter((entry) => !existsSync(join(dir, entry)));

if (!entries.length || missing.length) {
  console.error(
    `${pkg.name}@${pkg.version} is not built: missing ${
      entries.length ? missing.join(', ') : 'main/module/types entry points'
    }. Refusing to publish.`,
  );
  process.exit(1);
}
