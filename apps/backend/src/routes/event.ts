import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { authenticateOrganizer } from '../utils/authenticateOrganizer';
import { handleDbError } from '../utils/error.util';
import { logger } from '../utils/logger';
import { 
  getEventsQuerySchema,
  slugSchema,
  registrationBodySchema ,
  workshopRegistrationParamsSchema,
  waitlistBodySchema,
  eventIdSchema,
  updateEventSettingsSchema, 
  eventWebsiteSchema
 } from '../validations/event.validation';
import mongoose from 'mongoose'
import Event from '../models/event.models';
import { EventStatus, RegistrationMode, RegistrationStatus } from '../models/types';
import RegistrationForm from '../models/registrationForm.model';
import Registration from '../models/registration.model';
import { Organizer } from '../models/organiser.model';
import Workshop from '../models/workshop.model';
import WorkshopRegistration from '../models/workshopRegistration.model';
import { sendEventCancellationEmail } from '../services/emailService';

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

const excludedStatuses: EventStatus[] = [
  EventStatus.DRAFT,
  EventStatus.CANCELLED,
  EventStatus.COMPLETED,
];

export async function eventPublicRoutes(
  app: FastifyInstance,
): Promise<void> {
  app.get('/all', async(request: FastifyRequest, reply: FastifyReply) => {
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
          error: (error as Error).message,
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

  app.get('/:slug', {preHandler: authenticateOrganizer}, async(request: FastifyRequest, reply: FastifyReply) => {
    try {
    const parsed = slugSchema.safeParse(request.params);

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

    const event  = await Event.findOne({
      slug: parsed.data.slug,
      status: {$nin : excludedStatuses},
      isVerified: true,
    });

    if(!event){
      logger.warn('No event found',{
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 404,
      })

      return reply.status(404).send({
        success: false, 
        message: 'Event not found', 
      })
    }

    return reply.status(200).send({
      success: true, 
      message: "Event found", 
      event
    })
    } catch (error) {
      handleDbError(error, request, reply)
    }
  })

  app.get('/:slug/registration-form', {preHandler: authenticateOrganizer}, async(request: FastifyRequest, reply: FastifyReply) => {
    try {
    const parsed = slugSchema.safeParse(request.params);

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

    const event = await Event.findOne({
      slug: parsed.data.slug, 
      status: {$nin: excludedStatuses}, 
      isVerified: true
    }).populate('RegistrationForm')

    if(!event){
      logger.warn('No event found',{
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 404,
      })

      return reply.status(404).send({
        success: false, 
        message: 'Event not found', 
      })
    }

    return reply.status(200).send({
      success: true, 
      message: 'Registration form fetched', 
      registrationForm: event.registrationForm,
    })

    } catch (error) {
      handleDbError(error, request, reply)
    }
  })

  app.post('/:slug/registrations', {preHandler: authenticateOrganizer}, async(request: FastifyRequest, reply: FastifyReply) => {
    try {
    const parsedParams = slugSchema.safeParse(request.params);

    if (!parsedParams.success) {
      logger.warn('validation failed', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 400,
        error: parsedParams.error.flatten(),
      });

      return reply.status(400).send({
        success: false, 
        error: 'validation failed', 
        message: parsedParams.error.flatten(),
      });
    }

    const parsedBody = registrationBodySchema.safeParse(request.body)

    if (!parsedBody.success) {
      logger.warn('validation failed', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 400,
        error: parsedBody.error.flatten(),
      });

      return reply.status(400).send({
        success: false, 
        error: 'validation failed', 
        message: parsedBody.error.flatten(),
      });
    }

    const event = await Event.findOne({
      slug: parsedParams.data.slug, 
      status: {$nin: excludedStatuses}, 
      isVerified: true
    }).populate('RegistrationForm')


    if(!event || !event.registrationForm){
      logger.warn('No event found',{
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 404,
        event : !!event, 
        registrationForm: !!event?.registrationForm
      })

      return reply.status(404).send({
        success: false, 
        message: !event ? "Event not found": 'Registration does not exist', 
      })
    }

    if(event.registrationMode !== RegistrationMode.OPEN || event.registrationCloseAt.getTime() < Date.now()){
      logger.warn("Registration closed for this event", {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 403,
      })

      return reply.status(403).send({
        success: false, 
        message: "Registration closed for this event"
      })
    }

    const forms = await RegistrationForm.findById(event.registrations)

    if(!forms){
      logger.warn('No event found',{
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 404,
      })

      return reply.status(404).send({
        success: false, 
        message: 'Registration form not found', 
      })
    }
    
    const allowedFields = new Set(forms.fields.map(field => field.name))
    const invalidFields = Object.keys(parsedBody.data.answers).filter(key => !allowedFields.has(key))

    if(invalidFields.length > 0){
      logger.warn('Invalid registration field',{
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 400,
      })
      return reply.status(400).send({
        success: false, 
        message: 'Invalid registration fields'
      })
    }

    const missingFields = forms.fields
    .filter(field => field.required)
    .filter(field => {
      const value = parsedBody.data.answers[field.name]
      return value === undefined || value === 'null' || (typeof value === 'string' && value.trim() === '')
    })

    if (missingFields.length > 0) {
      logger.warn('missing fields in registration',{
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 400,
      })
      return reply.status(400).send({
        success: false,
        message: 'Required fields are missing',
      });
    }

    const userDetails = await Organizer.findById(request.organizer.id).select('-password')

    const registration = await Registration.create({
      eventId: event._id,
      ownerUserId: request.organizer.id,
      answers: parsedBody.data.answers, 
      holderName: userDetails?.organizationName,
      holderEmail: userDetails?.email,
      phone : userDetails?.phoneNumber, 
      institution : userDetails?.institution, 
      jobTitle : userDetails?.jobTitle, 
    })

    return reply.status(200).send({
      success: true, 
      message: 'Registration form fetched', 
      registration
    })

    } catch (error) {
      handleDbError(error, request, reply)
    }
  })

  app.get('/:slug/workshops', {preHandler: authenticateOrganizer}, async(request: FastifyRequest, reply: FastifyReply) => {
    try {
    const parsed = slugSchema.safeParse(request.params);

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

    const event  = await Event.findOne({
      slug: parsed.data.slug,
      status: {$nin : excludedStatuses},
      isVerified: true,
    });

    if(!event){
      logger.warn('No event found',{
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 404,
      })

      return reply.status(404).send({
        success: false, 
        message: 'Event not found', 
      })
    }

    const workshops = await Workshop.find({
      eventId: event._id
    })

    if(!workshops){
      logger.warn('Workshop not found',{
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 404,
      })

      return reply.status(404).send({
        success: false, 
        message: 'Workshop not found', 
      })
    }

    return reply.status(200).send({
      success: false, 
      message: 'Workshops fetched',
      workshops 
    })

    } catch (error) {
      handleDbError(error, request, reply)
    }
  })

  app.post('/:slug/workshops/:workshopId/register', {preHandler: authenticateOrganizer}, async(request: FastifyRequest, reply: FastifyReply) => {
    try {
      const parsed = workshopRegistrationParamsSchema.safeParse(request.params);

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

      const {slug, workshopId} = parsed.data
      const event  = await Event.findOne({
        slug: slug, 
        status: {$nin : excludedStatuses},
        isVerified: true,
      });

      if(!event){
        logger.warn('No event found',{
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
        })

        return reply.status(404).send({
          success: false, 
          message: 'Event not found', 
        })
      }

      
      const eventRegistration = await Registration.findOne({
        eventId: event._id, 
        ownerUserId: request.organizer.id, 
        status: RegistrationStatus.CONFIRMED
      })

      if (!eventRegistration) {
        logger.warn('You must be registered for this event to register for its workshops',{
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 403,
        })
        return reply.status(403).send({
          success: false,
          message: 'You must be registered for this event to register for its workshops',
        });
      }

      const workshop = await Workshop.findById(workshopId)
      if(!workshop){
        logger.warn('Workshop not found',{
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
        })

        return reply.status(404).send({
          success: false,
          message: 'Workshop not found',
        });
      }

      if (workshop.registeredCount >= workshop.capacity) {
        logger.warn('Workshop is full',{
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 409,
        })
        return reply.status(409).send({
          success: false,
          message: 'Workshop is full',
        });
      }

      const userDetails = await Organizer.findById(request.organizer.id).select('-password')
      
      const session = await mongoose.startSession()
      try {
        await session.withTransaction(async () => {
          const existingRegistration = await WorkshopRegistration.findOne({
            workshopId: workshop._id,
            ownerUserId: request.user.id,
            status: 'CONFIRMED',
          }).session(session);
    
          if (existingRegistration) {
            logger.warn('You are already registered for this workshop',{
              method: request.method,
              route: request.routeOptions.url,
              statusCode: 409,
            })
    
            throw new Error('ALREADY_REGISTERED')
          }

          const updatedWorkshop = await Workshop.findOneAndUpdate(
              {
                _id: workshop._id,
                eventId: event._id,
                $expr: { $lt: ['$registeredCount', '$capacity'] },
              },
              {
                $inc: { registeredCount: 1 },
              },
              { new: true, session }
            );

            if (!updatedWorkshop) {
              logger.error("Workshop updated failed")
              throw new Error('WORKSHOP_FULL_OR_NOT_FOUND');
            }
            await WorkshopRegistration.create(
              [{
                workshopId: workshop._id,
                eventId: event._id,
                ownerUserId: request.user.id,
                holderName: userDetails?.organizationName,
                holderEmail: userDetails?.email,
                phone: userDetails?.phoneNumber,
                status: 'CONFIRMED',
              }],
              { session }
            );
        })
        return reply.status(200).send({
          success: true, 
          message: 'You are added to workshop'
        })

      } catch (error) {
        const message = (error as Error).message;

        if (message === 'ALREADY_REGISTERED') {
          return reply.status(409).send({
            success: false,
            message: 'You are already registered for this workshop',
          });
        }

        if (message === 'WORKSHOP_FULL_OR_NOT_FOUND') {
          return reply.status(409).send({
            success: false,
            message: 'Workshop is full or unavailable',
          });
        }
        logger.error("Transaction error", {
          message: message, 
          stack: (error as Error).stack, 
          cause: (error as Error).cause
        })
      }finally{
        session.endSession()
      }

    } catch (error) {
      handleDbError(error, request, reply)
    }
  })

  app.post('/:slug/waitlist', {preHandler: authenticateOrganizer}, async(request: FastifyRequest, reply: FastifyReply) => {
    try {
    const parsedParams = slugSchema.safeParse(request.params);

    if (!parsedParams.success) {
      logger.warn('validation failed', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 400,
        error: parsedParams.error.flatten(),
      });

      return reply.status(400).send({
        success: false, 
        error: 'validation failed', 
        message: parsedParams.error.flatten(),
      });
    }

    const parsedBody = waitlistBodySchema.safeParse(request.body)

    if (!parsedBody.success) {
      logger.warn('validation failed', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 400,
        error: parsedBody.error.flatten(),
      });

      return reply.status(400).send({
        success: false, 
        error: 'validation failed', 
        message: parsedBody.error.flatten(),
      });
    }

    const {name, email} = parsedBody.data
    const event  = await Event.findOne({
      slug: parsedParams.data.slug,
      status: {$nin : excludedStatuses},
      isVerified: true,
    });

    if(!event){
      logger.warn('No event found',{
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 404,
      })

      return reply.status(404).send({
        success: false, 
        message: 'Event not found', 
      })
    }

    const session = await mongoose.startSession()
    try {
      const existingRegistration = await Registration.findOne({
        ownerUserId: request.user.id,
        eventId: event._id
      }).session(session);

      if(!existingRegistration){
        await Registration.create(
          [{
            eventId: event._id,
            ownerUserId: request.user.id,
            status: RegistrationStatus.WAITLISTED,
            answers: {},
            holderName: name,
            holderEmail: email,
          }],
          { session }
        );

        return reply.send(200).send({
          success: true, 
          message: "You are waitlist for event"
        })
      }
    
      if (existingRegistration?.status === RegistrationStatus.CONFIRMED) {
        logger.warn('You are already registered for this workshop',{
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 409,
        })
        throw new Error('ALREADY_REGISTERED')
      }

      if(existingRegistration?.status === RegistrationStatus.REJECTED){
        logger.warn('You are already registered for this workshop',{
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 409,
        })
        throw new Error('REGISTRATION_CANCELLED')
      }

      if (existingRegistration?.status === RegistrationStatus.PENDING) {
        logger.warn('Registration is already pending', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 409,
        });
        throw new Error('REGISTRATION_PENDING');
      }

      if (existingRegistration?.status === RegistrationStatus.WAITLISTED) {
        logger.warn('You are already on the event waitlist', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 409,
        });
        throw new Error('ALREADY_WAITLISTED');
      }

      if (existingRegistration?.status === RegistrationStatus.NO_SHOW) {
        logger.warn('Attendee is already marked as a no-show', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 409,
        });
        throw new Error('REGISTRATION_ALREADY_COMPLETED');
      }

      
    } catch (error) {
      const message = (error as Error).message
      switch (message) {
        case 'ALREADY_REGISTERED':
          return reply.code(409).send({
            success: false,
            message: 'You are already registered for this event.',
          });

        case 'REGISTRATION_CANCELLED':
          return reply.code(409).send({
            success: false,
            message: 'Your registration was previously rejected.',
          });

        case 'REGISTRATION_PENDING':
          return reply.code(409).send({
            success: false,
            message: 'Your registration is currently pending.',
          });

        case 'ALREADY_WAITLISTED':
          return reply.code(409).send({
            success: false,
            message: 'You are already on the waitlist for this event.',
          });

        case 'REGISTRATION_ALREADY_COMPLETED':
          return reply.code(409).send({
            success: false,
            message: 'You already have a completed registration for this event.',
          });

        default:
          logger.error('Transaction error', {
            message,
            stack: (error as Error).stack,
            cause: (error as Error).cause,
          });

          return reply.code(500).send({
            success: false,
            message: 'Something went wrong. Please try again later.',
          });
      }
    }finally{
      session.endSession()
    }
    } catch (error) {
      handleDbError(error, request, reply)
    }
  })
}

