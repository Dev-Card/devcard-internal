import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { authenticateOrganizer } from '../utils/authenticateOrganizer';
import { handleDbError } from '../utils/error.util';
import { logger } from '../utils/logger';
import { getEventsQuerySchema } from '../validations/event.validation';
import mongoose from 'mongoose'
import Event from '../models/event.models';


interface OrganizerEventFilters {
  search?: string;
  category?: string;
  featured?: boolean;
  limit: number;
  cursor?: string;
}

interface Cursor{
  featured: boolean;
  startsAt: string;
  id: string;
}

export async function eventRoutes(
  app: FastifyInstance,
): Promise<void> {
  app.get('/public/events', async(request: FastifyRequest, reply: FastifyReply) => {
    try {
    const parsed = getEventsQuerySchema.safeParse(request.query);

    if (!parsed.success) {
      logger.warn('validation failed', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 400,
        error: parsed.error.flatten(),
      });

      return reply.status(400).send({
        success: false, 
        error: 'validation failed', 
        message: parsed.error.flatten(),
      });
    }
    
    const query: OrganizerEventFilters = parsed.data
    const limit = query.limit ?? 12; 

    const filters: Record<string, any> = {
      status: {
        $nin: ['DRAFT', 'CANCELLED', 'COMPLETED'],
      },
      isVerified: true,
    };

    if(query.search){
      filters.$or = [
          { name: { $regex: query.search, $options: 'i' } },
          { tagline: { $regex: query.search, $options: 'i' } },
          { venueCity: { $regex: query.search, $options: 'i' } },
        ];
    }

    if(query.category){
      filters.category = query.category;
    }

    if (query.featured !== undefined) {
      filters.featured = query.featured;
    }

    if (query.cursor) {
      let cursor:Cursor; 

      try {
        cursor = JSON.parse(Buffer.from(query.cursor, 'base64url').toString('utf8'));

        if(typeof cursor.featured !== 'boolean' 
          || typeof cursor.startsAt !== 'string' 
          || !Number.isFinite(Date.parse(cursor.startsAt)) 
          || !mongoose.isValidObjectId(cursor.id)){
            logger.error("Invalid cursor", {
              method: request.method,
              route: request.routeOptions.url,
              statusCode: 400,
            })
          }
      } catch (error) {
        return reply.status(400).send({
          success: false,
          error1: 'invalid_cursor',
        });
      }
      const cursorDate = new Date(cursor.startsAt)
      const cursorId = new mongoose.Types.ObjectId(cursor.id)

      filters.$and = [
        {
          $or: [
            { featured: { $lt: cursor.featured } },
            {
              featured: cursor.featured,
              startsAt: { $gt: cursorDate },
            },
            {
              featured: cursor.featured,
              startsAt: cursorDate,
              _id: { $gt: cursorId },
            },
          ],
        },
      ];
    }

    const events = await Event.find(filters)
    .sort({ featured: -1, startsAt: 1, _id: 1 })
    .limit(limit + 1)
    .lean();


    const hasMore = events.length > limit; 

    const data = hasMore ? events.slice(0, limit) : events;
    const lastEvent = data[data.length - 1]

    const nextCursor = hasMore && lastEvent ? Buffer.from(JSON.stringify({
      featured: lastEvent.featured, 
      startsAt: lastEvent.startsAt, 
      id: lastEvent._id.toString()
    })).toString('base64url') : null


    return reply.status(200).send({
      success: true,
      message: 'Events fetched successfully',
      data,
      pagination: {
        limit,
        hasMore,
        nextCursor,
      },
    });

    } catch (error) {
      handleDbError(error, request, reply)
    }
  })

  app.get('/public/events/:slug', {preHandler: authenticateOrganizer}, async(request: FastifyRequest, reply: FastifyReply) => {
    try {
      
    } catch (error) {
      handleDbError(error, request, reply)
    }
  })

  app.get('/public/events/:slug/registration-form', {preHandler: authenticateOrganizer}, async(request: FastifyRequest, reply: FastifyReply) => {
    try {
      
    } catch (error) {
      handleDbError(error, request, reply)
    }
  })

  app.post('/public/events/:slug/registrations', {preHandler: authenticateOrganizer}, async(request: FastifyRequest, reply: FastifyReply) => {
    try {
      
    } catch (error) {
      handleDbError(error, request, reply)
    }
  })

  app.get('/public/events/:slug/workshops', {preHandler: authenticateOrganizer}, async(request: FastifyRequest, reply: FastifyReply) => {
    try {
      
    } catch (error) {
      handleDbError(error, request, reply)
    }
  })

  app.post('/public/events/:slug/workshops/:workshopId/register', {preHandler: authenticateOrganizer}, async(request: FastifyRequest, reply: FastifyReply) => {
    try {
      
    } catch (error) {
      handleDbError(error, request, reply)
    }
  })

  app.post('/public/events/:slug/waitlist', {preHandler: authenticateOrganizer}, async(request: FastifyRequest, reply: FastifyReply) => {
    try {
      
    } catch (error) {
      handleDbError(error, request, reply)
    }
  })
}