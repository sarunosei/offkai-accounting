import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const migrations = readdirSync('drizzle').filter(n => /^\d+_.*\.sql$/.test(n)).sort();
for (const migration of migrations) {
  const result = spawnSync(process.execPath, [
    'node_modules/wrangler/bin/wrangler.js', 'd1', 'execute', 'DB',
    '--local', '--config', 'dist/server/wrangler.json',
    '--persist-to', '.wrangler/state', '--file', join('drizzle', migration),
  ], { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
