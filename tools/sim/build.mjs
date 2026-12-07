// Bundles a tools/sim entry for Node with `@devvit/web/server` swapped for the
// in-memory fake. Usage: node tools/sim/build.mjs <entry.ts> [<entry.ts> ...]
import path from 'node:path';
import { rolldown } from 'rolldown';

const here = import.meta.dirname;
const outDir = path.join(here, '.out');

for (const entry of process.argv.slice(2)) {
  const bundle = await rolldown({
    input: path.resolve(entry),
    platform: 'node',
    resolve: { alias: { '@devvit/web/server': path.join(here, 'fake-server.ts') } },
    external: [/^node:/, /^hono(\/|$)/, /^@hono\//],
  });
  const file = path.join(outDir, path.basename(entry).replace(/\.ts$/, '.mjs'));
  await bundle.write({ file, format: 'esm' });
  await bundle.close();
  console.log(`built ${path.relative(process.cwd(), file)}`);
}
