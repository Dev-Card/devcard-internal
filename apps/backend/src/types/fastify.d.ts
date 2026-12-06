import '@fastify/cookie';
import '@fastify/jwt';
import { FastifyReply, FastifyRequest } from 'fastify';
import type { IOrganizer } from '../models/organiser.model';

export interface AuthenticatedUser {
  id: string;
  username: string;
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    user: AuthenticatedUser;
  }
}

declare module 'fastify' {
  interface FastifyRequest {
    cookies: Record<string, string | undefined>;
    organizer: {
      id: string; 
      tokenVersion: number
    };
  }

  interface FastifyInstance {
    authenticate: (this: void, request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}