export async function eventRoutes(app: FastifyInstance): Promise<void> {
  app.get('/:eventId', async(request: FastifyRequest, reply: FastifyReply) => {
      try {
      const parsed = eventIdSchema.safeParse(request.params);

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

      const event = await Event.findById(parsed.data.eventId); 
      if(!event){
        logger.warn('No event found',{
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
        })

        return reply.status(404).send({
          success: false, 
          message: 'Event not found', 
        })
      }
      return reply.status(200).send({
        success: true, 
        message: "Event fetched",
        event
      })
      } catch (error) {
        handleDbError(error, request, reply)
      }
  })

  app.post('/:eventId/publish', async(request: FastifyRequest, reply: FastifyReply) => {
      try {
      const parsed = eventIdSchema.safeParse(request.params);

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

      const event = await Event.findById(parsed.data.eventId); 

      if(!event){
        logger.warn('No event found',{
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
        })

        return reply.status(404).send({
          success: false, 
          message: 'Event not found', 
        })
      }

      const missingFields: string[] = [];

      if (!event.name) missingFields.push('name');
      if (!event.category) missingFields.push('category');
      if (!event.about) missingFields.push('about');
      if (!event.startsAt) missingFields.push('startsAt');
      if (!event.endsAt) missingFields.push('endsAt');
      if(!event.slug) missingFields.push('slug')

      if (missingFields.length > 0) {
        return reply.status(400).send({
          success: false,
          message: 'Event page is incomplete',
          missingFields,
        });
      }

        
      if (!event.registrationForm) {
        logger.error('Registration form is not configured', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 400,
        })
        return reply.status(400).send({
          success: false,
          message: 'Registration form is not configured',
        });
      }


      const registrationForm = await RegistrationForm.findById(
        event.registrationForm,
      );

      if (!registrationForm || registrationForm.fields.length === 0) {
        logger.error('Registration form is incomplete', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 400,
        })
        return reply.status(400).send({
          success: false,
          message: 'Registration form is incomplete',
        });
      }

      event.status = EventStatus.PUBLISHED;
      await event.save();

      return reply.status(200).send({
        success: true,
        message: 'Event published successfully',
        event,
      });

      } catch (error) {
        handleDbError(error, request, reply)
      }
  })

  app.post('/:eventId/cancel', async(request: FastifyRequest, reply: FastifyReply) => {
      try {
      const parsed = eventIdSchema.safeParse(request.params);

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

      const event = await Event.findById(parsed.data.eventId); 

      if(!event){
        logger.warn('No event found',{
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
        })

        return reply.status(404).send({
          success: false, 
          message: 'Event not found', 
        })
      }


      if(event.status === EventStatus.CANCELLED){
        logger.warn('Event is already cancelled',{
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 409,
        })

        return reply.status(409).send({
          success: false, 
          message: 'Event is already cancelled', 
        })
      }

      event.status = EventStatus.CANCELLED;
      await event.save();

      const registrations = await Registration.find({
        eventId: event._id,
        status: RegistrationStatus.CONFIRMED,
      });

      const emailResults = await Promise.allSettled(
        registrations.map((r) =>
          sendEventCancellationEmail({
            email: r.holderEmail,
            attendeeName: r.holderName,
            eventName: event.name,
          })
        )
      );
      //TODO: Add payments refund
      const failedEmails = emailResults.filter(
        (result) => result.status === 'rejected'
      );

      if (failedEmails.length > 0) {
        logger.error(`${failedEmails.length} cancellation emails failed`);
        //TODO: Add a retry later
      }

      return reply.status(200).send({
        success: true,
        message: 'Event Cancelled',
      });

      } catch (error) {
        handleDbError(error, request, reply)
      }
  })

  app.get('/:eventId/settings', async(request: FastifyRequest, reply: FastifyReply) => {
      try {
      const parsed = eventIdSchema.safeParse(request.params);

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

      const event = await Event.findById(parsed.data.eventId); 

      if(!event){
        logger.warn('No event found',{
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
        })

        return reply.status(404).send({
          success: false, 
          message: 'Event not found', 
        })
      }
      const eventSettings = {
        eventId: event._id, 
        visibility: event.visibility, 
        registrationMode: event.registrationMode, 
        capacity: event.capacity, 
        timezone: event.timezone, 
        locale: event.locale,
        customDomain: event.customDomain
      }

      return reply.status(200).send({
        success: true,
        message: 'Event settings fetched',
        eventSettings,
      });

      } catch (error) {
        handleDbError(error, request, reply)
      }
  })

  app.patch('/:eventId/settings', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const parsedParams = eventIdSchema.safeParse(request.params);

      if (!parsedParams.success) {
        logger.warn('Event ID validation failed', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 400,
          error: parsedParams.error.flatten(),
        });

        return reply.status(400).send({
          success: false,
          message: 'Invalid event ID',
          error: parsedParams.error.flatten(),
        });
      }

      const parsedBody = updateEventSettingsSchema.safeParse(request.body);

      if (!parsedBody.success) {
        logger.warn('Event settings validation failed', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 400,
          error: parsedBody.error.flatten(),
        });

        return reply.status(400).send({
          success: false,
          message: 'Invalid event settings',
          error: parsedBody.error.flatten(),
        });
      }

      const event = await Event.findById(parsedParams.data.eventId);

      if (!event) {
        logger.warn('Event not found', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
        });

        return reply.status(404).send({
          success: false,
          message: 'Event not found',
        });
      }

      Object.assign(event, parsedBody.data);
      await event.save();

      const eventSettings = {
        eventId: event._id,
        visibility: event.visibility,
        registrationMode: event.registrationMode,
        capacity: event.capacity,
        timezone: event.timezone,
        locale: event.locale,
        customDomain: event.customDomain,
      };

      return reply.status(200).send({
        success: true,
        message: 'Event settings updated',
        eventSettings,
      });

    } catch (error) {
      handleDbError(error, request, reply);
    }
  });

  app.get('/:eventId/website', async(request: FastifyRequest, reply: FastifyReply) => {
      try {
      const parsed = eventIdSchema.safeParse(request.params);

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

      const event = await Event.findById(parsed.data.eventId); 

      if(!event){
        logger.warn('No event found',{
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
        })

        return reply.status(404).send({
          success: false, 
          message: 'Event not found', 
        })
      }

      return reply.status(200).send({
        success: true,
        message: 'Event published successfully',
        website: event.website,
      });

      } catch (error) {
        handleDbError(error, request, reply)
      }
  })

  app.patch('/:eventId/website', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const parsed = eventIdSchema.safeParse(request.params);

      if (!parsed.success) {
        logger.warn('Event ID validation failed', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 400,
          error: parsed.error.flatten(),
        });

        return reply.status(400).send({
          success: false,
          message: parsed.error.flatten(),
        });
      }

      const parsedBody = eventWebsiteSchema.safeParse(request.body);

      if (!parsedBody.success) {
        logger.warn('Website configuration validation failed', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 400,
          error: parsedBody.error.flatten(),
        });

        return reply.status(400).send({
          success: false,
          message: parsedBody.error.flatten(),
        });
      }

      const event = await Event.findById(parsed.data.eventId);

      if (!event) {
        logger.warn('No event found', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
        });

        return reply.status(404).send({
          success: false,
          message: 'Event not found',
        });
      }

      event.website = {
        ...parsedBody.data,
        lastPublishedAt: event.website?.lastPublishedAt ?? null,
      };
      await event.save();

      return reply.status(200).send({
        success: true,
        message: 'Event website configuration updated successfully',
        website: {
          eventId: event._id,
          ...event.website,
        },
      });

    } catch (error) {
      handleDbError(error, request, reply);
    }
  });
}