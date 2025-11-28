import { mkdir, copyFile } from 'fs/promises';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const projectRoot = join(__dirname, '..');
const distPreloadDir = join(projectRoot, 'dist', 'preload');

try {
  // Ensure directory exists
  await mkdir(distPreloadDir, { recursive: true });

  // Compile preload script with CommonJS module format
  execSync(
    `cd ${projectRoot} && npx tsc -p tsconfig.preload.json`,
    { stdio: 'inherit' }
  );

  console.log('Preload script built successfully');
} catch (error) {
  console.error('Failed to build preload script:', error);
  process.exit(1);
}
