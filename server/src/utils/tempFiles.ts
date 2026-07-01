import { mkdirSync, existsSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export const TEMP_ROOT = join(__dirname, '../../temp');
export const UPLOADS_DIR = join(TEMP_ROOT, 'uploads');
export const OUTPUTS_DIR = join(TEMP_ROOT, 'outputs');

export function ensureTempDirs(): void {
  for (const dir of [TEMP_ROOT, UPLOADS_DIR, OUTPUTS_DIR]) {
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }
  }
}
