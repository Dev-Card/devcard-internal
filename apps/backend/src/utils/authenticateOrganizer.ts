import { FastifyRequest, FastifyReply } from 'fastify';
import {extractOrganizerJwt} from '../utils/jwt'
import { Organizer } from '../models/organiser.model';
import { logger } from './logger';
import {Role} from '../models/types'

interface OrganizerTokenPayload {
  name: string; 
  id: string;
  sub: string;
  accountType: 'ORGANIZER';
  version: number;
  role: Role
}

export async function authenticateOrganizer(request: FastifyRequest, reply: FastifyReply
) {
  const token = extractOrganizerJwt(request);
  
  if (!token) {
    logger.error("Unauthorized")
    return reply.code(401).send({ message: 'Unauthorized' });
  }
  let payload: OrganizerTokenPayload;
  try {
    payload =  request.server.jwt.verify<OrganizerTokenPayload>(token);
  } catch(error) {
    logger.warn('organizer token verification failed', {
      method: request.method,
      route: request.routeOptions.url,
      error,
    });

    return reply.code(401).send({
      message: 'Unauthorized',
    });
  }

 try {
    const organizer = await Organizer.findById(payload.id).select('-password');

    if (!organizer || organizer.tokenVersion !== payload.version) {
      return reply.code(401).send({
        message: 'Unauthorized',
      });
    }

    request.organizer = {
      name: organizer.organizationName, 
      id: organizer.id,
      tokenVersion: organizer.tokenVersion,
      role: organizer.role,
    };

  } catch (error) {
    logger.error('organizer authentication database lookup failed', {
      method: request.method,
      route: request.routeOptions.url,
      organizerId: payload.id,
      error,
    });

    return reply.code(500).send({
      message: 'Internal server error',
    });
  }
}