import '@fastify/cookie';
import '@fastify/jwt';
import { FastifyReply, FastifyRequest } from 'fastify';
import { Role } from '../models/types';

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
      name: string; 
      id: string; 
      tokenVersion: number;
      role: Role
    };
  }

  interface FastifyInstance {
    authenticate: (this: void, request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}
