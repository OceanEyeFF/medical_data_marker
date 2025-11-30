import { mkdir, rename, copyFile } from 'fs/promises';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';
import { promises as fs } from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const projectRoot = join(__dirname, '..');
const distPreloadDir = join(projectRoot, 'dist', 'preload');

try {
  // Ensure directory exists
  await mkdir(distPreloadDir, { recursive: true });

  console.log('Building preload script with CommonJS format...');

  // Compile preload script with CommonJS module format
  execSync(
    `cd ${projectRoot} && npx tsc -p tsconfig.preload.json --outDir ./dist/preload`,
    { stdio: 'inherit' }
  );

  // No need to rename - TypeScript already outputs CommonJS format
  const jsFile = join(distPreloadDir, 'index.js');
  if (await fs.access(jsFile).then(() => true).catch(() => false)) {
    console.log(`Preload script compiled successfully: ${jsFile}`);
  }

  // Copy type definitions if they exist
  const dtsFile = join(distPreloadDir, 'index.d.ts');
  if (await fs.access(dtsFile).then(() => true).catch(() => false)) {
    console.log('Type definitions generated successfully');
  }

  console.log('Preload script built successfully as CommonJS module');
} catch (error) {
  console.error('Failed to build preload script:', error);
  process.exit(1);
}
