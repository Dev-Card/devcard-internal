import process from 'node:process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(__dirname, '../../../.env');
const result = dotenv.config({ path: envPath });

if (result.error) {
  if (process.env.NODE_ENV !== 'production') {
    const result = dotenv.config({ path: envPath });

    if (result.error) {
      throw result.error;
    }
  }
}
