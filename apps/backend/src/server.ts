import './env.js';
import { buildApp } from './app.js';
import config from './config/index.js';
import connectToDataBase from './database/index.js';

const PORT = parseInt(process.env.PORT || '3000', 10);
const HOST = process.env.HOST || '0.0.0.0';

async function start() {
  try {
    await connectToDataBase()
    const app = await buildApp();
    await app.listen({ port: config.port, host: HOST });
    app.log.info(`DevCard API running at http://${HOST}:${config.port}`);
  } catch (error) {
    console.error('Application startup failed:', error);
    process.exit(1);
  }
}

start();
