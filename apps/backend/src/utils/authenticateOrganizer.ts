import { FastifyRequest, FastifyReply } from 'fastify';
import {extractOrganizerJwt} from '../utils/jwt'
import { Organizer } from '../models/organiser.model';
import { logger } from './logger';

interface OrganizerTokenPayload {
  id: string;
  sub: string;
  accountType: 'ORGANIZER';
  version: number;
}

export async function authenticateOrganizer(request: FastifyRequest, reply: FastifyReply
) {
  try {
    const token = extractOrganizerJwt(request);

    if (!token) {
        logger.error("Unauthorized")
      return reply.code(401).send({ message: 'Unauthorized' });
    }

    const payload =  request.server.jwt.verify<OrganizerTokenPayload>(token);

    const organizer = await Organizer.findById(payload.id).select('-password');;

    if (!organizer || organizer.tokenVersion !== payload.version) {
      logger.error("Unauthorized")
      return reply.code(401).send({ message: 'Unauthorized' });
    }

    request.organizer = {
      id: organizer.id, 
      tokenVersion: organizer.tokenVersion
    };
  } catch {
    return reply.code(401).send({ message: 'Unauthorized' });
  }
}