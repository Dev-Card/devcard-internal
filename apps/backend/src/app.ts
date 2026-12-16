import path from 'node:path';
import { fileURLToPath } from 'node:url';

import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import jwt from '@fastify/jwt';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import Fastify, {type FastifyInstance, type FastifyReply, type FastifyRequest} from 'fastify';

import { extractRawJwt, blocklistKey } from './utils/jwt.js';
import { organizerAdiminRoutes, organizerAuthRoutes, organizerRoutes } from './routes/organiser.js';
import mongoose from 'mongoose';

import type { AuthenticatedUser } from './types/fastify.js';
import config from './config/index.js';
import { eventPublicRoutes, eventRoutes } from './routes/event.js';
import swagger from '@fastify/swagger';
import swaggerUI from '@fastify/swagger-ui';
import {
  serializerCompiler,
  validatorCompiler,
} from 'fastify-type-provider-zod';
import {securitySchemes, swaggerTransform} from './docs/swagger.js';
import { meRoutes } from './routes/me.js';
import { communicationPublicRoutes } from './routes/communication.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
      transport:
        process.env.NODE_ENV !== 'production'
          ? { target: 'pino-pretty', options: { colorize: true } }
          : undefined,
    },
  });

  app.addHook('onRequest', (request, _reply, done) => {
    const url = request.url.split('?')[0];

    app.log.info(
      { method: request.method, url },
      'incoming request',
    );

    done();
  });

  app.addHook('onClose', async () => {
    await mongoose.disconnect();
  });

  await app.register(cors, {
    origin: config.publicAppUrl, 
    credentials: true,
  });

  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        baseUri: ["'self'"],
        fontSrc: ["'self'", 'https:', 'data:', 'https://fonts.gstatic.com'],
        frameAncestors: ["'self'"],
        imgSrc: ["'self'", 'data:', 'https:'],
        objectSrc: ["'none'"],
        scriptSrc: ["'self'"],
        scriptSrcAttr: ["'none'"],
        styleSrc: ["'self'", 'https:', "'unsafe-inline'", 'https://fonts.googleapis.com'],
        upgradeInsecureRequests: [],
      },
    },
  });

  await app.register(cookie);

  await app.register(jwt, {
    secret: process.env.JWT_SECRET!,
    cookie: {
      cookieName: 'token',
      signed: false,
    },
  });

  await app.register(multipart, { limits: { fileSize: 5 * 1024 * 1024 } });
  await app.register(rateLimit, { max: 100, timeWindow: '1 minute' });

// if (process.env.NODE_ENV !== 'test') {
//   await app.register(redisPlugin);
//   await app.register(refreshTokenCleanupPlugin);
// }

  // ─── Auth Decorator ───
  // Checks the Redis blocklist before calling jwtVerify so that a logged-out
  // token is rejected immediately even if it has not yet expired.
  // The blocklist check is skipped when Redis is not registered (test env).
  app.decorate('authenticate', async function (request: FastifyRequest, reply: FastifyReply) {
    try {
      if (app.hasDecorator('redis')) {
        const raw = extractRawJwt(request);
        if (raw) {
          try {
            const revoked = await app.redis.exists(blocklistKey(raw));
            if (revoked) {
              return reply.status(401).send({ error: 'Token has been revoked' });
            }
          } catch (redisErr) {
            app.log.warn({ err: redisErr }, 'Redis blocklist check failed');
          }
        }
      }
      const payload = await request.jwtVerify<AuthenticatedUser>();
      if (payload) { request.user = payload; }
    } catch (_err) {
      return reply.status(401).send({ error: 'Unauthorized' });
    }
  });

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(swagger, {
    openapi: {
      info: { title: 'DevCard API', version: '1.0.0' },
      servers: [{ url: config.backend_url }], // yours points at the frontend
      components: { securitySchemes },
    },
    transform: swaggerTransform,
  });

await app.register(swaggerUI, { routePrefix: '/docs' });
  // await app.register(authRoutes, { prefix: '/auth' });
  // await app.register(profileRoutes, { prefix: '/api/profiles' });
  // await app.register(cardRoutes, { prefix: '/api/cards' });
  // await app.register(publicRoutes, { prefix: '/api/u' });
  // await app.register(followRoutes, { prefix: '/api/follow' });
  // await app.register(connectRoutes, { prefix: '/api/connect' });
  // await app.register(analyticsRoutes, { prefix: '/api/analytics' });
  // await app.register(nfcRoutes, { prefix: '/api/nfc' });
  // await app.register(teamRoutes, { prefix: '/api/teams' });
  // await app.register(webhookRoutes, { prefix: '/api/webhooks' });
  await app.register(meRoutes, {prefix: '/me'})
  await app.register(organizerAuthRoutes, {prefix: '/organizers'})
  await app.register(organizerRoutes, {prefix: '/organisations'})
  await app.register(organizerAdiminRoutes, {prefix: '/admin/organisation'})
  await app.register(eventPublicRoutes, {prefix: '/public/events'})
  await app.register(eventRoutes, {prefix: '/events'})
  await app.register(communicationPublicRoutes, {prefix: '/public/communications'})
  
  app.get('/health', async () => ({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'devcard-api',
  }));

  return app;
}
