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
  registrationFormSchema,
  attendeeQuerySchema,
  reqistrationIdAndEventIdSchema,
  attendeeNoteSchema,
  bulkAttendeeSchema,
  createTicketTypeSchema,
  eventIdAndTicketIdSchema,
  updateTicketTypeSchema
 } from '../validations/event.validation';
import mongoose from 'mongoose'
import { Types } from 'mongoose';
import Event from '../models/event.models';
import { EventStatus, RegistrationMode, RegistrationStatus , TicketStatus} from '../models/types';
import RegistrationForm from '../models/registrationForm.model';
import Registration from '../models/registration.model';
import { Organizer } from '../models/organiser.model';
import Workshop from '../models/workshop.model';
import WorkshopRegistration from '../models/workshopRegistration.model';
import Order from '../models/order.model';
import { sendEventCancellationEmail, sendTicketEmail, sendRegistrationCancellationEmail , sendTicketRevokedEmail, sendReisueEmail} from '../services/emailService';
import Ticket from '../models/ticket.model';
import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { encryptToken } from '../utils/encryption';
import config from '../config';
import TicketType from '../models/ticket-type.model';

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

interface Results{
  registrationId: Types.ObjectId;
  success: boolean;
  message: string;
}

const generateTicketNumber = () => {
  return `LMQ-${new Date().getFullYear()}-${
  crypto
  .randomBytes(5)
  .toString('hex')
  .toUpperCase()}`;
}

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

  app.get('/:eventId/registration-form', async (request: FastifyRequest, reply: FastifyReply) => {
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

      const registrationForm = await RegistrationForm.findById(event.registrationForm._id)

      if(!registrationForm){
        logger.warn('Registration form not found', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
        });

        return reply.status(404).send({
          success: false,
          message: 'Registration form not found',
        });
      }

      return reply.status(200).send({
        success: false, 
        message: "Registration form fetched",
        registrationForm
      })

    } catch (error) {
      handleDbError(error, request, reply);
    }
  });

  app.patch('/:eventId/registration-form', async (request: FastifyRequest, reply: FastifyReply) => {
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

      const parsedBody = registrationFormSchema.safeParse(request.body);

      if (!parsedBody.success) {
        logger.warn('Registration configuration validation failed', {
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

      const registrationForm = await RegistrationForm.findById(event.registrationForm._id); 

      if(!registrationForm){
        logger.warn('Registration form not found', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
        });

        return reply.status(404).send({
          success: false,
          message: 'Registration form not found',
        });
      }

      Object.assign(registrationForm, parsedBody.data)
      await event.save();

      return reply.status(200).send({
        success: true,
        message: 'Registration updated successfully',
        registrationForm
      });

    } catch (error) {
      handleDbError(error, request, reply);
    }
  });

  app.get('/:eventId/attendees', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const parsedQuery = attendeeQuerySchema.safeParse(request.query);

      if (!parsedQuery.success) {
        logger.warn('Event ID validation failed', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 400,
          error: parsedQuery.error.flatten(),
        });

        return reply.status(400).send({
          success: false,
          message: parsedQuery.error.flatten(),
        });
      }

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
          message: parsedParams.error.flatten(),
        });
      }

      const { search, status, checkInStatus, category, limit } = parsedQuery.data;

      const filter: Record<string, any> = {
        eventId:  parsedParams.data.eventId,
      };

      if (status) {
        filter.status = status;
      }

      if (checkInStatus) {
        filter.checkInStatus = checkInStatus;
      }

      if (category) {
        filter.participantCategory = category;
      }

      if (search) {
        filter.$or = [
          { holderName: { $regex: search, $options: 'i' } },
          { holderEmail: { $regex: search, $options: 'i' } },
        ];
      }

      const registrations = await Registration.find(filter)
        .sort({ createdAt: -1 })
        .limit(limit);

      return reply.status(200).send({
        success: true,
        message: 'Event website configuration updated successfully',
        data: {
          attendees: registrations.map((registration) => ({
            registrationId: registration._id,
            name: registration.holderName,
            email: registration.holderEmail,
            phone: registration.phone,
            institution: registration.institution,
            jobTitle: registration.jobTitle,
            category: registration.participantCategory,
            registrationStatus: registration.status,
            paymentStatus: registration.paymentStatus,
            checkInStatus: registration.checkInStatus,
            registeredAt: registration.createdAt,
            ticketNumber: registration.ticketNumber,
            ticketId: registration.ticketId,
            answers: registration.answers,
            notes: registration.notes,
          })),
        },
      });

    } catch (error) {
      handleDbError(error, request, reply);
    }
  });

  app.get('/:eventId/attendees/:registrationId', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const parsed = reqistrationIdAndEventIdSchema.safeParse(request.params);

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
      const registration = await Registration.findOne({
        _id: parsed.data.registrationId, 
        eventId: parsed.data.eventId, 
      });

      if (!registration) {
        logger.warn('No registration found', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
        });

        return reply.status(404).send({
          success: false,
          message: 'Event registration found',
        });
      }

      return reply.status(200).send({
        success: true,
        message: 'Event website configuration updated successfully',
        data: {
          registrationId: registration._id,
          name: registration.holderName,
          email: registration.holderEmail,
          phone: registration.phone,
          institution: registration.institution,
          jobTitle: registration.jobTitle,
          category: registration.participantCategory,
          registrationStatus: registration.status,
          paymentStatus: registration.paymentStatus,
          checkInStatus: registration.checkInStatus,
          registeredAt: registration.createdAt,
          ticketNumber: registration.ticketNumber,
          ticketId: registration.ticketId,
          answers: registration.answers,
          notes: registration.notes,
        }
      });

    } catch (error) {
      handleDbError(error, request, reply);
    }
  });

  app.post('/:eventId/attendees/:registrationId/notes', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const parsed = reqistrationIdAndEventIdSchema.safeParse(request.params);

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

      const parsedBody = attendeeNoteSchema.safeParse(request.body);

      if (!parsedBody.success) {
        logger.warn('Notes configuration validation failed', {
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

      const event = await Registration.findById(parsed.data.eventId);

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


      const registration = await Registration.findById(parsed.data.registrationId); 
      if (!registration) {
        logger.warn('No registration found', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
        });

        return reply.status(404).send({
          success: false,
          message: 'registration not found',
        });
      }

      registration.notes.push({
        body: parsedBody.data.body,
        createdBy: new Types.ObjectId(request.organizer.id),
        createdAt: new Date(),
      });
      await registration.save();

      return reply.status(200).send({
        success: true,
        message: 'Registration configuration updated successfully',
        registration
      });

    } catch (error) {
      handleDbError(error, request, reply);
    }
  });

  app.post('/:eventId/attendees/bulk', async (request: FastifyRequest, reply: FastifyReply) => {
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

      const parsedBody = bulkAttendeeSchema.safeParse(request.body);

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

      if (event.status === EventStatus.CANCELLED) {
        logger.warn('Cannot perform bulk action on a cancelled event', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 409,
        });

        return reply.code(409).send({
          success: false,
          message: 'Cannot perform this action because the event is cancelled.',
        });
      }

      if (event.status === EventStatus.COMPLETED) {
        logger.warn('Cannot perform bulk action on a completed event', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 409,
        });

        return reply.code(409).send({
          success: false,
          message: 'Cannot perform this action because the event is already completed.',
        });
      }

      if (event.status === EventStatus.DRAFT) {
        logger.warn('Cannot perform bulk action on a draft event', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 409,
        });

        return reply.code(409).send({
          success: false,
          message: 'Cannot perform this action because the event is not published.',
        });
      }

      const registrations = await Registration.find({
        _id: { $in: parsedBody.data.registrationIds },
        eventId: event._id,
      });

      const foundIds = new Set(
        registrations.map((registration) => registration._id.toString())
      );
      
      const results: Results[] = [];

      const missingIds = parsedBody.data.registrationIds.filter((id) => !foundIds.has(id));
      missingIds.forEach((id) => {
        results.push({
          registrationId: new Types.ObjectId(id),
          success: false,
          message: 'Registration not found.',
        })
      })

      for (const registration of registrations) {
        let allowed = false;

        if (parsedBody.data.action === 'approve') {
          allowed =
            registration.status === RegistrationStatus.PENDING ||
            registration.status === RegistrationStatus.WAITLISTED;
        } else if (parsedBody.data.action === 'reject') {
          allowed =
            registration.status === RegistrationStatus.PENDING ||
            registration.status === RegistrationStatus.WAITLISTED;
        } else if (parsedBody.data.action === 'cancel') {
          allowed =
            registration.status === RegistrationStatus.PENDING ||
            registration.status === RegistrationStatus.CONFIRMED ||
            registration.status === RegistrationStatus.WAITLISTED;
        }

        if (!allowed) {
          results.push({
            registrationId: registration._id,
            success: false,
            message: 'Action is not allowed for the current registration status.',
          });
        }
        if (parsedBody.data.action === 'approve') {
          registration.status = RegistrationStatus.CONFIRMED;
        } else if (parsedBody.data.action === 'reject') {
          registration.status = RegistrationStatus.REJECTED;
        } else if (parsedBody.data.action === 'cancel') {
          registration.status = RegistrationStatus.CANCELLED;
        }

        await registration.save();

        results.push({
          registrationId: registration._id,
          success: true,
          message: `Registration ${parsedBody.data.action}d successfully.`,
        });
      }
      return reply.status(200).send({
        success: true,
        message: 'Event website configuration updated successfully',
        results
      });

    } catch (error) {
      handleDbError(error, request, reply);
    }
  });

  app.post('/:eventId/attendees/export', async (request: FastifyRequest, reply: FastifyReply) => {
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

      const registrations = await Registration.find({
        eventId: event._id, 
      })

      const answerFields = [
        ...new Set(
          registrations.flatMap((registration) =>
            Object.keys(registration.answers ?? {})
          )
        ),
      ];

      const headers = [
        'Registration ID',
        'Name',
        'Email',
        'Phone',
        'Institution',
        'Job Title',
        'Category',
        'Registration Status',
        'Payment Status',
        'Check-in Status',
        'Registered At',
        ...answerFields,
      ];

      const rows = registrations.map((registration) => [
        registration._id.toString(),
        registration.holderName,
        registration.holderEmail,
        registration.phone,
        registration.institution,
        registration.jobTitle,
        registration.participantCategory,
        registration.status,
        registration.paymentStatus,
        registration.checkInStatus,
        registration.createdAt.toISOString(),
        ...answerFields.map((field) =>
          registration.answers?.[field] ?? ''
        ),
      ]);

      const escapeCsv = (value: unknown) => {
        const stringValue = String(value ?? '');
        return `"${stringValue.replace(/"/g, '""')}"`;
      };

      const csvContent = [
        headers.map(escapeCsv).join(','),
        ...rows.map((row) => row.map(escapeCsv).join(',')),
      ].join('\n');

      const csvBuffer = Buffer.from(csvContent, 'utf-8');

      //TODO: Need to store these and give download link rather then in memory
      return reply
        .header('Content-Type', 'text/csv; charset=utf-8')
        .header(
          'Content-Disposition',
          `attachment; filename="${event.slug}-attendees.csv"`
        )
        .send(csvBuffer);

    } catch (error) {
      handleDbError(error, request, reply);
    }
  });

  //TODO: Have a conversation about this
  app.post('/:eventId/registrations/:registrationId/approve', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const parsed = reqistrationIdAndEventIdSchema.safeParse(request.params);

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

        const session = await mongoose.startSession();

        try {
          await session.withTransaction(async () => {
            const registration = await Registration.findOne({
              _id: parsed.data.registrationId,
              eventId: event._id,
            }).session(session);

            if (!registration) {
              throw new Error('REGISTRATION_NOT_FOUND');
            }

            if (
              registration.status !== RegistrationStatus.PENDING &&
              registration.status !== RegistrationStatus.WAITLISTED
            ) {
              throw new Error('INVALID_REGISTRATION_STATUS');
            }

            const updatedEvent = await Event.findOneAndUpdate(
              {
                _id: event._id,
                $expr: {
                  $lt: ['$registeredCount', '$capacity'],
                },
              },
              {
                $inc: { registeredCount: 1 },
              },
              {
                new: true,
                session,
              }
            );

            if (!updatedEvent) {
              throw new Error('EVENT_CAPACITY_FULL');
            }

            const ticketNum = generateTicketNumber()
            const qrToken = crypto.randomBytes(32).toString('base64url');
            const qrTokenHash = crypto
              .createHash('sha256')
              .update(qrToken)
              .digest('hex');

            const qrTokenEncrypted = encryptToken(qrToken);
            const verificationUrl = `${config.backend_url}/tickets/verify/${qrToken}`;
            const qrCode = await QRCode.toDataURL(verificationUrl, {
              errorCorrectionLevel: 'H',
              width: 400,
              margin: 2,
            });

            const ticket = new Ticket({
              ticketNumber: ticketNum,
              eventId: event._id,
              registrationId: registration._id,
              holderEmail: registration.holderEmail, 
              ticketTypeName: 'General Admission',
              status: TicketStatus.ACTIVE,
              qrTokenHash,
              qrTokenEncrypted,
              holderName: registration.holderName,
              issuedAt: new Date(),
            });

            await ticket.save({ session });
            registration.status = RegistrationStatus.CONFIRMED;
            registration.ticketId = ticket._id;
            registration.ticketNumber = ticketNum; 
            await registration.save({ session });

            await sendTicketEmail({
              email: registration.holderEmail,
              attendeeName: registration.holderName, 
              eventName: event.name, 
              ticketNumber: ticket.ticketNumber, 
              qrCode: qrCode
            })

            return reply.status(200).send({
              success: true, 
              messaege: "Ticket issued",
              ticketId: ticket._id
            })
          });

        } catch (error) {
          const message = (error as Error).message;

          if (message === 'REGISTRATION_NOT_FOUND') {
            logger.warn('No registration found', {
              method: request.method,
              route: request.routeOptions.url,
              statusCode: 404,
            });

            return reply.status(404).send({
              success: false,
              message: 'Registration not found.',
            });
          }

          if (message === 'INVALID_REGISTRATION_STATUS') {
            logger.warn('Registration cannot be approved in its current status', {
              method: request.method,
              route: request.routeOptions.url,
              statusCode: 409,
            });

            return reply.status(409).send({
              success: false,
              message: 'This registration cannot be approved in its current status.',
            });
          }

          if (message === 'EVENT_CAPACITY_FULL') {
            logger.warn('Event capacity has been reached', {
              method: request.method,
              route: request.routeOptions.url,
              statusCode: 409,
              eventId: event._id,
            });

            return reply.status(409).send({
              success: false,
              message: 'Event has reached its maximum capacity.',
            });
          }

          logger.error('Registration approval failed', {
            method: request.method,
            route: request.routeOptions.url,
            error: (error as Error).message,
            stack: (error as Error).stack,
          });

          return reply.status(500).send({
            success: false,
            message: 'Something went wrong. Please try again later.',
          });

        } finally {
          await session.endSession();
        }

    } catch (error) {
      handleDbError(error, request, reply);
    }
  });

  app.post('/:eventId/registrations/:registrationId/reject', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
       const parsed = reqistrationIdAndEventIdSchema.safeParse(request.params);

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

        const session = await mongoose.startSession();

        try {
          await session.withTransaction(async () => {
            const registration = await Registration.findOne({
              _id: parsed.data.registrationId,
              eventId: event._id,
            }).session(session);

            if (!registration) {
              throw new Error('REGISTRATION_NOT_FOUND');
            }

            if (
              registration.status !== RegistrationStatus.PENDING &&
              registration.status !== RegistrationStatus.WAITLISTED
            ) {
              throw new Error('INVALID_REGISTRATION_STATUS');
            }
            registration.status = RegistrationStatus.CANCELLED;
            await registration.save({ session });

            await sendRegistrationCancellationEmail({
              email: registration.holderEmail, 
              attendeeName: registration.holderName, 
              eventName: event.name
            })

            return reply.status(200).send({
              success: true, 
              message: "Ticket issued",
            })
          });

        } catch (error) {
          const message = (error as Error).message;

          if (message === 'REGISTRATION_NOT_FOUND') {
            logger.warn('No registration found', {
              method: request.method,
              route: request.routeOptions.url,
              statusCode: 404,
            });

            return reply.status(404).send({
              success: false,
              message: 'Registration not found.',
            });
          }

          if (message === 'INVALID_REGISTRATION_STATUS') {
            logger.warn('Registration cannot be cancelled in its current status', {
              method: request.method,
              route: request.routeOptions.url,
              statusCode: 409,
            });

            return reply.status(409).send({
              success: false,
              message: 'This registration cannot be cancelled in its current status.',
            });
          }

          logger.error('Registration cancelled failed', {
            method: request.method,
            route: request.routeOptions.url,
            error: (error as Error).message,
            stack: (error as Error).stack,
          });

          return reply.status(500).send({
            success: false,
            message: 'Something went wrong. Please try again later.',
          });

        } finally {
          await session.endSession();
        }

    } catch (error) {
      handleDbError(error, request, reply);
    }
  });

  app.get('/:eventId/ticket-types', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const parsed= eventIdSchema.safeParse(request.params);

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


      const ticketTypes = await TicketType.find({
        event: parsed.data.eventId
      })

      if(!ticketTypes){
        logger.warn('Ticket types does not exist', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
        });

        return reply.status(404).send({
          success: false,
          message: 'Ticket types does not exist',
        });
      }

      return reply.status(200).send({
        success: true, 
        message: "Ticket types fetched", 
        data: ticketTypes
      })

    } catch (error) {
      handleDbError(error, request, reply);
    }
  });

  app.post('/:eventId/ticket-types', async (request: FastifyRequest, reply: FastifyReply) => {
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

      const parsedBody = createTicketTypeSchema.safeParse(request.body);

      if (!parsedBody.success) {
        logger.warn('Event ID validation failed', {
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

      const ticketType = new TicketType({
        eventId: parsed.data.eventId,
        name: parsedBody.data.name,
        category: parsedBody.data.category,
        description: parsedBody.data.description,
        priceMinor: parsedBody.data.priceMinor,
        quantity: parsedBody.data.quantity,
        perks: parsedBody.data.perks,
        visibility: parsedBody.data.visibility,
        salesStartAt: parsedBody.data.salesStartAt,
        salesEndAt: parsedBody.data.salesEndAt,
      });

      await ticketType.save();

      return reply.status(200).send({
        success: true, 
        message: "Ticket types fetched", 
        ticketType
      })


    } catch (error) {
      handleDbError(error, request, reply);
    }
  });

  app.patch('/:eventId/ticket-types/:ticketTypeId', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const parsed = eventIdAndTicketIdSchema.safeParse(request.params);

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
      
      const parsedBody = updateTicketTypeSchema.safeParse(request.body);

      if (!parsedBody.success) {
        logger.warn('Event ID validation failed', {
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

      const ticketType = await TicketType.findOne({
        _id: parsed.data.ticketTypeId,
        eventId: parsed.data.eventId, 
      })

      if (!ticketType) {
        logger.warn('No ticketType found', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
        });

        return reply.status(404).send({
          success: false,
          message: 'ticketType not found',
        });
      }

      Object.assign(ticketType, parsedBody.data);
      await ticketType.save();

      return reply.status(200).send({
        success: true,
        message: 'ticketType updated',
        ticketType
      });

    } catch (error) {
      handleDbError(error, request, reply);
    }
  });

  app.get('/:eventId/tickets', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const parsed = eventIdAndTicketIdSchema.safeParse(request.params);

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

      const tickets = await Ticket.find({
        eventId: parsed.data.eventId
      })

      return reply.status(200).send({
        success: true,
        message: 'Tickets fetched successfully',
        tickets
      });

    } catch (error) {
      handleDbError(error, request, reply);
    }
  });

  app.post('/:eventId/tickets/:ticketId/revoke', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
       const parsed = eventIdAndTicketIdSchema.safeParse(request.params);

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

        const session = await mongoose.startSession();

        try {
          await session.withTransaction(async () => {
            const ticket = await Ticket.findOne({
              _id: parsed.data.ticketTypeId,
              eventId: event._id,
            }).session(session);

            if (!ticket) {
              throw new Error('TICKET_NOT_FOUND');
            }

            if (
              ticket.status !== TicketStatus.ACTIVE
            ) {
              throw new Error('INVALID_TICKET_STATUS');
            }
            ticket.status = TicketStatus.REVOKED;
            await ticket.save({ session });

            await sendTicketRevokedEmail({
              email: ticket.holderEmail, 
              attendeeName: ticket.holderName, 
              eventName: event.name,
              ticketNumber: ticket.ticketNumber
            })

            return reply.status(200).send({
              success: true, 
              message: "Ticket issued",
            })
          });

        } catch (error) {
          const message = (error as Error).message;

          if (message === 'TICKET_NOT_FOUND') {
            logger.warn('No ticket found', {
              method: request.method,
              route: request.routeOptions.url,
              statusCode: 404,
            });

            return reply.status(404).send({
              success: false,
              message: 'ticket not found.',
            });
          }

          if (message === 'INVALID_TICKET_STATUS') {
            logger.warn('ticket cannot be revoked in its current status', {
              method: request.method,
              route: request.routeOptions.url,
              statusCode: 409,
            });

            return reply.status(409).send({
              success: false,
              message: 'This ticket cannot be revoked in its current status.',
            });
          }

          logger.error('Ticket revoked failed', {
            method: request.method,
            route: request.routeOptions.url,
            error: (error as Error).message,
            stack: (error as Error).stack,
          });

          return reply.status(500).send({
            success: false,
            message: 'Something went wrong. Please try again later.',
          });

        } finally {
          await session.endSession();
        }

    } catch (error) {
      handleDbError(error, request, reply);
    }
  });

  app.post('/:eventId/tickets/:ticketId/reissue', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
        const parsed = eventIdAndTicketIdSchema.safeParse(request.params);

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

        const session = await mongoose.startSession();

        try {
          await session.withTransaction(async () => {
            const ticket = await Ticket.findOne({
              _id: parsed.data.ticketTypeId,
              eventId: event._id,
            }).session(session);

            if (!ticket) {
              throw new Error('TICKET_NOT_FOUND');
            }

            const registration = await Registration.findById(ticket.registrationId).session(session);

            if (!registration) {
              return reply.code(404).send({
                success: false,
                message: 'Registration not found.',
              });
            }

            if (
              ticket.status !== TicketStatus.ACTIVE
            ) {
              throw new Error('INVALID_TICKET_STATUS');
            }

            const qrToken = crypto.randomBytes(32).toString('base64url');
            const qrTokenHash = crypto
              .createHash('sha256')
              .update(qrToken)
              .digest('hex');

            const qrTokenEncrypted = encryptToken(qrToken);
            const verificationUrl = `${config.backend_url}/tickets/verify/${qrToken}`;
            const qrCode = await QRCode.toDataURL(verificationUrl, {
              errorCorrectionLevel: 'H',
              width: 400,
              margin: 2,
            });
            
            ticket.qrTokenHash  = qrTokenHash
            ticket.qrTokenEncrypted = qrTokenEncrypted
            await ticket.save({ session });

            await sendReisueEmail({
              email: registration.holderEmail,
              attendeeName: registration.holderName, 
              eventName: event.name, 
              ticketNumber: ticket.ticketNumber, 
              qrCode: qrCode
            })

            return reply.status(200).send({
              success: true, 
              message: "Ticket  re-issued",
            })
          });

        } catch (error) {
          const message = (error as Error).message;

          if (message === 'TICKET_NOT_FOUND') {
            logger.warn('No ticket found', {
              method: request.method,
              route: request.routeOptions.url,
              statusCode: 404,
            });

            return reply.status(404).send({
              success: false,
              message: 'ticket not found.',
            });
          }

          if (message === 'INVALID_TICKET_STATUS') {
            logger.warn('ticket cannot be revoked in its current status', {
              method: request.method,
              route: request.routeOptions.url,
              statusCode: 409,
            });

            return reply.status(409).send({
              success: false,
              message: 'This ticket cannot be revoked in its current status.',
            });
          }

          logger.error('Ticket revoked failed', {
            method: request.method,
            route: request.routeOptions.url,
            error: (error as Error).message,
            stack: (error as Error).stack,
          });

          return reply.status(500).send({
            success: false,
            message: 'Something went wrong. Please try again later.',
          });

        } finally {
          await session.endSession();
        }

    } catch (error) {
      handleDbError(error, request, reply);
    }
  });

  app.get('/:eventId/orders', async (request: FastifyRequest, reply: FastifyReply) => {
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


      const orders = await Order.find({
        eventId: parsed.data.eventId
      }).populate('items')

      return reply.status(200).send({
        success: true, 
        message: "Order fetched", 
        orders
      })

    } catch (error) {
      handleDbError(error, request, reply);
    }
  });
}