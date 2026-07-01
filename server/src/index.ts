import express from 'express';
import cors from 'cors';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { existsSync } from 'fs';
import { ensureTempDirs } from './utils/tempFiles.js';
import { convertRouter, initFfmpegCheck } from './routes/convert.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const PORT = process.env.PORT ?? 3001;

ensureTempDirs();

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api', convertRouter);

const clientDist = join(__dirname, '../../client/dist');
if (existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(join(clientDist, 'index.html'));
  });
}

void initFfmpegCheck();

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
