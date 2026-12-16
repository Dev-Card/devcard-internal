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
  updateTicketTypeSchema,
  createDiscountSchema,
  eventIdAndEntryIdSchema,
  checkInSchema, 
  manualCheckInSchema, 
  createAgendaSchema, 
  createSpeakerSchema,
  createWorkshopSchema,
  workshopRegistrationAndEventParamsSchema,
  sessionRegistrationParamsSchema,
  updateSessionRegistrationSchema,
  createSponsorSchema, 
  createVolunteerSchema,
  updateVolunteerSchema,
  eventIdAndVolunteerIdSchema,
  createVolunteerShiftSchema,
  createVolunteerTaskSchema,
  eventIdAndTaskIdSchema,
  updateVolunteerTaskSchema,
  createCommunicationSchema,
  eventIdAndCertificateIdSchema,
  generateCertificatesSchema,
  createBadgePrintJobSchema,
  createSpeakerApplicationSchema,
  createSponsorApplicationSchema,
  addEventRoleSchema,
  deleteEventRoleParamsSchema,
  updateEventMemberRoleSchema,
  eventMemberParamsSchema,
  eventIdAndSessionIdSchema,
  updateAgendaSessionSchema,
  updateSpeakerFormSchema,
  speakerInvitationSchema,
  speakerApplicationParamsSchema,
  updateSponsorFormSchema,
  sponsorApplicationParamsSchema,
  createAgendaTrackSchema,
  communicationTestSchema,
  communicationParamsSchema,
  createBadgeDesignSchema
 } from '../validations/event.validation';
import mongoose from 'mongoose'
import { Types } from 'mongoose';
import Event from '../models/event.models';
import {
  EventStatus,
  RegistrationMode,
  RegistrationStatus,
  VolunteerTaskStatus,
  TicketStatus,
  SessionRegistrationStatus,
  WaitlistStatus,
  CheckInStatus,
  VolunteerStatus,
  VolunteerSelectionStatus,
  VolunteerEligibility,
  Role,
  VolunteerTaskPriority,
  VolunteerSource,
  CommunicationChannel, 
  CommunicationStatus,
  CertificateStatus,
  CertificateTemplateStatus,
  EventRole,
  SpeakerApplicationStatus,
  SpeakerInvitationStatus,
  SponsorApplicationStatus,
  SponserInvitationStatus,
  DiscountType,
  OrderStatus,
  BadgeStatus
} from '../models/types';

import crypto from 'node:crypto';
import QRCode from 'qrcode';
import config from '../config';
import { encryptToken } from '../utils/encryption';
import { registerEventGuard } from '../utils/eventGuard';

import {
  sendEventCancellationEmail,
  sendTicketEmail,
  sendRegistrationCancellationEmail,
  sendTicketRevokedEmail,
  sendReisueEmail,
  sendSpeakerInvitationEmail,
  sendSponsorInvitationEmail,
  sendCommunicationTestEmail
} from '../services/emailService';
import { bounded } from './bouded';

import Order from '../models/order.model';
import RegistrationForm from '../models/registrationForm.model';
import Registration from '../models/registration.model';
import { Organizer } from '../models/organiser.model';
import Workshop from '../models/workshop.model';
import WorkshopRegistration from '../models/workshopRegistration.model';
import Ticket from '../models/ticket.model';
import TicketType from '../models/ticketType.model';
import DiscountCode from '../models/discount.model';
import type { IDiscountCode } from '../models/discount.model';
import WaitlistEntry from '../models/waitlist-entry.model';
import Speaker from '../models/speaker.model';
import Agenda from '../models/agenta.model';
import SessionRegistration from '../models/session-registration.model';
import { SponsorTier } from '../models/SponsorTier.model';
import { Sponsor } from '../models/Sponsor.model';
import { SponsorAnalytics } from '../models/SponsorAnalytics.model';
import { VolunteerTask } from '../models/volunteerTask.model';
import { Volunteer } from '../models/volunteer.model';
import { VolunteerShift } from '../models/volunteerShift.model';
import Communication from '../models/communication.model';
import { CertificateTemplate } from '../models/certificateTemplate.model';
import { Certificate } from '../models/certificate.model';
import { CertificateIssueJob } from '../models/certificateIssueJob';
import { BadgePrintJob } from '../models/BadgePrintJob.model';
import { SpeakerForm } from '../models/speaker-form.model';
import { SpeakerApplication } from '../models/speaker-application.model';
import { SponsorApplication } from '../models/sponsor-application.model';
import { SponsorFormConfig } from '../models/sponsor-form.model';
import AgendaTrack from '../models/agendaTrack.model';
import { BadgeDesign } from '../models/badgeDesign.model';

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

  app.get('/all',{preHandler: authenticateOrganizer},  async(request: FastifyRequest, reply: FastifyReply) => {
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
      holderName: request.organizer.name,
      holderEmail: userDetails?.email,
      phone : userDetails?.phoneNumber, 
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
            ownerUserId: request.organizer.id,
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
                ownerUserId: request.organizer.id,
                holderName: request.organizer.name,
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
        ownerUserId: request.organizer.id,
        eventId: event._id
      }).session(session);

      if(!existingRegistration){
        await Registration.create(
          [{
            eventId: event._id,
            ownerUserId: request.organizer.id,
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

  app.get('/:slug/venue',{ preHandler: authenticateOrganizer }, async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsed = slugSchema.safeParse(request.params);

        if (!parsed.success) {
          logger.warn('venue params validation failed', {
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
          status: { $nin: excludedStatuses },
          isVerified: true,
        });

        if (!event) {
          logger.warn('event not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
          });

          return reply.status(404).send({
            success: false,
            message: 'Event not found',
          });
        }

        logger.info('venue fetched successfully', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
          eventId: event.id,
        });

        return reply.status(200).send({
          success: true,
          message: 'Venue fetched successfully',
          data: event.venue,
        });
      } catch (error) {
        logger.error('failed to fetch venue', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  app.get('/:slug/ticket-types', {preHandler: authenticateOrganizer}, async(request: FastifyRequest, reply: FastifyReply) => {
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

    const ticketType = await TicketType.find({
      eventId: event._id
    })

    return reply.status(200).send({
      success: true, 
      message: "Ticket type found", 
      ticketType
    })
    } catch (error) {
      handleDbError(error, request, reply)
    }
  })
  
  app.get('/:slug/speaker-form', {preHandler: authenticateOrganizer}, async(request: FastifyRequest, reply: FastifyReply) => {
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

    const speakerForm = await SpeakerForm.findOne({
      eventId: event._id
    })

    if(!speakerForm){
      logger.warn('Speaker form not found for event',{
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 404,
        eventId: event._id
      })

      return reply.status(404).send({
        success: false, 
        message: 'Speaker form not found for event', 
      })
    }

    return reply.status(200).send({
      success: true, 
      message: "Event found", 
      speakerForm
    })
    } catch (error) {
      handleDbError(error, request, reply)
    }
  })

  app.post(
    '/:slug/speaker-applications',
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsedParams = slugSchema.safeParse(request.params);

        if (!parsedParams.success) {
          logger.warn('speaker application params validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            error: parsedParams.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'Validation failed',
            message: parsedParams.error.flatten(),
          });
        }

        const parsedBody = createSpeakerApplicationSchema.safeParse(
          request.body,
        );

        if (!parsedBody.success) {
          logger.warn('speaker application validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            error: parsedBody.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'Validation failed',
            message: parsedBody.error.flatten(),
          });
        }

        const event = await Event.findOne({
          slug: parsedParams.data.slug,
          status: { $nin: excludedStatuses },
          isVerified: true,
        });

        if (!event) {
          logger.warn('speaker application event not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
          });

          return reply.status(404).send({
            success: false,
            error: 'Not found',
            message: 'Event not found',
          });
        }

        const speakerForm = await SpeakerForm.findOne({
          eventId: event._id,
          enabled: true,
        });

        if (!speakerForm) {
          logger.warn('speaker application form unavailable', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
            eventId: event.id,
          });

          return reply.status(404).send({
            success: false,
            error: 'Not found',
            message: 'Speaker applications are not currently available for this event.',
          });
        }

        if (
          speakerForm.deadline &&
          speakerForm.deadline.getTime() < Date.now()
        ) {
          logger.warn('speaker application deadline passed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            eventId: event.id,
          });

          return reply.status(400).send({
            success: false,
            error: 'Application closed',
            message: 'The speaker application deadline has passed.',
          });
        }

        const speakerApplication = await SpeakerApplication.create({
          eventId: event._id,
          ...parsedBody.data,
        });

        logger.info('speaker application submitted', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 201,
          eventId: event.id,
          applicationId: speakerApplication.id,
        });

        return reply.status(201).send({
          success: true,
          message: 'Speaker application submitted successfully.',
          data: speakerApplication,
        });
      } catch (error) {
        logger.error('failed to submit speaker application', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  app.get('/:slug/sponsors', {preHandler: authenticateOrganizer}, async(request: FastifyRequest, reply: FastifyReply) => {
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

    const sponsors = await Sponsor.find({
      eventId: event._id
    })

    return reply.status(200).send({
      success: true, 
      message: "Sponsor found", 
      sponsors
    })
    } catch (error) {
      handleDbError(error, request, reply)
    }
  })

  app.get('/:slug/sponsor-form', {preHandler: authenticateOrganizer}, async(request: FastifyRequest, reply: FastifyReply) => {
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

    const sponsorForm = await SponsorFormConfig.findOne({
      eventId: event._id,
    });

    if(!sponsorForm){
      logger.warn('Sponsor form not found',{
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 404,
      })

      return reply.status(404).send({
        success: false, 
        message: 'Sponsor form not found', 
      })
    }

    return reply.status(200).send({
      success: true, 
      message: "Sponsor form found", 
      sponsorForm
    })
    } catch (error) {
      handleDbError(error, request, reply)
    }
  })

  app.post(
    '/:slug/sponsor-applications',
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsedParams = slugSchema.safeParse(request.params);

        if (!parsedParams.success) {
          logger.warn('sponsor application params validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            error: parsedParams.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'Validation failed',
            message: parsedParams.error.flatten(),
          });
        }

        const parsedBody = createSponsorApplicationSchema.safeParse(
          request.body,
        );

        if (!parsedBody.success) {
          logger.warn('sponsor application validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            error: parsedBody.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'Validation failed',
            message: parsedBody.error.flatten(),
          });
        }

        const event = await Event.findOne({
          slug: parsedParams.data.slug,
          status: { $nin: excludedStatuses },
          isVerified: true,
        });

        if (!event) {
          logger.warn('sponsor application event not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
          });

          return reply.status(404).send({
            success: false,
            message: 'Event not found',
          });
        }

        const sponsorApplication = await SponsorApplication.create({
          eventId: event._id,
          ...parsedBody.data,
        });

        logger.info('sponsor application submitted', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 201,
          eventId: event.id,
          applicationId: sponsorApplication.id,
        });

        return reply.status(201).send({
          success: true,
          message: 'Sponsor application submitted successfully',
          data: sponsorApplication,
        });
      } catch (error) {
        logger.error('failed to submit sponsor application', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );
}

export async function eventRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', authenticateOrganizer);
  registerEventGuard(app);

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

  //TODO: On HOLD require postgres
  app.post('/:eventId/orders/:orderId/refund', async (request: FastifyRequest, reply: FastifyReply) => {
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

    } catch (error) {
      handleDbError(error, request, reply);
    }
  });

  app.get('/:eventId/discounts', async (request: FastifyRequest, reply: FastifyReply) => {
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


      const discount = await DiscountCode.find({
        eventId: parsed.data.eventId
      })

      if (!discount) {
        logger.warn('No discound found', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
        });

        return reply.status(404).send({
          success: false,
          message: 'Discount not found',
        });
      }

      return reply.status(200).send({
        success: true, 
        message: "Discount fetched", 
        discount
      })

    } catch (error) {
      handleDbError(error, request, reply);
    }
  });

  app.post('/:eventId/discounts', async (request: FastifyRequest, reply: FastifyReply) => {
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

      const parsedBody = createDiscountSchema.safeParse(request.body);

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
      const {
        code,
        applicableTicketTypes,
        ...discountData
      } = parsedBody.data;

      const normalizedCode = code.toUpperCase();

      if (applicableTicketTypes.length > 0) {
        const ticketTypeCount = await TicketType.countDocuments({
          _id: { $in: applicableTicketTypes },
          eventId: parsed.data.eventId,
        });

        if (ticketTypeCount !== new Set(applicableTicketTypes).size) {
          return reply.code(400).send({
            success: false,
            message: 'One or more ticket types are invalid for this event.',
          });
        }
      }

      const discount = new DiscountCode({
        ...discountData,
        eventId: parsed.data.eventId,
        code: normalizedCode,
        applicableTicketTypes,
        usedCount: 0,
      });

      await discount.save();
      return reply.code(201).send({
        success: true,
        message: 'Discount created successfully.',
        data: discount,
      });
    } catch (error) {
      handleDbError(error, request, reply);
    }
  });

  app.get('/:eventId/waitlist', async (request: FastifyRequest, reply: FastifyReply) => {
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


      const waitlist = await WaitlistEntry.find({
        eventId: parsed.data.eventId
      })

      return reply.code(200).send({
        success: true,
        data: waitlist,
      });
    } catch (error) {
      handleDbError(error, request, reply);
    }
  });

  app.post('/:eventId/waitlist/:entryId/promote', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const parsed = eventIdAndEntryIdSchema.safeParse(request.params);

      if (!parsed.success) {
        logger.warn('Event ID or entry ID validation failed', {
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

      const { eventId, entryId } = parsed.data;

      const event = await Event.findById(eventId);

      if (!event) {
        logger.warn('No event found', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
          eventId,
        });

        return reply.status(404).send({
          success: false,
          message: 'Event not found',
        });
      }

      const entry = await WaitlistEntry.findOne({
        _id: entryId,
        eventId,
      });

      if (!entry) {
        logger.warn('Waitlist entry not found', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
          eventId,
          entryId,
        });

        return reply.status(404).send({
          success: false,
          message: 'Waitlist entry not found',
        });
      }

      if (entry.status !== WaitlistStatus.WAITING) {
        logger.warn('Waitlist entry cannot be promoted', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 409,
          eventId,
          entryId,
          currentStatus: entry.status,
        });

        return reply.status(409).send({
          success: false,
          message: 'This waitlist entry cannot be promoted.',
        });
      }

      const registration = await Registration.create({
        eventId: event._id,
        holderName: entry.name,
        holderEmail: entry.email,
        answers: {},
        status: RegistrationStatus.PENDING,
        participantCategory: 'Attendee',
      });

      entry.status = WaitlistStatus.OFFERED;
      entry.registrationId = registration._id;
      entry.offerExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

      await entry.save();

      logger.info('Waitlist entry promoted successfully', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 200,
        eventId,
        entryId,
        registrationId: registration._id.toString(),
        waitlistStatus: entry.status,
      });

      return reply.status(200).send({
        success: true,
        message: 'Waitlist offer created successfully.',
        data: {
          id: entry._id.toString(),
          eventId: entry.eventId.toString(),
          name: entry.name,
          email: entry.email,
          position: entry.position,
          status: entry.status,
          createdAt: entry.createdAt.toISOString(),
          offerExpiresAt: entry.offerExpiresAt.toISOString(),
          registrationId: registration._id.toString(),
        },
      });

    } catch (error) {
      logger.error('Failed to promote waitlist entry', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      handleDbError(error, request, reply);
    }
  });

  app.get('/:eventId/checkins/summary', async (request: FastifyRequest, reply: FastifyReply) => {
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

      const { eventId } = parsed.data;

      const event = await Event.findById(eventId);

      if (!event) {
        logger.warn('No event found for check-in summary', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
          eventId,
        });

        return reply.status(404).send({
          success: false,
          message: 'Event not found',
        });
      }

      const [summary] = await Registration.aggregate([
        {
          $match: {
            eventId: event._id,
            status: RegistrationStatus.CONFIRMED,
          },
        },
        {
          $group: {
            _id: null,
            totalRegistrations: { $sum: 1 },
            checkedIn: {
              $sum: {
                $cond: [
                  { $eq: ['$checkInStatus', CheckInStatus.CHECKED_IN] },
                  1,
                  0,
                ],
              },
            },
          },
        },
        {
          $project: {
            _id: 0,
            totalRegistrations: 1,
            checkedIn: 1,
            notCheckedIn: {
              $subtract: ['$totalRegistrations', '$checkedIn'],
            },
            checkInPercentage: {
              $cond: [
                { $eq: ['$totalRegistrations', 0] },
                0,
                {
                  $multiply: [
                    { $divide: ['$checkedIn', '$totalRegistrations'] },
                    100,
                  ],
                },
              ],
            },
          },
        },
      ]);

      const data = summary ?? {
        totalRegistrations: 0,
        checkedIn: 0,
        notCheckedIn: 0,
        checkInPercentage: 0,
      };

      logger.info('Check-in summary fetched successfully', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 200,
        eventId,
        totalRegistrations: data.totalRegistrations,
        checkedIn: data.checkedIn,
        notCheckedIn: data.notCheckedIn,
      });

      return reply.status(200).send({
        success: true,
        message: 'Check-in summary fetched successfully.',
        data,
      });

    } catch (error) {
      logger.error('Failed to fetch check-in summary', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      handleDbError(error, request, reply);
    }
  });

  app.post('/:eventId/checkins', async (request: FastifyRequest, reply: FastifyReply) => {
    const session = await mongoose.startSession();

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

      const parsedBody = checkInSchema.safeParse(request.body);

      if (!parsedBody.success) {
        logger.warn('QR token validation failed', {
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

      const { eventId } = parsed.data;
      const { qrToken } = parsedBody.data;

      const event = await Event.findById(eventId);

      if (!event) {
        logger.warn('No event found', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
          eventId,
        });

        return reply.status(404).send({
          success: false,
          message: 'Event not found',
        });
      }

      if (!event.checkInOpen) {
        logger.warn('Check-in is currently closed for this event', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 403,
          eventId,
        });

        return reply.status(403).send({
          success: false,
          message: 'Check-in is currently closed for this event.',
        });
      }

      const qrTokenHash = crypto
        .createHash('sha256')
        .update(qrToken)
        .digest('hex');

      session.startTransaction();

      const ticket = await Ticket.findOne({
        qrTokenHash,
        eventId,
      }).session(session);

      if (!ticket) {
        await session.abortTransaction();

        logger.warn('Invalid ticket QR token', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
          eventId,
        });

        return reply.status(404).send({
          success: false,
          message: 'Invalid ticket or QR code.',
        });
      }

      if (ticket.status !== TicketStatus.ACTIVE) {
        await session.abortTransaction();

        logger.warn('Ticket is not active', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 409,
          eventId,
          ticketId: ticket._id.toString(),
          ticketStatus: ticket.status,
        });

        return reply.status(409).send({
          success: false,
          message: 'This ticket is no longer valid for check-in.',
        });
      }

      const registration = await Registration.findById(
        ticket.registrationId
      ).session(session);

      if (!registration) {
        await session.abortTransaction();

        logger.warn('Registration not found for ticket', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
          eventId,
          ticketId: ticket._id.toString(),
        });

        return reply.status(404).send({
          success: false,
          message: 'Registration not found.',
        });
      }

      if (registration.status !== RegistrationStatus.CONFIRMED) {
        await session.abortTransaction();

        logger.warn('Registration is not confirmed', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 409,
          eventId,
          registrationId: registration._id.toString(),
          registrationStatus: registration.status,
        });

        return reply.status(409).send({
          success: false,
          message: 'Registration is not confirmed.',
        });
      }

      if (registration.checkInStatus === CheckInStatus.CHECKED_IN) {
        await session.abortTransaction();

        logger.warn('Attendee has already checked in', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 409,
          eventId,
          registrationId: registration._id.toString(),
          ticketId: ticket._id.toString(),
        });

        return reply.status(409).send({
          success: false,
          message: 'Attendee has already checked in.',
        });
      }

      registration.checkInStatus = CheckInStatus.CHECKED_IN;
      ticket.status = TicketStatus.USED;
      ticket.checkedInAt = new Date();

      await registration.save({ session });
      await ticket.save({ session });

      await session.commitTransaction();

      logger.info('Attendee checked in successfully', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 200,
        eventId,
        registrationId: registration._id.toString(),
        ticketId: ticket._id.toString(),
        ticketNumber: ticket.ticketNumber,
      });

      return reply.status(200).send({
        success: true,
        message: 'Attendee checked in successfully.',
        data: {
          registrationId: registration._id.toString(),
          ticketId: ticket._id.toString(),
          ticketNumber: ticket.ticketNumber,
          attendeeName: registration.holderName,
          attendeeEmail: registration.holderEmail,
          checkInStatus: registration.checkInStatus,
          ticketStatus: ticket.status,
          checkedInAt: ticket.checkedInAt,
        },
      });

    } catch (error) {
      if (session.inTransaction()) {
        await session.abortTransaction();
      }

      logger.error('Failed to check in attendee', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      handleDbError(error, request, reply);

    } finally {
      await session.endSession();
    }
  });

  app.post('/:eventId/checkins/manual', async (request: FastifyRequest, reply: FastifyReply) => {
    const session = await mongoose.startSession();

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

      const parsedBody = manualCheckInSchema.safeParse(request.body);

      if (!parsedBody.success) {
        logger.warn('Manual check-in validation failed', {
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

      const { eventId } = parsed.data;
      const { registrationId } = parsedBody.data;

      const event = await Event.findById(eventId);

      if (!event) {
        logger.warn('No event found', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
          eventId,
        });

        return reply.status(404).send({
          success: false,
          message: 'Event not found',
        });
      }

      if (!event.checkInOpen) {
        logger.warn('Check-in is currently closed for this event', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 403,
          eventId,
        });

        return reply.status(403).send({
          success: false,
          message: 'Check-in is currently closed for this event.',
        });
      }

      session.startTransaction();

      const registration = await Registration.findOne({
        _id: registrationId,
        eventId,
        status: RegistrationStatus.CONFIRMED,
      }).session(session);

      if (!registration) {
        await session.abortTransaction();

        logger.warn('Confirmed registration not found', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
          eventId,
          registrationId,
        });

        return reply.status(404).send({
          success: false,
          message: 'Confirmed registration not found.',
        });
      }

      if (registration.checkInStatus === CheckInStatus.CHECKED_IN) {
        await session.abortTransaction();

        logger.warn('Attendee has already checked in', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 409,
          eventId,
          registrationId,
        });

        return reply.status(409).send({
          success: false,
          message: 'Attendee has already checked in.',
        });
      }

      const ticket = await Ticket.findOne({
        registrationId,
        eventId,
        status: TicketStatus.ACTIVE,
      }).session(session);

      if (!ticket) {
        await session.abortTransaction();

        logger.warn('Active ticket not found for registration', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
          eventId,
          registrationId,
        });

        return reply.status(404).send({
          success: false,
          message: 'Active ticket not found.',
        });
      }

      registration.checkInStatus = CheckInStatus.CHECKED_IN;
      ticket.status = TicketStatus.USED;
      ticket.checkedInAt = new Date();

      await registration.save({ session });
      await ticket.save({ session });

      await session.commitTransaction();

      logger.info('Attendee manually checked in successfully', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 200,
        eventId,
        registrationId,
        ticketId: ticket._id.toString(),
        ticketNumber: ticket.ticketNumber,
      });

      return reply.status(200).send({
        success: true,
        message: 'Attendee manually checked in successfully.',
        data: {
          registrationId: registration._id.toString(),
          ticketId: ticket._id.toString(),
          ticketNumber: ticket.ticketNumber,
          attendeeName: registration.holderName,
          attendeeEmail: registration.holderEmail,
          checkInStatus: registration.checkInStatus,
          ticketStatus: ticket.status,
          checkedInAt: ticket.checkedInAt,
        },
      });

    } catch (error) {
      if (session.inTransaction()) {
        await session.abortTransaction();
      }

      logger.error('Failed to manually check in attendee', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      handleDbError(error, request, reply);

    } finally {
      await session.endSession();
    }
  });

  app.get('/:eventId/checkin-manifest', async (request: FastifyRequest, reply: FastifyReply) => {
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

      const { eventId } = parsed.data;

      const event = await Event.findById(eventId);

      if (!event) {
        logger.warn('No event found for check-in manifest', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
          eventId,
        });

        return reply.status(404).send({
          success: false,
          message: 'Event not found',
        });
      }

      const registrations = await Registration.find({
        eventId,
        status: RegistrationStatus.CONFIRMED,
      }).sort({ createdAt: 1 }).lean();

      const registrationIds = registrations.map(
        (registration) => registration._id
      );

      const tickets = await Ticket.find({
        eventId,
        registrationId: { $in: registrationIds },
      }).lean();

      const ticketMap = new Map(
        tickets.map((ticket) => [
          ticket.registrationId.toString(),
          ticket,
        ])
      );

      const manifest = registrations.map((registration) => {
        const ticket = ticketMap.get(registration._id.toString());

        return {
          registrationId: registration._id.toString(),
          attendeeName: registration.holderName,
          attendeeEmail: registration.holderEmail,
          phone: registration.phone,
          institution: registration.institution,
          ticketNumber: ticket?.ticketNumber ?? null,
          ticketStatus: ticket?.status ?? null,
          checkInStatus: registration.checkInStatus,
          checkedInAt: ticket?.checkedInAt ?? null,
        };
      });

      logger.info('Check-in manifest fetched successfully', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 200,
        eventId,
        totalAttendees: manifest.length,
      });

      return reply.status(200).send({
        success: true,
        message: 'Check-in manifest fetched successfully.',
        data: {
          eventId: event._id.toString(),
          eventName: event.name,
          totalAttendees: manifest.length,
          attendees: manifest,
        },
      });

    } catch (error) {
      logger.error('Failed to fetch check-in manifest', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      handleDbError(error, request, reply);
    }
  });

  app.get('/:eventId/analytics/summary', async (request: FastifyRequest, reply: FastifyReply) => {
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

      const { eventId } = parsed.data;

      const event = await Event.findById(eventId);

      if (!event) {
        logger.warn('No event found for analytics summary', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
          eventId,
        });

        return reply.status(404).send({
          success: false,
          message: 'Event not found',
        });
      }

      const [
        registrationStats,
        totalTickets,
        activeTickets,
        usedTickets,
        totalOrders,
      ] = await Promise.all([
        Registration.aggregate([
          {
            $match: {
              eventId: event._id,
            },
          },
          {
            $group: {
              _id: null,

              totalRegistrations: { $sum: 1 },

              confirmed: {
                $sum: {
                  $cond: [
                    { $eq: ['$status', RegistrationStatus.CONFIRMED] },
                    1,
                    0,
                  ],
                },
              },

              pending: {
                $sum: {
                  $cond: [
                    { $eq: ['$status', RegistrationStatus.PENDING] },
                    1,
                    0,
                  ],
                },
              },

              waitlisted: {
                $sum: {
                  $cond: [
                    { $eq: ['$status', RegistrationStatus.WAITLISTED] },
                    1,
                    0,
                  ],
                },
              },

              checkedIn: {
                $sum: {
                  $cond: [
                    { $eq: ['$checkInStatus', CheckInStatus.CHECKED_IN] },
                    1,
                    0,
                  ],
                },
              },
            },
          },
          {
            $project: {
              _id: 0,
              totalRegistrations: 1,
              confirmed: 1,
              pending: 1,
              waitlisted: 1,
              checkedIn: 1,
              notCheckedIn: {
                $subtract: ['$confirmed', '$checkedIn'],
              },
            },
          },
        ]),

        Ticket.countDocuments({ eventId }),

        Ticket.countDocuments({
          eventId,
          status: TicketStatus.ACTIVE,
        }),

        Ticket.countDocuments({
          eventId,
          status: TicketStatus.USED,
        }),

        Order.countDocuments({ eventId }),
      ]);

      const registrationData = registrationStats[0] ?? {
        totalRegistrations: 0,
        confirmed: 0,
        pending: 0,
        waitlisted: 0,
        checkedIn: 0,
        notCheckedIn: 0,
      };

      const checkInPercentage =
        registrationData.confirmed > 0
          ? Number(
              (
                (registrationData.checkedIn / registrationData.confirmed) *
                100
              ).toFixed(2)
            )
          : 0;

      const registrationPercentage =
        event.capacity > 0
          ? Number(
              (
                (registrationData.confirmed / event.capacity) *
                100
              ).toFixed(2)
            )
          : 0;

      logger.info('Event analytics summary fetched successfully', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 200,
        eventId,
        totalRegistrations: registrationData.totalRegistrations,
        totalTickets,
        totalOrders,
      });

      return reply.status(200).send({
        success: true,
        message: 'Event analytics summary fetched successfully.',
        data: {
          event: {
            id: event._id.toString(),
            name: event.name,
            capacity: event.capacity,
            registeredCount: event.registeredCount,
          },

          registrations: {
            total: registrationData.totalRegistrations,
            confirmed: registrationData.confirmed,
            pending: registrationData.pending,
            waitlisted: registrationData.waitlisted,
            registrationPercentage,
          },

          checkIns: {
            checkedIn: registrationData.checkedIn,
            notCheckedIn: registrationData.notCheckedIn,
            checkInPercentage,
          },

          tickets: {
            total: totalTickets,
            active: activeTickets,
            used: usedTickets,
          },

          orders: {
            total: totalOrders,
          },
        },
      });

    } catch (error) {
      logger.error('Failed to fetch event analytics summary', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      handleDbError(error, request, reply);
    }
  });

  app.post('/:eventId/agenda', async (request: FastifyRequest, reply: FastifyReply) => {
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

      const parsedBody = createAgendaSchema.safeParse(request.body);

      if (!parsedBody.success) {
        logger.warn('Agenda validation failed', {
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

      const { eventId } = parsed.data;

      const {
        title,
        description,
        startTime,
        endTime,
        location,
        speakerIds,
        order,
      } = parsedBody.data;

      const event = await Event.findById(eventId);

      if (!event) {
        logger.warn('No event found for agenda creation', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
          eventId,
        });

        return reply.status(404).send({
          success: false,
          message: 'Event not found',
        });
      }

      if (startTime < event.startsAt || endTime > event.endsAt) {
        logger.warn('Agenda timing is outside event duration', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 400,
          eventId,
        });

        return reply.status(400).send({
          success: false,
          message: 'Agenda timing must be within the event duration.',
        });
      }

      if (speakerIds.length > 0) {
        const speakerCount = await Speaker.countDocuments({
          _id: { $in: speakerIds },
        });

        if (speakerCount !== new Set(speakerIds).size) {
          logger.warn('Invalid speaker IDs provided for agenda', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            eventId,
          });

          return reply.status(400).send({
            success: false,
            message: 'One or more speakers were not found.',
          });
        }
      }

      const agenda = new Agenda({
        eventId: event._id,
        title,
        description,
        startTime,
        endTime,
        location,
        speakerIds,
        order,
      });

      await agenda.save();

      logger.info('Agenda created successfully', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 201,
        eventId,
        agendaId: agenda._id.toString(),
      });

      return reply.status(201).send({
        success: true,
        message: 'Agenda created successfully.',
        data: agenda,
      });

    } catch (error) {
      logger.error('Failed to create agenda', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      handleDbError(error, request, reply);
    }
  });

  app.post('/:eventId/speakers', async (request: FastifyRequest, reply: FastifyReply) => {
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

      const parsedBody = createSpeakerSchema.safeParse(request.body);

      if (!parsedBody.success) {
        logger.warn('Speaker validation failed', {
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

      const { eventId } = parsed.data;

      const event = await Event.findById(eventId);

      if (!event) {
        logger.warn('No event found for speaker creation', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
          eventId,
        });

        return reply.status(404).send({
          success: false,
          message: 'Event not found',
        });
      }

      const speaker = new Speaker({
        eventId: event._id,
        ...parsedBody.data,
      });

      await speaker.save();

      logger.info('Speaker created successfully', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 201,
        eventId,
        speakerId: speaker._id.toString(),
      });

      return reply.status(201).send({
        success: true,
        message: 'Speaker created successfully.',
        data: speaker,
      });

    } catch (error) {
      logger.error('Failed to create speaker', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      handleDbError(error, request, reply);
    }
  });

  app.get('/:eventId/workshops', async (request: FastifyRequest, reply: FastifyReply) => {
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

      const { eventId } = parsed.data;

      const event = await Event.findById(eventId);

      if (!event) {
        logger.warn('No event found for workshops', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
          eventId,
        });

        return reply.status(404).send({
          success: false,
          message: 'Event not found',
        });
      }

      const workshops = await Workshop.find({
        eventId: event._id,
      }).sort({ startsAt: 1 });

      logger.info('Workshops fetched successfully', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 200,
        eventId,
        totalWorkshops: workshops.length,
      });

      return reply.status(200).send({
        success: true,
        message: 'Workshops fetched successfully.',
        data: workshops,
      });

    } catch (error) {
      logger.error('Failed to fetch workshops', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      handleDbError(error, request, reply);
    }
  });

  app.post('/:eventId/workshops', async (request: FastifyRequest, reply: FastifyReply) => {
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

      const parsedBody = createWorkshopSchema.safeParse(request.body);

      if (!parsedBody.success) {
        logger.warn('Workshop validation failed', {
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

      const { eventId } = parsed.data;

      const {
        title,
        description,
        startsAt,
        endsAt,
        room,
        capacity,
      } = parsedBody.data;

      const event = await Event.findById(eventId);

      if (!event) {
        logger.warn('No event found for workshop creation', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
          eventId,
        });

        return reply.status(404).send({
          success: false,
          message: 'Event not found',
        });
      }

      if (
        startsAt < event.startsAt ||
        endsAt > event.endsAt
      ) {
        logger.warn('Workshop timing is outside event duration', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 400,
          eventId,
        });

        return reply.status(400).send({
          success: false,
          message: 'Workshop timing must be within the event duration.',
        });
      }

      const workshop = new Workshop({
        eventId: event._id,
        createdBy: event.organisationId,
        organiserId: request.organizer.id,
        title,
        description,
        startsAt,
        endsAt,
        room,
        capacity,
        registeredCount: 0,
      });

      await workshop.save();

      logger.info('Workshop created successfully', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 201,
        eventId,
        workshopId: workshop._id.toString(),
      });

      return reply.status(201).send({
        success: true,
        message: 'Workshop created successfully.',
        data: workshop,
      });

    } catch (error) {
      logger.error('Failed to create workshop', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      handleDbError(error, request, reply);
    }
  });

  app.get('/:eventId/session-registrations',async (request: FastifyRequest, reply: FastifyReply) => {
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

        const sessionRegistrations = await SessionRegistration.find({
          eventId: event._id,
        })
          .populate('workshopId', 'title startsAt endsAt room')
          .populate('registrationId', 'holderName holderEmail phone institution')
          .sort({ createdAt: -1 });

        logger.info('Session registrations fetched successfully', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
        });

        return reply.status(200).send({
          success: true,
          message: 'Session registrations fetched successfully',
          sessionRegistrations,
        });
      } catch (error) {
        logger.error('Failed to fetch session registrations', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    }
  );

  app.post('/:eventId/workshops/:workshopId/register', async (request: FastifyRequest, reply: FastifyReply) => {
    const session = await mongoose.startSession();

    try {
      const parsed = workshopRegistrationAndEventParamsSchema.safeParse(request.params);

      if (!parsed.success) {
        logger.warn('Workshop registration params validation failed', {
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

      const { eventId, workshopId } = parsed.data;
      const ownerUserId = request.organizer.id;

      const event = await Event.findById(eventId);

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

      const eventRegistration = await Registration.findOne({
        eventId: event._id,
        ownerUserId,
        status: RegistrationStatus.CONFIRMED,
      });

      if (!eventRegistration) {
        logger.warn('Confirmed event registration not found', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 403,
        });

        return reply.status(403).send({
          success: false,
          message: 'You must have a confirmed event registration to register for this workshop.',
        });
      }

      const workshop = await Workshop.findOne({
        _id: workshopId,
        eventId: event._id,
      });

      if (!workshop) {
        logger.warn('Workshop not found', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
        });

        return reply.status(404).send({
          success: false,
          message: 'Workshop not found',
        });
      }

      const existingRegistration = await WorkshopRegistration.findOne({
        workshopId: workshop._id,
        ownerUserId,
      });

      if (existingRegistration?.status === 'CONFIRMED') {
        logger.warn('Attendee already registered for workshop', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 409,
        });

        return reply.status(409).send({
          success: false,
          message: 'You are already registered for this workshop.',
        });
      }

      let registration;

      await session.withTransaction(async () => {
        // Atomically reserve one workshop seat.
        const updatedWorkshop = await Workshop.findOneAndUpdate(
          {
            _id: workshop._id,
            eventId: event._id,
            $expr: { $lt: ['$registeredCount', '$capacity'] },
          },
          {
            $inc: { registeredCount: 1 },
          },
          {
            new: true,
            session,
          }
        );

        if (!updatedWorkshop) {
          throw new Error('WORKSHOP_FULL');
        }

        if (existingRegistration) {
          existingRegistration.status = 'CONFIRMED';
          registration = await existingRegistration.save({ session });
        } else {
          registration = new WorkshopRegistration({
            workshopId: workshop._id,
            eventId: event._id,
            ownerUserId,
            holderName: eventRegistration.holderName,
            holderEmail: eventRegistration.holderEmail,
            phone: eventRegistration.phone,
            status: 'CONFIRMED',
          });

          await registration.save({ session });
        }
      });

      logger.info('Workshop registration created successfully', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 201,
      });

      return reply.status(201).send({
        success: true,
        message: 'Workshop registration successful.',
        registration,
      });

    } catch (error) {
      if (error instanceof Error && error.message === 'WORKSHOP_FULL') {
        logger.warn('Workshop capacity reached', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 409,
        });

        return reply.status(409).send({
          success: false,
          message: 'This workshop is fully booked.',
        });
      }

      logger.error('Workshop registration failed', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      handleDbError(error, request, reply);
    } finally {
      await session.endSession();
    }
  });

  app.patch('/:eventId/session-registrations/:sessionRegistrationId', async (request: FastifyRequest, reply: FastifyReply) => {
      const session = await mongoose.startSession();

      try {
        const parsedParams = sessionRegistrationParamsSchema.safeParse(request.params);

        if (!parsedParams.success) {
          logger.warn('Session registration params validation failed', {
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

        const parsedBody = updateSessionRegistrationSchema.safeParse(request.body);

        if (!parsedBody.success) {
          logger.warn('Session registration body validation failed', {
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

        const { eventId, sessionRegistrationId } = parsedParams.data;
        const { status } = parsedBody.data;

        const event = await Event.findById(eventId);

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

        let updatedRegistration: any;

        await session.withTransaction(async () => {
          const registration = await SessionRegistration.findOne({
            _id: sessionRegistrationId,
            eventId: event._id,
          }).session(session);

          if (!registration) {
            throw new Error('SESSION_REGISTRATION_NOT_FOUND');
          }

          if (registration.status === status) {
            updatedRegistration = registration;
            return;
          }

          const occupiesSeat = (value: SessionRegistrationStatus) =>
            value === SessionRegistrationStatus.REGISTERED ||
            value === SessionRegistrationStatus.ATTENDED;

          const previouslyOccupied = occupiesSeat(registration.status);
          const willOccupy = occupiesSeat(status);

          if (previouslyOccupied && !willOccupy) {
            const workshop = await Workshop.findOneAndUpdate(
              {
                _id: registration.workshopId,
                eventId: event._id,
                registeredCount: { $gt: 0 },
              },
              { $inc: { registeredCount: -1 } },
              { session, new: true }
            );

            if (!workshop) {
              throw new Error('WORKSHOP_NOT_FOUND_OR_COUNT_INVALID');
            }
          }

          if (!previouslyOccupied && willOccupy) {
            const workshop = await Workshop.findOneAndUpdate(
              {
                _id: registration.workshopId,
                eventId: event._id,
                $expr: { $lt: ['$registeredCount', '$capacity'] },
              },
              { $inc: { registeredCount: 1 } },
              { new: true, session }
            );

            if (!workshop) {
              throw new Error('WORKSHOP_FULL');
            }
          }

          registration.status = status;
          updatedRegistration = await registration.save({ session });
        });

        logger.info('Session registration updated successfully', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
        });

        return reply.status(200).send({
          success: true,
          message: 'Session registration updated successfully.',
          registration: updatedRegistration,
        });
      } catch (error) {
        if (error instanceof Error && error.message === 'SESSION_REGISTRATION_NOT_FOUND') {
          logger.warn('Session registration not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
          });

          return reply.status(404).send({
            success: false,
            message: 'Session registration not found.',
          });
        }

        if (error instanceof Error && error.message === 'WORKSHOP_FULL') {
          logger.warn('Workshop capacity reached', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 409,
          });

          return reply.status(409).send({
            success: false,
            message: 'This workshop is fully booked.',
          });
        }

        if (error instanceof Error && error.message === 'WORKSHOP_NOT_FOUND_OR_COUNT_INVALID') {
          logger.error('Workshop not found or registered count is invalid', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 409,
          });

          return reply.status(409).send({
            success: false,
            message: 'Workshop registration count could not be updated.',
          });
        }

        logger.error('Failed to update session registration', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      } finally {
        await session.endSession();
      }
    }
);

  app.get('/:eventId/sponsor-tiers', async (request: FastifyRequest, reply: FastifyReply) => {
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
      logger.warn('Event not found while fetching sponsor tiers', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 404,
      });

      return reply.status(404).send({
        success: false,
        message: 'Event not found.',
      });
    }

    const sponsorTiers = await SponsorTier.find({
      eventId: event._id,
    }).sort({ displayOrder: 1 });

    logger.info('Sponsor tiers fetched successfully', {
      method: request.method,
      route: request.routeOptions.url,
      statusCode: 200,
    });

    return reply.status(200).send({
      success: true,
      message: 'Sponsor tiers fetched successfully.',
      data: sponsorTiers,
    });
  } catch (error) {
    logger.error('Failed to fetch sponsor tiers', {
      method: request.method,
      route: request.routeOptions.url,
      statusCode: 500,
      error,
    });

    return reply.status(500).send({
      success: false,
      message: 'Internal server error.',
    });
  }
  });

  app.post('/:eventId/sponsor-tiers', async (request: FastifyRequest, reply: FastifyReply) => {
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

  app.get('/:eventId/sponsors', async (request: FastifyRequest, reply: FastifyReply) => {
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
          message: 'Invalid event ID.',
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
          message: 'Event not found.',
        });
      }

      const sponsors = await Sponsor.find({
        eventId: event._id,
      }).populate('tierId');

      logger.info('Sponsors fetched successfully', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 200,
      });

      return reply.status(200).send({
        success: true,
        message: 'Sponsors fetched successfully.',
        sponsors,
      });

    } catch (error) {
      logger.error('Failed to fetch sponsors', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      handleDbError(error, request, reply);
    }
  });

  app.post('/:eventId/sponsors', async (request: FastifyRequest, reply: FastifyReply) => {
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
          message: 'Invalid event ID.',
        });
      }

      const parsedBody = createSponsorSchema.safeParse(request.body);

      if (!parsedBody.success) {
        logger.warn('Invalid sponsor payload', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 400,
          error: parsedBody.error.flatten(),
        });

        return reply.status(400).send({
          success: false,
          message: 'Invalid sponsor details.',
          errors: parsedBody.error.flatten(),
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
          message: 'Event not found.',
        });
      }

      const tier = await SponsorTier.findOne({
        _id: parsedBody.data.tierId,
        eventId: event._id,
      });

      if (!tier) {
        logger.warn('Sponsor tier not found for event', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
        });

        return reply.status(404).send({
          success: false,
          message: 'Sponsor tier not found.',
        });
      }

      const sponsor = new Sponsor({
        eventId: event._id,
        ...parsedBody.data,
      });

      await sponsor.save();

      logger.info('Sponsor created successfully', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 201,
      });

      return reply.status(201).send({
        success: true,
        message: 'Sponsor created successfully.',
        data: sponsor,
      });

    } catch (error) {
      logger.error('Failed to create sponsor', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      handleDbError(error, request, reply);
    }
  });

  app.get('/:eventId/sponsors/analytics', async (request: FastifyRequest, reply: FastifyReply) => {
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
        message: 'Invalid event ID.',
      });
    }

    const event = await Event.findById(parsed.data.eventId);

    if (!event) {
      logger.warn('No event found while fetching sponsor analytics', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 404,
      });

      return reply.status(404).send({
        success: false,
        message: 'Event not found.',
      });
    }

    const sponsors = await Sponsor.find({
      eventId: event._id,
    }).select('_id');

    const sponsorIds = sponsors.map((sponsor) => sponsor._id);

    const analytics = await SponsorAnalytics.find({
      sponsorId: { $in: sponsorIds },
    }).populate('sponsorId');

    logger.info('Sponsor analytics fetched successfully', {
      method: request.method,
      route: request.routeOptions.url,
      statusCode: 200,
    });

    return reply.status(200).send({
      success: true,
      message: 'Sponsor analytics fetched successfully.',
      data: analytics,
    });

  } catch (error) {
    logger.error('Failed to fetch sponsor analytics', {
      method: request.method,
      route: request.routeOptions.url,
      statusCode: 500,
      error,
    });

    handleDbError(error, request, reply);
  }
  });

  app.get('/:eventId/volunteers', async (request: FastifyRequest, reply: FastifyReply) => {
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

      const volunteers = await Volunteer.find({
        eventId: event._id,
      })
        .populate('shiftId')
        .sort({ createdAt: -1 })
        .lean();

      const volunteerIds = volunteers.map((volunteer) => volunteer._id);

      const tasks = await VolunteerTask.find({
        eventId: event._id,
        assignedTo: { $in: volunteerIds },
      }).lean();

      const taskStats = new Map<
        string,
        { tasksDone: number; tasksTotal: number }
      >();

      for (const task of tasks) {
        const volunteerId = task.assignedTo!.toString();

        const stats = taskStats.get(volunteerId) ?? {
          tasksDone: 0,
          tasksTotal: 0,
        };

        stats.tasksTotal += 1;

        if (task.status === VolunteerTaskStatus.DONE) {
          stats.tasksDone += 1;
        }

        taskStats.set(volunteerId, stats);
      }

      const data = volunteers.map((volunteer) => {
        const stats = taskStats.get(volunteer._id.toString()) ?? {
          tasksDone: 0,
          tasksTotal: 0,
        };

        return {
          ...volunteer,
          tasksDone: stats.tasksDone,
          tasksTotal: stats.tasksTotal,
        };
      });

      logger.info('Volunteers fetched successfully', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 200,
        eventId: event._id,
        count: data.length,
      });

      return reply.status(200).send({
        success: true,
        message: 'Volunteers fetched successfully',
        volunteers: data,
      });
    } catch (error) {
      logger.error('Failed to fetch volunteers', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      handleDbError(error, request, reply);
    }
  });

  app.post('/:eventId/volunteers', async (request: FastifyRequest, reply: FastifyReply) => {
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
          message: parsedParams.error.flatten(),
        });
      }

      const parsedBody = createVolunteerSchema.safeParse(request.body);

      if (!parsedBody.success) {
        logger.warn('Volunteer validation failed', {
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

      const event = await Event.findById(parsedParams.data.eventId);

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

      const data = parsedBody.data;

      let shift;

      if (data.shiftId) {
        shift = await VolunteerShift.findOneAndUpdate(
          {
            _id: data.shiftId,
            eventId: event._id,
            $expr: { $lt: ['$assignedCount', '$capacity'] },
          },
          {
            $inc: { assignedCount: 1 },
          },
          { new: true },
        );

        if (!shift) {
          logger.warn('Volunteer shift unavailable', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
          });

          return reply.status(400).send({
            success: false,
            message: 'Shift not found or its capacity is full',
          });
        }
      }

      const applicationId =
        data.applicationId ??
        `VOL-${new Date().getFullYear()}-${String(
          (await Volunteer.countDocuments({ eventId: event._id })) + 1,
        ).padStart(6, '0')}`;

      let volunteer;

      try {
        volunteer = new Volunteer({
          eventId: event._id,
          name: data.name,
          email: data.email,
          phone: data.phone,
          role: data.role,
          status: VolunteerStatus.APPROVED,
          selectionStatus: VolunteerSelectionStatus.APPROVED,
          tasksDone: 0,
          tasksTotal: 0,
          applicationId,
          category: data.category,
          team: data.team,
          isTeamLead: data.isTeamLead,
          skills: data.skills,
          availability: data.availability,
          experience: data.experience,
          location: data.location,
          motivation: data.motivation,
          appliedAt: new Date(),
          eligibility: VolunteerEligibility.ELIGIBLE,
          shiftId: shift?._id,
          shiftName: shift?.name,
          source: VolunteerSource.MANUAL,
        });

        await volunteer.save();
      } catch (error) {
        if (shift) {
          await VolunteerShift.updateOne(
            { _id: shift._id },
            { $inc: { assignedCount: -1 } },
          );
        }

        throw error;
      }

      if (volunteer.isTeamLead && volunteer.team) {
        await Volunteer.updateMany(
          {
            eventId: event._id,
            team: volunteer.team,
            _id: { $ne: volunteer._id },
            isTeamLead: true,
          },
          { $set: { isTeamLead: false } },
        );
      }

      logger.info('Volunteer created successfully', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 201,
        eventId: event._id,
        volunteerId: volunteer._id,
      });

      return reply.status(201).send({
        success: true,
        message: 'Volunteer created successfully',
        volunteer,
      });
    } catch (error) {
      logger.error('Failed to create volunteer', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      handleDbError(error, request, reply);
    }
  });

  app.patch('/:eventId/volunteers/:volunteerId', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const parsedParams = eventIdAndVolunteerIdSchema.safeParse(request.params)

      if (!parsedParams.success) {
        logger.warn('Volunteer parameters validation failed', {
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

      const parsedBody = updateVolunteerSchema.safeParse(request.body);

      if (!parsedBody.success) {
        logger.warn('Volunteer update validation failed', {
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

      const { eventId, volunteerId } = parsedParams.data;
      const updates = parsedBody.data;

      const event = await Event.findById(eventId);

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

      const volunteer = await Volunteer.findOne({
        _id: volunteerId,
        eventId: event._id,
      });

      if (!volunteer) {
        logger.warn('Volunteer not found', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
        });

        return reply.status(404).send({
          success: false,
          message: 'Volunteer not found',
        });
      }

      let newShift: typeof volunteer.shiftId | undefined;

      if (updates.shiftId !== undefined) {
        if (updates.shiftId === null) {
          newShift = undefined;
        } else {
          const shift = await VolunteerShift.findOneAndUpdate(
            {
              _id: updates.shiftId,
              eventId: event._id,
              $expr: { $lt: ['$assignedCount', '$capacity'] },
            },
            { $inc: { assignedCount: 1 } },
            { new: true },
          );

          if (!shift) {
            logger.warn('Volunteer shift unavailable', {
              method: request.method,
              route: request.routeOptions.url,
              statusCode: 400,
            });

            return reply.status(400).send({
              success: false,
              message: 'Shift not found or its capacity is full',
            });
          }

          newShift = shift._id;

          if (volunteer.shiftId) {
            await VolunteerShift.updateOne(
              { _id: volunteer.shiftId, eventId: event._id },
              { $inc: { assignedCount: -1 } },
            );
          }

          volunteer.shiftName = shift.name;
        }

        volunteer.shiftId = newShift;
        if (updates.shiftId === null) {
          volunteer.shiftName = undefined;
        }
      }

      const { shiftId, ...otherUpdates } = updates;

      Object.assign(volunteer, otherUpdates);

      await volunteer.save();

      if (volunteer.isTeamLead && volunteer.team) {
        await Volunteer.updateMany(
          {
            eventId: event._id,
            team: volunteer.team,
            _id: { $ne: volunteer._id },
            isTeamLead: true,
          },
          { $set: { isTeamLead: false } },
        );
      }

      logger.info('Volunteer updated successfully', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 200,
        eventId: event._id,
        volunteerId: volunteer._id,
      });

      return reply.status(200).send({
        success: true,
        message: 'Volunteer updated successfully',
        volunteer,
      });
    } catch (error) {
      logger.error('Failed to update volunteer', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      handleDbError(error, request, reply);
    }
  });

  app.get('/:eventId/volunteer-shifts', async (request: FastifyRequest, reply: FastifyReply) => {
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
          message: parsedParams.error.flatten(),
        });
      }

      const event = await Event.findById(parsedParams.data.eventId);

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

      const volunteerShift = await VolunteerShift.find({
        eventId: parsedParams.data.eventId
      })

      return reply.status(201).send({
        success: true,
        message: 'Volunteer-shift fetched successfully',
        volunteerShift,
      });
    } catch (error) {
      logger.error('Failed to get volunteer-shift', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      handleDbError(error, request, reply);
    }
  });

  app.post('/:eventId/volunteer-shifts', async (request: FastifyRequest, reply: FastifyReply) => {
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
          message: parsedParams.error.flatten(),
        });
      }

      const parsedBody = createVolunteerShiftSchema.safeParse(request.body);

      if (!parsedBody.success) {
        logger.warn('Volunteer validation failed', {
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
      const eventId = parsedParams.data.eventId
      const {name, startAt, endAt, capacity, location} = parsedBody.data

      const event = await Event.findById(eventId);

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

      if (
        ![
          EventStatus.PUBLISHED,
          EventStatus.REGISTRATION_OPEN,
          EventStatus.ONGOING,
        ].includes(event.status)
      ) {
        logger.warn('Cannot create volunteer shift for this event status', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 400,
        });

        return reply.status(400).send({
          success: false, 
          message: 'Volunteer shifts cannot be created for this event',
        });
      }
      const volunteerShift = new VolunteerShift({
        eventId: eventId, 
        name: name, 
        startAt: startAt,
        endAt: endAt, 
        capacity: capacity, 
        location: location ?? ''
      })

      await volunteerShift.save()

      return reply.status(201).send({
        success: true,
        message: 'Volunteer created successfully',
        volunteerShift,
      });
    } catch (error) {
      logger.error('Failed to create volunteer-shift', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      handleDbError(error, request, reply);
    }
  });

  app.get('/:eventId/volunteer-tasks', async (request: FastifyRequest, reply: FastifyReply) => {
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
          message: parsedParams.error.flatten(),
        });
      }

      const eventId = parsedParams.data.eventId

      const event = await Event.findById(eventId);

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

      const volunteerTask =  await VolunteerTask.find({
        eventId: eventId
      })

      return reply.status(201).send({
        success: true,
        message: 'Volunteer-task fetched successfully',
        volunteerTask,
      });

    } catch (error) {
      logger.error('Failed to get volunteer-task', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      handleDbError(error, request, reply);
    }
  });

  app.post('/:eventId/volunteer-tasks', async (request: FastifyRequest, reply: FastifyReply) => {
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
          message: parsedParams.error.flatten(),
        });
      }

      const parsedBody = createVolunteerTaskSchema.safeParse(request.body);

      if (!parsedBody.success) {
        logger.warn('Volunteer validation failed', {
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

      const eventId = parsedParams.data.eventId
      const {title, description, assignedTo, team, category, priority, dueAt} = parsedBody.data

      const event = await Event.findById(eventId);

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

      if (
        ![
          EventStatus.PUBLISHED,
          EventStatus.REGISTRATION_OPEN,
          EventStatus.ONGOING,
        ].includes(event.status)
      ) {
        logger.warn('Cannot create volunteer tasks for this event status', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 400,
        });

        return reply.status(400).send({
          success: false, 
          message: 'Volunteer tasks cannot be created for this event',
        });
      }

      const volunteerTask = new VolunteerTask({
        eventId: eventId,
        title: title,
        description: description ?? '',
        assignedTo: assignedTo,
        team: team,
        category: category,
        priority: priority ?? VolunteerTaskPriority.MEDIUM,
        createdBy: request.organizer.id,
        dueAt: dueAt,
      });

      await volunteerTask.save()
      return reply.status(201).send({
        success: true,
        message: 'Volunteer created successfully',
        volunteerTask,
      });

    } catch (error) {
      logger.error('Failed to create volunteer-tasks', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      handleDbError(error, request, reply);
    }
  });

  app.patch('/:eventId/volunteer-tasks/:taskId', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const parsedParams = eventIdAndTaskIdSchema.safeParse(request.params);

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

      const parsedBody = updateVolunteerTaskSchema.safeParse(request.body);

      if (!parsedBody.success) {
        logger.warn('Volunteer validation failed', {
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

      const {eventId, taskId} = parsedParams.data

      const event = await Event.findById(eventId);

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

      if (
        ![
          EventStatus.PUBLISHED,
          EventStatus.REGISTRATION_OPEN,
          EventStatus.ONGOING,
        ].includes(event.status)
      ) {
        logger.warn('Cannot update volunteer tasks for this event status', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 400,
        });

        return reply.status(400).send({
          success: false, 
          message: 'Volunteer tasks cannot be updated for this event',
        });
      }

      const volunteerTask = await VolunteerTask.findOne({
        _id: taskId, 
        eventId: eventId
      })

      if (!volunteerTask) {
        logger.warn('No volunteer-task found', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
        });

        return reply.status(404).send({
          success: false,
          message: 'Volunteer-task not found',
        });
      }

      Object.assign(volunteerTask, parsedBody.data)
      await volunteerTask.save()

      return reply.status(201).send({
        success: true,
        message: 'Volunteer task updated successfully',
        volunteerTask,
      });
    } catch (error) {
      logger.error('Failed to update volunteer-task', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      handleDbError(error, request, reply);
    }
  });

  app.get('/:eventId/communications', async (request: FastifyRequest, reply: FastifyReply) => {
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
          message: parsedParams.error.flatten(),
        });
      }

      const eventId = parsedParams.data.eventId
      const event = await Event.findById(eventId);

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

      const communication = await Communication.find({
        eventId: eventId
      })

      return reply.status(201).send({
        success: true,
        message: 'Communication fetched successfully',
        communication,
      });
    } catch (error) {
      logger.error('Failed to fetch communication', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      handleDbError(error, request, reply);
    }
  });

  app.post('/:eventId/communications', async (request: FastifyRequest, reply: FastifyReply) => {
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
          message: parsedParams.error.flatten(),
        });
      }

      const parsedBody = createCommunicationSchema.safeParse(request.body);
      if (!parsedBody.success) {
        logger.warn('Volunteer validation failed', {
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
      const eventId = parsedParams.data.eventId; 
      const { channel,subject, preview, audience} = parsedBody.data;

      const event = await Event.findById(eventId);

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

      const communication = new Communication({
        eventId: eventId,
        channel: channel ?? CommunicationChannel.EMAIL,
        subject: subject,
        preview: preview ?? '',
        audience: audience,
        status: CommunicationStatus.QUEUED,
        recipients: 0,
      });
      
      await communication.save()

      return reply.status(201).send({
        success: true,
        message: 'Communcation created successfully',
        communication,
      });
    } catch (error) {
      logger.error('Failed to create communcation', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      handleDbError(error, request, reply);
    }
  });

  app.get('/:eventId/certificate-templates', async (request: FastifyRequest, reply: FastifyReply) => {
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
          message: parsedParams.error.flatten(),
        });
      }
      const eventId = parsedParams.data.eventId
      const event = await Event.findById(eventId);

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

      const certificateTemplate = await CertificateTemplate.find({
        eventId: eventId
      })
      return reply.status(201).send({
        success: true,
        message: 'CertificateTemplate fetched successfully',
        certificateTemplate,
      });
    } catch (error) {
      logger.error('Failed to fetched CertificateTemplate', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      handleDbError(error, request, reply);
    }
  });

  app.get('/:eventId/certificates', async (request: FastifyRequest, reply: FastifyReply) => {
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
          message: parsedParams.error.flatten(),
        });
      }
      const eventId = parsedParams.data.eventId
      const event = await Event.findById(eventId);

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

      const certificate = await Certificate.find({
        eventId: eventId
      })

      return reply.status(201).send({
        success: true,
        message: 'Certificate fetched successfully',
        certificate,
      });
    } catch (error) {
      logger.error('Failed to fetch certificate', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      handleDbError(error, request, reply);
    }
  });

  app.post('/:eventId/certificates/:certificateId/revoke', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const parsedParams = eventIdAndCertificateIdSchema.safeParse(request.params);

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

      const {eventId, certificateId} = parsedParams.data
      const event = await Event.findById(eventId);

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

      if (
        ![
          EventStatus.PUBLISHED,
          EventStatus.REGISTRATION_OPEN,
          EventStatus.ONGOING,
          EventStatus.COMPLETED
        ].includes(event.status)
      ) {
        logger.warn('Cannot create volunteer tasks for this event status', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 400,
        });

        return reply.status(400).send({
          success: false, 
          message: 'Volunteer tasks cannot be created for this event',
        });
      }

      const certificate = await Certificate.findOneAndUpdate(
        {
          _id: certificateId,
          eventId: eventId,
          status: CertificateStatus.ISSUED,
        },
        {
          $set: {
            status: CertificateStatus.REVOKED,
            revokedAt: new Date(),
          },
        },
        {
          new: true,
          runValidators: true,
        },
      );

      if (!certificate) {
        logger.warn('Certificate not found or already revoked', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
        });

        return reply.status(404).send({
          success: false,
          message: 'Certificate not found or already revoked',
        });
      }
      
      return reply.status(201).send({
        success: true,
        message: 'Volunteer created successfully',
        certificate,
      });
    } catch (error) {
      logger.error('Failed to create volunteer', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      handleDbError(error, request, reply);
    }
  });

  app.get('/:eventId/certificate-jobs', async (request: FastifyRequest, reply: FastifyReply) => {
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
          message: parsedParams.error.flatten(),
        });
      }


      const event = await Event.findById(parsedParams.data.eventId);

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

      const certificateJobs = await CertificateIssueJob.find({
        eventId: parsedParams.data.eventId
      })

      return reply.status(201).send({
        success: true,
        message: 'Certificate jobs fetched successfully',
        certificateJobs,
      });
    } catch (error) {
      logger.error('Failed to fetch certificate jobs', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      handleDbError(error, request, reply);
    }
  });

  app.post('/:eventId/certificates/generate', async (request: FastifyRequest, reply: FastifyReply) => {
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
          message: parsedParams.error.flatten(),
        });
      }

      const parsedBody = generateCertificatesSchema.safeParse(request.body);

      if (!parsedBody.success) {
        logger.warn('Volunteer validation failed', {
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

      const event = await Event.findById(parsedParams.data.eventId);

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

      if (
        ![
          EventStatus.PUBLISHED,
          EventStatus.REGISTRATION_OPEN,
          EventStatus.ONGOING,
          EventStatus.COMPLETED
        ].includes(event.status)
      ) {
        logger.warn('Cannot generate certificate for this event status', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 400,
        });

        return reply.status(400).send({
          success: false, 
          message: 'Generate certificate cannot be created for this event',
        });
      }

      const {templateId, audience} = parsedBody.data

      const template = await CertificateTemplate.findOne({
        _id: templateId,
        eventId: parsedParams.data.eventId, 
      })

      if(!template){
        logger.warn('No template found', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
        });

        return reply.status(404).send({
          success: false,
          message: 'Template not found',
        });
      }

      if (template.status !== CertificateTemplateStatus.ACTIVE) {
        logger.warn('Attempt to generate certificates using an inactive template', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 400,
        });

        return reply.status(400).send({
          success: false,
          message: 'Cannot generate certificates using an inactive template',
        });
      }

      const certificateIssueJob = new CertificateIssueJob({
        eventId: parsedParams.data.eventId,
        templateId: templateId,
        audience: audience,
      });
      await certificateIssueJob.save();

      //TODO:Certificate generation background processing

      return reply.status(202).send({
        success: true,
        message: 'Certificate generation job queued successfully',
        data: certificateIssueJob,
      });
    } catch (error) {
      logger.error('Failed to certificate generation', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      handleDbError(error, request, reply);
    }
  });

  app.get('/:eventId/badge-jobs', async (request: FastifyRequest, reply: FastifyReply) => {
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
          message: parsedParams.error.flatten(),
        });
      }

      const event = await Event.findById(parsedParams.data.eventId);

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
      
      const badgeJobs = await BadgePrintJob.find({
        eventId: parsedParams.data.eventId
      })

      return reply.status(201).send({
        success: true,
        message: 'Badge-jobs fetched successfully',
        badgeJobs,
      });
    } catch (error) {
      logger.error('Failed to fetch badge-jobs', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      handleDbError(error, request, reply);
    }
  });

  app.post('/:eventId/badge-jobs', async (request: FastifyRequest, reply: FastifyReply) => {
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
          message: parsedParams.error.flatten(),
        });
      }

      const parsedBody = createBadgePrintJobSchema.safeParse(request.body);

      if (!parsedBody.success) {
        logger.warn('Volunteer validation failed', {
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

      const event = await Event.findById(parsedParams.data.eventId);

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


      const {printer, total} = parsedBody.data

      const badgeJobs = new BadgePrintJob({
        eventId: parsedParams.data.eventId,
        printer: printer,
        total: total,
      });

      await badgeJobs.save()

      //TODO: Badge printing background processing
      return reply.status(201).send({
        success: true,
        message: 'Volunteer created successfully',
        badgeJobs,
      });
    } catch (error) {
      logger.error('Failed to create volunteer', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      handleDbError(error, request, reply);
    }
  });

  //////
  app.get('/:eventId/venue',{ preHandler: authenticateOrganizer }, async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsed = eventIdSchema.safeParse(request.params);

        if (!parsed.success) {
          logger.warn('venue params validation failed', {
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
          _id: parsed.data.eventId,
          status: { $nin: excludedStatuses },
          isVerified: true,
        });

        if (!event) {
          logger.warn('event not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
          });

          return reply.status(404).send({
            success: false,
            message: 'Event not found',
          });
        }

        logger.info('venue fetched successfully', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
          eventId: event.id,
        });

        return reply.status(200).send({
          success: true,
          message: 'Venue fetched successfully',
          data: event.venue,
        });
      } catch (error) {
        logger.error('failed to fetch venue', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  app.get('/:eventId/members',{ preHandler: authenticateOrganizer }, async (request: FastifyRequest, reply: FastifyReply) => {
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

        const event = await Event.findOne({
          _id: parsed.data.eventId,
          status: { $nin: excludedStatuses },
          isVerified: true,
        });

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

        return reply.status(200).send({
          success: true,
          message: 'Event found',
          data: event.roles
        });
      } catch (error) {
        logger.error('Failed to fetch event members', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  app.get('/:eventId/access', { preHandler: authenticateOrganizer }, async (request: FastifyRequest, reply: FastifyReply) => {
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

        const event = await Event.findOne({
          _id: parsed.data.eventId,
          status: { $nin: excludedStatuses },
          isVerified: true,
        });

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

        const organizerRole = event.roles.find(
          (role) => role.organizerId.toString() === request.organizer.id,
        );

        return reply.status(200).send({
          success: true,
          message: 'Event access fetched successfully',
          data: {
            eventId: event.id,
            hasAccess: !!organizerRole,
            role: organizerRole?.role ?? null,
          },
        });
      } catch (error) {
        logger.error('Failed to fetch event access', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  app.post('/:eventId/access/roles',{ preHandler: authenticateOrganizer }, async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsedParams = eventIdSchema.safeParse(request.params);

        if (!parsedParams.success) {
          logger.warn('event role params validation failed', {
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

        const parsedBody = addEventRoleSchema.safeParse(request.body);

        if (!parsedBody.success) {
          logger.warn('event role validation failed', {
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
          _id: parsedParams.data.eventId,
          status: { $nin: excludedStatuses },
          isVerified: true,
        });

        if (!event) {
          logger.warn('event not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
          });

          return reply.status(404).send({
            success: false,
            message: 'Event not found',
          });
        }

        const currentOrganizerRole = event.roles.find(
          (item) =>
            item.organizerId.toString() === request.organizer.id,
        );

        if (!currentOrganizerRole) {
          logger.warn('organizer has no event access', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 403,
          });

          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to manage event roles',
          });
        }

        const assignableRoles: Record<EventRole, EventRole[]> = {
          [EventRole.OWNER]: [
            EventRole.ORGANIZER,
            EventRole.VOLUNTEER_LEAD,
            EventRole.VOLUNTEER,
            EventRole.SPEAKER,
          ],
          [EventRole.ORGANIZER]: [
            EventRole.ORGANIZER,
            EventRole.VOLUNTEER_LEAD,
            EventRole.VOLUNTEER,
            EventRole.SPEAKER,
          ],
          [EventRole.VOLUNTEER_LEAD]: [
            EventRole.VOLUNTEER_LEAD,
            EventRole.VOLUNTEER,
          ],
          [EventRole.VOLUNTEER]: [],
          [EventRole.SPEAKER]: [],
        };

        if (!assignableRoles[currentOrganizerRole.role].includes(parsedBody.data.role)) {
          logger.warn('unauthorized event role assignment', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 403,
            requesterRole: currentOrganizerRole.role,
            requestedRole: parsedBody.data.role,
          });

          return reply.status(403).send({
            success: false,
            message: 'You cannot assign this event role',
          });
        }

        const alreadyAssigned = event.roles.some(
          (item) =>
            item.organizerId.toString() === parsedBody.data.organizerId,
        );

        if (alreadyAssigned) {
          logger.warn('organizer already assigned to event', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 409,
            organizerId: parsedBody.data.organizerId,
          });

          return reply.status(409).send({
            success: false,
            message: 'Organizer already has a role in this event',
          });
        }

        event.roles.push({
          organizerId: new mongoose.Types.ObjectId(parsedBody.data.organizerId),
          role: parsedBody.data.role,
          createdAt: new Date(),
          updatedAt: new Date(),
          assignedBy: new mongoose.Types.ObjectId(request.organizer.id)
        });

        await event.save();

        logger.info('event role assigned successfully', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 201,
          eventId: event.id,
          organizerId: parsedBody.data.organizerId,
          assignedRole: parsedBody.data.role,
        });

        return reply.status(201).send({
          success: true,
          message: 'Event role assigned successfully',
          data: {
            eventId: event.id,
            organizerId: parsedBody.data.organizerId,
            role: parsedBody.data.role,
          },
        });
      } catch (error) {
        logger.error('failed to assign event role', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  app.patch('/:eventId/roles',{ preHandler: authenticateOrganizer },  async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsedParams = eventIdSchema.safeParse(request.params);

        if (!parsedParams.success) {
          logger.warn('event role params validation failed', {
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

        const parsedBody = addEventRoleSchema.safeParse(request.body);

        if (!parsedBody.success) {
          logger.warn('event role validation failed', {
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
          _id: parsedParams.data.eventId,
          status: { $nin: excludedStatuses },
          isVerified: true,
        });

        if (!event) {
          logger.warn('event not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
          });

          return reply.status(404).send({
            success: false,
            message: 'Event not found',
          });
        }

        const currentOrganizerRole = event.roles.find(
          (item) => item.organizerId.toString() === request.organizer.id,
        );

        if (!currentOrganizerRole) {
          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to manage event roles',
          });
        }

        const assignableRoles: Record<EventRole, EventRole[]> = {
          [EventRole.OWNER]: [
            EventRole.ORGANIZER,
            EventRole.VOLUNTEER_LEAD,
            EventRole.VOLUNTEER,
            EventRole.SPEAKER,
          ],
          [EventRole.ORGANIZER]: [
            EventRole.ORGANIZER,
            EventRole.VOLUNTEER_LEAD,
            EventRole.VOLUNTEER,
            EventRole.SPEAKER,
          ],
          [EventRole.VOLUNTEER_LEAD]: [
            EventRole.VOLUNTEER_LEAD,
            EventRole.VOLUNTEER,
          ],
          [EventRole.VOLUNTEER]: [],
          [EventRole.SPEAKER]: [],
        };

        if (!assignableRoles[currentOrganizerRole.role].includes(parsedBody.data.role)) {
          logger.warn('unauthorized event role update', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 403,
            requesterRole: currentOrganizerRole.role,
            requestedRole: parsedBody.data.role,
          });

          return reply.status(403).send({
            success: false,
            message: 'You cannot assign this event role',
          });
        }

        const targetRole = event.roles.find(
          (item) =>
            item.organizerId.toString() === parsedBody.data.organizerId,
        );

        if (!targetRole) {
          return reply.status(404).send({
            success: false,
            message: 'Organizer role not found',
          });
        }

        if (targetRole.role === EventRole.OWNER) {
          return reply.status(403).send({
            success: false,
            message: 'Owner role cannot be changed',
          });
        }

        targetRole.role = parsedBody.data.role;

        await event.save();

        logger.info('event role updated successfully', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
          eventId: event.id,
          organizerId: parsedBody.data.organizerId,
          updatedRole: parsedBody.data.role,
        });

        return reply.status(200).send({
          success: true,
          message: 'Event role updated successfully',
          data: {
            eventId: event.id,
            organizerId: parsedBody.data.organizerId,
            role: targetRole.role,
          },
        });
      } catch (error) {
        logger.error('failed to update event role', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  app.delete('/:eventId/roles/:organizerId',{ preHandler: authenticateOrganizer }, async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsed = deleteEventRoleParamsSchema.safeParse(request.params);

        if (!parsed.success) {
          logger.warn('event role params validation failed', {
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
          _id: parsed.data.eventId,
          status: { $nin: excludedStatuses },
          isVerified: true,
        });

        if (!event) {
          logger.warn('event not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
          });

          return reply.status(404).send({
            success: false,
            message: 'Event not found',
          });
        }

        const currentOrganizerRole = event.roles.find(
          (item) => item.organizerId.toString() === request.organizer.id,
        );

        if (!currentOrganizerRole) {
          logger.warn('organizer has no event access', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 403,
          });

          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to manage event roles',
          });
        }

        const allowedRoles: Record<EventRole, EventRole[]> = {
          [EventRole.OWNER]: [
            EventRole.ORGANIZER,
            EventRole.VOLUNTEER_LEAD,
            EventRole.VOLUNTEER,
            EventRole.SPEAKER,
          ],
          [EventRole.ORGANIZER]: [
            EventRole.ORGANIZER,
            EventRole.VOLUNTEER_LEAD,
            EventRole.VOLUNTEER,
            EventRole.SPEAKER,
          ],
          [EventRole.VOLUNTEER_LEAD]: [
            EventRole.VOLUNTEER_LEAD,
            EventRole.VOLUNTEER,
          ],
          [EventRole.VOLUNTEER]: [],
          [EventRole.SPEAKER]: [],
        };

        const targetRole = event.roles.find(
          (item) =>
            item.organizerId.toString() === parsed.data.organizerId,
        );

        if (!targetRole) {
          return reply.status(404).send({
            success: false,
            message: 'Organizer role not found',
          });
        }

        if (targetRole.role === EventRole.OWNER) {
          return reply.status(403).send({
            success: false,
            message: 'Owner role cannot be removed',
          });
        }

        if (!allowedRoles[currentOrganizerRole.role].includes(targetRole.role)) {
          logger.warn('unauthorized event role removal', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 403,
            requesterRole: currentOrganizerRole.role,
            targetRole: targetRole.role,
          });

          return reply.status(403).send({
            success: false,
            message: 'You cannot remove this event role',
          });
        }

        event.roles = event.roles.filter(
          (item) =>
            item.organizerId.toString() !== parsed.data.organizerId,
        );

        await event.save();

        logger.info('event role removed successfully', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
          eventId: event.id,
          organizerId: parsed.data.organizerId,
          removedRole: targetRole.role,
        });

        return reply.status(200).send({
          success: true,
          message: 'Event role removed successfully',
          data: {
            eventId: event.id,
            organizerId: parsed.data.organizerId,
          },
        });
      } catch (error) {
        logger.error('failed to remove event role', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );
  
  //TODO: Need to have discussion
  app.post('/:eventId/members', { preHandler: authenticateOrganizer }, async (request: FastifyRequest, reply: FastifyReply) => {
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

        const event = await Event.findOne({
          _id: parsed.data.eventId,
          status: { $nin: excludedStatuses },
          isVerified: true,
        });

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

        const organizerRole = event.roles.find(
          (role) => role.organizerId.toString() === request.organizer.id,
        );

        return reply.status(200).send({
          success: true,
          message: 'Event access fetched successfully',
          data: {
            eventId: event.id,
            hasAccess: !!organizerRole,
            role: organizerRole?.role ?? null,
          },
        });
      } catch (error) {
        logger.error('Failed to fetch event access', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  app.patch('/:eventId/members/:memberId', { preHandler: authenticateOrganizer }, async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsedParams = eventMemberParamsSchema.safeParse(request.params);

        if (!parsedParams.success) {
          logger.warn('event member params validation failed', {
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

        const parsedBody = updateEventMemberRoleSchema.safeParse(request.body);

        if (!parsedBody.success) {
          logger.warn('event member role validation failed', {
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
          _id: parsedParams.data.eventId,
          status: { $nin: excludedStatuses },
          isVerified: true,
        });

        if (!event) {
          logger.warn('event not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
          });

          return reply.status(404).send({
            success: false,
            message: 'Event not found',
          });
        }

        const currentOrganizerRole = event.roles.find(
          (item) => item.organizerId.toString() === request.organizer.id,
        );

        if (!currentOrganizerRole) {
          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to manage event members',
          });
        }

        const assignableRoles: Record<EventRole, EventRole[]> = {
          [EventRole.OWNER]: [
            EventRole.ORGANIZER,
            EventRole.VOLUNTEER_LEAD,
            EventRole.VOLUNTEER,
            EventRole.SPEAKER,
          ],
          [EventRole.ORGANIZER]: [
            EventRole.ORGANIZER,
            EventRole.VOLUNTEER_LEAD,
            EventRole.VOLUNTEER,
            EventRole.SPEAKER,
          ],
          [EventRole.VOLUNTEER_LEAD]: [
            EventRole.VOLUNTEER_LEAD,
            EventRole.VOLUNTEER,
          ],
          [EventRole.VOLUNTEER]: [],
          [EventRole.SPEAKER]: [],
        };

        if (
          !assignableRoles[currentOrganizerRole.role].includes(
            parsedBody.data.role,
          )
        ) {
          logger.warn('unauthorized event member role update', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 403,
            requesterRole: currentOrganizerRole.role,
            requestedRole: parsedBody.data.role,
          });

          return reply.status(403).send({
            success: false,
            message: 'You cannot assign this event role',
          });
        }

        const targetRole = event.roles.find(
          (item) =>
            item.organizerId.toString() === parsedParams.data.memberId,
        );

        if (!targetRole) {
          return reply.status(404).send({
            success: false,
            message: 'Event member not found',
          });
        }

        if (targetRole.role === EventRole.OWNER) {
          return reply.status(403).send({
            success: false,
            message: 'Owner role cannot be changed',
          });
        }

        targetRole.role = parsedBody.data.role;

        await event.save();

        logger.info('event member role updated', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
          eventId: event.id,
          memberId: parsedParams.data.memberId,
          role: parsedBody.data.role,
        });

        return reply.status(200).send({
          success: true,
          message: 'Event member role updated successfully',
          data: {
            eventId: event.id,
            organizerId: parsedParams.data.memberId,
            role: targetRole.role,
          },
        });
      } catch (error) {
        logger.error('failed to update event member role', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  app.patch('/:eventId/members/:memberId', { preHandler: authenticateOrganizer }, async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsedParams = eventMemberParamsSchema.safeParse(request.params);

        if (!parsedParams.success) {
          logger.warn('event member params validation failed', {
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

        const parsedBody = updateEventMemberRoleSchema.safeParse(request.body);

        if (!parsedBody.success) {
          logger.warn('event member role validation failed', {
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
          _id: parsedParams.data.eventId,
          status: { $nin: excludedStatuses },
          isVerified: true,
        });

        if (!event) {
          logger.warn('event not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
          });

          return reply.status(404).send({
            success: false,
            message: 'Event not found',
          });
        }

        const currentOrganizerRole = event.roles.find(
          (item) => item.organizerId.toString() === request.organizer.id,
        );

        if (!currentOrganizerRole) {
          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to manage event members',
          });
        }

        const assignableRoles: Record<EventRole, EventRole[]> = {
          [EventRole.OWNER]: [
            EventRole.ORGANIZER,
            EventRole.VOLUNTEER_LEAD,
            EventRole.VOLUNTEER,
            EventRole.SPEAKER,
          ],
          [EventRole.ORGANIZER]: [
            EventRole.ORGANIZER,
            EventRole.VOLUNTEER_LEAD,
            EventRole.VOLUNTEER,
            EventRole.SPEAKER,
          ],
          [EventRole.VOLUNTEER_LEAD]: [
            EventRole.VOLUNTEER_LEAD,
            EventRole.VOLUNTEER,
          ],
          [EventRole.VOLUNTEER]: [],
          [EventRole.SPEAKER]: [],
        };

        if (
          !assignableRoles[currentOrganizerRole.role].includes(
            parsedBody.data.role,
          )
        ) {
          logger.warn('unauthorized event member role update', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 403,
            requesterRole: currentOrganizerRole.role,
            requestedRole: parsedBody.data.role,
          });

          return reply.status(403).send({
            success: false,
            message: 'You cannot assign this event role',
          });
        }

        const targetRole = event.roles.find(
          (item) =>
            item.organizerId.toString() === parsedParams.data.memberId,
        );

        if (!targetRole) {
          return reply.status(404).send({
            success: false,
            message: 'Event member not found',
          });
        }

        if (targetRole.role === EventRole.OWNER) {
          return reply.status(403).send({
            success: false,
            message: 'Owner role cannot be changed',
          });
        }

        targetRole.role = parsedBody.data.role;

        await event.save();

        logger.info('event member role updated', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
          eventId: event.id,
          memberId: parsedParams.data.memberId,
          role: parsedBody.data.role,
        });

        return reply.status(200).send({
          success: true,
          message: 'Event member role updated successfully',
          data: {
            eventId: event.id,
            organizerId: parsedParams.data.memberId,
            role: targetRole.role,
          },
        });
      } catch (error) {
        logger.error('failed to update event member role', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  app.patch('/:eventId/agenda/:sessionId', { preHandler: authenticateOrganizer },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsedParams = eventIdAndSessionIdSchema.safeParse(request.params);

        if (!parsedParams.success) {
          logger.warn('agenda session params validation failed', {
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

        const parsedBody = updateAgendaSessionSchema.safeParse(request.body);

        if (!parsedBody.success) {
          logger.warn('agenda session validation failed', {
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
          _id: parsedParams.data.eventId,
          status: { $nin: excludedStatuses },
          isVerified: true,
        });

        if (!event) {
          logger.warn('event not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
          });

          return reply.status(404).send({
            success: false,
            message: 'Event not found',
          });
        }

        const organizerRole = event.roles.find(
          (item) => item.organizerId.toString() === request.organizer.id,
        );

        if (
          !organizerRole ||
          ![EventRole.OWNER, EventRole.ORGANIZER].includes(organizerRole.role)
        ) {
          logger.warn('unauthorized agenda session update', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 403,
            organizerId: request.organizer.id,
          });

          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to manage the event agenda',
          });
        }

        const session = await Agenda.findOne({
          _id: parsedParams.data.sessionId,
          eventId: event._id,
        });

        if (!session) {
          logger.warn('agenda session not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
            eventId: event.id,
          });

          return reply.status(404).send({
            success: false,
            message: 'Agenda session not found',
          });
        }

        Object.assign(session, parsedBody.data);

        await session.save();

        logger.info('agenda session updated successfully', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
          eventId: event.id,
          sessionId: session.id,
        });

        return reply.status(200).send({
          success: true,
          message: 'Agenda session updated successfully',
          data: session,
        });
      } catch (error) {
        logger.error('failed to update agenda session', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  app.delete('/:eventId/agenda/:sessionId',{ preHandler: authenticateOrganizer }, async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsedParams = eventIdAndSessionIdSchema.safeParse(request.params);

        if (!parsedParams.success) {
          logger.warn('agenda session params validation failed', {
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

        const event = await Event.findOne({
          _id: parsedParams.data.eventId,
          status: { $nin: excludedStatuses },
          isVerified: true,
        });

        if (!event) {
          logger.warn('event not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
          });

          return reply.status(404).send({
            success: false,
            message: 'Event not found',
          });
        }

        const organizerRole = event.roles.find(
          (item) => item.organizerId.toString() === request.organizer.id,
        );

        if (
          !organizerRole ||
          ![EventRole.OWNER, EventRole.ORGANIZER].includes(organizerRole.role)
        ) {
          logger.warn('unauthorized agenda session deletion', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 403,
            organizerId: request.organizer.id,
          });

          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to manage the event agenda',
          });
        }

        const session = await Agenda.findOneAndDelete({
          _id: parsedParams.data.sessionId,
          eventId: event._id,
        });

        if (!session) {
          logger.warn('agenda session not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
            eventId: event.id,
          });

          return reply.status(404).send({
            success: false,
            message: 'Agenda session not found',
          });
        }

        logger.info('agenda session deleted successfully', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
          eventId: event.id,
          sessionId: session.id,
        });

        return reply.status(200).send({
          success: true,
          message: 'Agenda session deleted successfully',
          data: {
            eventId: event.id,
            sessionId: session.id,
          },
        });
      } catch (error) {
        logger.error('failed to delete agenda session', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  app.patch('/:eventId/members/:memberId', { preHandler: authenticateOrganizer }, async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsedParams = eventMemberParamsSchema.safeParse(request.params);

        if (!parsedParams.success) {
          logger.warn('event member params validation failed', {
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

        const parsedBody = updateEventMemberRoleSchema.safeParse(request.body);

        if (!parsedBody.success) {
          logger.warn('event member role validation failed', {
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
          _id: parsedParams.data.eventId,
          status: { $nin: excludedStatuses },
          isVerified: true,
        });

        if (!event) {
          logger.warn('event not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
          });

          return reply.status(404).send({
            success: false,
            message: 'Event not found',
          });
        }

        const currentOrganizerRole = event.roles.find(
          (item) => item.organizerId.toString() === request.organizer.id,
        );

        if (!currentOrganizerRole) {
          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to manage event members',
          });
        }

        const assignableRoles: Record<EventRole, EventRole[]> = {
          [EventRole.OWNER]: [
            EventRole.ORGANIZER,
            EventRole.VOLUNTEER_LEAD,
            EventRole.VOLUNTEER,
            EventRole.SPEAKER,
          ],
          [EventRole.ORGANIZER]: [
            EventRole.ORGANIZER,
            EventRole.VOLUNTEER_LEAD,
            EventRole.VOLUNTEER,
            EventRole.SPEAKER,
          ],
          [EventRole.VOLUNTEER_LEAD]: [
            EventRole.VOLUNTEER_LEAD,
            EventRole.VOLUNTEER,
          ],
          [EventRole.VOLUNTEER]: [],
          [EventRole.SPEAKER]: [],
        };

        if (
          !assignableRoles[currentOrganizerRole.role].includes(
            parsedBody.data.role,
          )
        ) {
          logger.warn('unauthorized event member role update', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 403,
            requesterRole: currentOrganizerRole.role,
            requestedRole: parsedBody.data.role,
          });

          return reply.status(403).send({
            success: false,
            message: 'You cannot assign this event role',
          });
        }

        const targetRole = event.roles.find(
          (item) =>
            item.organizerId.toString() === parsedParams.data.memberId,
        );

        if (!targetRole) {
          return reply.status(404).send({
            success: false,
            message: 'Event member not found',
          });
        }

        if (targetRole.role === EventRole.OWNER) {
          return reply.status(403).send({
            success: false,
            message: 'Owner role cannot be changed',
          });
        }

        targetRole.role = parsedBody.data.role;

        await event.save();

        logger.info('event member role updated', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
          eventId: event.id,
          memberId: parsedParams.data.memberId,
          role: parsedBody.data.role,
        });

        return reply.status(200).send({
          success: true,
          message: 'Event member role updated successfully',
          data: {
            eventId: event.id,
            organizerId: parsedParams.data.memberId,
            role: targetRole.role,
          },
        });
      } catch (error) {
        logger.error('failed to update event member role', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  app.patch('/:eventId/speaker-form', { preHandler: authenticateOrganizer }, async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsedParams = eventIdSchema.safeParse(request.params);

        if (!parsedParams.success) {
          logger.warn('speaker form params validation failed', {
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

        const parsedBody = updateSpeakerFormSchema.safeParse(request.body);

        if (!parsedBody.success) {
          logger.warn('speaker form validation failed', {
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
          _id: parsedParams.data.eventId,
          status: { $nin: excludedStatuses },
          isVerified: true,
        });

        if (!event) {
          logger.warn('event not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
          });

          return reply.status(404).send({
            success: false,
            message: 'Event not found',
          });
        }

        const organizerRole = event.roles.find(
          (item) => item.organizerId.toString() === request.organizer.id,
        );

        if (
          !organizerRole ||
          ![EventRole.OWNER, EventRole.ORGANIZER].includes(organizerRole.role)
        ) {
          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to manage the speaker form',
          });
        }

        const speakerForm = await SpeakerForm.findOneAndUpdate(
          { eventId: event._id },
          {
            $set: parsedBody.data,
            $setOnInsert: {
              eventId: event._id,
            },
          },
          {
            new: true,
            upsert: true,
            runValidators: true,
            setDefaultsOnInsert: true,
          },
        );

        logger.info('speaker form updated successfully', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
          eventId: event.id,
        });

        return reply.status(200).send({
          success: true,
          message: 'Speaker form updated successfully',
          data: speakerForm,
        });
      } catch (error) {
        logger.error('failed to update speaker form', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  app.patch('/:eventId/speaker-form', { preHandler: authenticateOrganizer }, async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsedParams = eventMemberParamsSchema.safeParse(request.params);

        if (!parsedParams.success) {
          logger.warn('event member params validation failed', {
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

        const parsedBody = updateEventMemberRoleSchema.safeParse(request.body);

        if (!parsedBody.success) {
          logger.warn('event member role validation failed', {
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
          _id: parsedParams.data.eventId,
          status: { $nin: excludedStatuses },
          isVerified: true,
        });

        if (!event) {
          logger.warn('event not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
          });

          return reply.status(404).send({
            success: false,
            message: 'Event not found',
          });
        }

        const currentOrganizerRole = event.roles.find(
          (item) => item.organizerId.toString() === request.organizer.id,
        );

        if (!currentOrganizerRole) {
          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to manage event members',
          });
        }

        const assignableRoles: Record<EventRole, EventRole[]> = {
          [EventRole.OWNER]: [
            EventRole.ORGANIZER,
            EventRole.VOLUNTEER_LEAD,
            EventRole.VOLUNTEER,
            EventRole.SPEAKER,
          ],
          [EventRole.ORGANIZER]: [
            EventRole.ORGANIZER,
            EventRole.VOLUNTEER_LEAD,
            EventRole.VOLUNTEER,
            EventRole.SPEAKER,
          ],
          [EventRole.VOLUNTEER_LEAD]: [
            EventRole.VOLUNTEER_LEAD,
            EventRole.VOLUNTEER,
          ],
          [EventRole.VOLUNTEER]: [],
          [EventRole.SPEAKER]: [],
        };

        if (
          !assignableRoles[currentOrganizerRole.role].includes(
            parsedBody.data.role,
          )
        ) {
          logger.warn('unauthorized event member role update', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 403,
            requesterRole: currentOrganizerRole.role,
            requestedRole: parsedBody.data.role,
          });

          return reply.status(403).send({
            success: false,
            message: 'You cannot assign this event role',
          });
        }

        const targetRole = event.roles.find(
          (item) =>
            item.organizerId.toString() === parsedParams.data.memberId,
        );

        if (!targetRole) {
          return reply.status(404).send({
            success: false,
            message: 'Event member not found',
          });
        }

        if (targetRole.role === EventRole.OWNER) {
          return reply.status(403).send({
            success: false,
            message: 'Owner role cannot be changed',
          });
        }

        targetRole.role = parsedBody.data.role;

        await event.save();

        logger.info('event member role updated', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
          eventId: event.id,
          memberId: parsedParams.data.memberId,
          role: parsedBody.data.role,
        });

        return reply.status(200).send({
          success: true,
          message: 'Event member role updated successfully',
          data: {
            eventId: event.id,
            organizerId: parsedParams.data.memberId,
            role: targetRole.role,
          },
        });
      } catch (error) {
        logger.error('failed to update event member role', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  app.get('/:eventId/speaker-invites', { preHandler: authenticateOrganizer }, async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsedParams = eventIdSchema.safeParse(request.params);

        if (!parsedParams.success) {
          logger.warn('speaker invitation params validation failed', {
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

        const event = await Event.findOne({
          _id: parsedParams.data.eventId,
          status: { $nin: excludedStatuses },
          isVerified: true,
        });

        if (!event) {
          logger.warn('event not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
          });

          return reply.status(404).send({
            success: false,
            message: 'Event not found',
          });
        }

        const applications = await SpeakerApplication.find({
          eventId: event._id,
          status: SpeakerApplicationStatus.ACCEPTED,
        }).select('_id name email topic invitationStatus');

        logger.info('speaker invitation statuses fetched', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
          eventId: event.id,
          count: applications.length,
        });

        return reply.status(200).send({
          success: true,
          data: applications.map((application) => ({
            applicationId: application.id,
            invitationStatus: application.invitationStatus,
          })),
        });
      } catch (error) {
        logger.error('failed to fetch speaker invitation statuses', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  app.patch('/:eventId/speaker-invites', { preHandler: authenticateOrganizer }, async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsedParams = eventIdSchema.safeParse(request.params);

        if (!parsedParams.success) {
          logger.warn('speaker invitation params validation failed', {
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

        const parsedBody = speakerInvitationSchema.safeParse(request.body);

        if (!parsedBody.success) {
          logger.warn('speaker invitation body validation failed', {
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
          _id: parsedParams.data.eventId,
          status: { $nin: excludedStatuses },
          isVerified: true,
        });

        if (!event) {
          logger.warn('event not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
          });

          return reply.status(404).send({
            success: false,
            message: 'Event not found',
          });
        }

        const application = await SpeakerApplication.findOne({
          _id: parsedBody.data.applicationId,
          eventId: event._id,
        });

        if (!application) {
          logger.warn('speaker application not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
            applicationId: parsedBody.data.applicationId,
          });

          return reply.status(404).send({
            success: false,
            message: 'Speaker application not found',
          });
        }

        if (application.status !== SpeakerApplicationStatus.ACCEPTED) {
          logger.warn('speaker application is not approved', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            applicationId: application.id,
            applicationStatus: application.status,
          });

          return reply.status(400).send({
            success: false,
            message: 'Speaker application must be approved before sending an invitation',
          });
        }

        if (application.invitationStatus !== SpeakerInvitationStatus.PENDING) {
          logger.warn('speaker invitation already processed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 409,
            applicationId: application.id,
            invitationStatus: application.invitationStatus,
          });

          return reply.status(409).send({
            success: false,
            message: 'Speaker invitation has already been processed',
          });
        }

        await sendSpeakerInvitationEmail({
          email: application.email,
          name: application.name,
          eventName: event.name,
        });

        application.invitationStatus = SpeakerInvitationStatus.SENT
        await application.save()

        logger.info('speaker invitation email sent', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
          eventId: event.id,
          applicationId: application.id,
        });

        return reply.status(200).send({
          success: true,
          message: 'Speaker invitation sent successfully',
          data: {
            applicationId: application.id,
            invitationStatus: application.invitationStatus,
          },
        });
      } catch (error) {
        logger.error('failed to send speaker invitation', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  app.get('/:eventId/speaker-applications', { preHandler: authenticateOrganizer }, async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsedParams = eventMemberParamsSchema.safeParse(request.params);

        if (!parsedParams.success) {
          logger.warn('event member params validation failed', {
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

        const parsedBody = updateEventMemberRoleSchema.safeParse(request.body);

        if (!parsedBody.success) {
          logger.warn('event member role validation failed', {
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
          _id: parsedParams.data.eventId,
          status: { $nin: excludedStatuses },
          isVerified: true,
        });

        if (!event) {
          logger.warn('event not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
          });

          return reply.status(404).send({
            success: false,
            message: 'Event not found',
          });
        }

        const currentOrganizerRole = event.roles.find(
          (item) => item.organizerId.toString() === request.organizer.id,
        );

        if (!currentOrganizerRole) {
          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to manage event members',
          });
        }

        const assignableRoles: Record<EventRole, EventRole[]> = {
          [EventRole.OWNER]: [
            EventRole.ORGANIZER,
            EventRole.VOLUNTEER_LEAD,
            EventRole.VOLUNTEER,
            EventRole.SPEAKER,
          ],
          [EventRole.ORGANIZER]: [
            EventRole.ORGANIZER,
            EventRole.VOLUNTEER_LEAD,
            EventRole.VOLUNTEER,
            EventRole.SPEAKER,
          ],
          [EventRole.VOLUNTEER_LEAD]: [
            EventRole.VOLUNTEER_LEAD,
            EventRole.VOLUNTEER,
          ],
          [EventRole.VOLUNTEER]: [],
          [EventRole.SPEAKER]: [],
        };

        if (
          !assignableRoles[currentOrganizerRole.role].includes(
            parsedBody.data.role,
          )
        ) {
          logger.warn('unauthorized event member role update', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 403,
            requesterRole: currentOrganizerRole.role,
            requestedRole: parsedBody.data.role,
          });

          return reply.status(403).send({
            success: false,
            message: 'You cannot assign this event role',
          });
        }

        const targetRole = event.roles.find(
          (item) =>
            item.organizerId.toString() === parsedParams.data.memberId,
        );

        if (!targetRole) {
          return reply.status(404).send({
            success: false,
            message: 'Event member not found',
          });
        }

        if (targetRole.role === EventRole.OWNER) {
          return reply.status(403).send({
            success: false,
            message: 'Owner role cannot be changed',
          });
        }

        targetRole.role = parsedBody.data.role;

        await event.save();

        logger.info('event member role updated', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
          eventId: event.id,
          memberId: parsedParams.data.memberId,
          role: parsedBody.data.role,
        });

        return reply.status(200).send({
          success: true,
          message: 'Event member role updated successfully',
          data: {
            eventId: event.id,
            organizerId: parsedParams.data.memberId,
            role: targetRole.role,
          },
        });
      } catch (error) {
        logger.error('failed to update event member role', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  app.post('/:eventId/speaker-applications/:applicationId/approve',{ preHandler: authenticateOrganizer },async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsedParams = speakerApplicationParamsSchema.safeParse(
          request.params,
        );

        if (!parsedParams.success) {
          logger.warn('speaker application params validation failed', {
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

        const event = await Event.findOne({
          _id: parsedParams.data.eventId,
          status: { $nin: excludedStatuses },
          isVerified: true,
        });

        if (!event) {
          logger.warn('event not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
          });

          return reply.status(404).send({
            success: false,
            message: 'Event not found',
          });
        }

        const currentOrganizerRole = event.roles.find(
          (item) => item.organizerId.toString() === request.organizer.id,
        );

        if (
          !currentOrganizerRole ||
          ![EventRole.OWNER, EventRole.ORGANIZER].includes(
            currentOrganizerRole.role,
          )
        ) {
          logger.warn('unauthorized speaker application approval', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 403,
            organizerId: request.organizer.id,
          });

          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to approve speaker applications',
          });
        }

        const application = await SpeakerApplication.findOne({
          _id: parsedParams.data.applicationId,
          eventId: event._id,
        });

        if (!application) {
          logger.warn('speaker application not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
            applicationId: parsedParams.data.applicationId,
          });

          return reply.status(404).send({
            success: false,
            message: 'Speaker application not found',
          });
        }

        if (application.status === SpeakerApplicationStatus.ACCEPTED) {
          return reply.status(409).send({
            success: false,
            message: 'Speaker application is already approved',
          });
        }

        application.status = SpeakerApplicationStatus.ACCEPTED;
        await application.save();

        logger.info('speaker application approved', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
          eventId: event.id,
          applicationId: application.id,
        });

        return reply.status(200).send({
          success: true,
          message: 'Speaker application approved successfully',
          data: {
            applicationId: application.id,
            status: application.status,
          },
        });
      } catch (error) {
        logger.error('failed to approve speaker application', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  app.post('/:eventId/speaker-applications/:applicationId/decline',{ preHandler: authenticateOrganizer }, async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsedParams = speakerApplicationParamsSchema.safeParse(
          request.params,
        );

        if (!parsedParams.success) {
          logger.warn('speaker application params validation failed', {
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

        const event = await Event.findOne({
          _id: parsedParams.data.eventId,
          status: { $nin: excludedStatuses },
          isVerified: true,
        });

        if (!event) {
          logger.warn('event not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
          });

          return reply.status(404).send({
            success: false,
            message: 'Event not found',
          });
        }

        const currentOrganizerRole = event.roles.find(
          (item) => item.organizerId.toString() === request.organizer.id,
        );

        if (
          !currentOrganizerRole ||
          ![EventRole.OWNER, EventRole.ORGANIZER].includes(
            currentOrganizerRole.role,
          )
        ) {
          logger.warn('unauthorized speaker application rejection', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 403,
            organizerId: request.organizer.id,
          });

          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to decline speaker applications',
          });
        }

        const application = await SpeakerApplication.findOne({
          _id: parsedParams.data.applicationId,
          eventId: event._id,
        });

        if (!application) {
          logger.warn('speaker application not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
            applicationId: parsedParams.data.applicationId,
          });

          return reply.status(404).send({
            success: false,
            message: 'Speaker application not found',
          });
        }

        if (application.status === SpeakerApplicationStatus.REJECTED) {
          return reply.status(409).send({
            success: false,
            message: 'Speaker application is already declined',
          });
        }

        application.status = SpeakerApplicationStatus.REJECTED;
        await application.save();

        logger.info('speaker application declined', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
          eventId: event.id,
          applicationId: application.id,
        });

        return reply.status(200).send({
          success: true,
          message: 'Speaker application declined successfully',
          data: {
            applicationId: application.id,
            status: application.status,
          },
        });
      } catch (error) {
        logger.error('failed to decline speaker application', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  app.get('/:eventId/sponsor-form', { preHandler: authenticateOrganizer }, async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsedParams = eventIdSchema.safeParse(request.params);

        if (!parsedParams.success) {
          logger.warn('sponsor form params validation failed', {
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

        const event = await Event.findOne({
          _id: parsedParams.data.eventId,
          status: { $nin: excludedStatuses },
          isVerified: true,
        });

        if (!event) {
          logger.warn('event not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
          });

          return reply.status(404).send({
            success: false,
            message: 'Event not found',
          });
        }

        const currentOrganizerRole = event.roles.find(
          (item) => item.organizerId.toString() === request.organizer.id,
        );

        if (
          !currentOrganizerRole ||
          ![EventRole.OWNER, EventRole.ORGANIZER].includes(
            currentOrganizerRole.role,
          )
        ) {
          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to view the sponsor form',
          });
        }

        const sponsorForm = await SponsorFormConfig.findOne({
          eventId: event._id,
        });

        if (!sponsorForm) {
          logger.warn('sponsor form not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
            eventId: event.id,
          });

          return reply.status(404).send({
            success: false,
            message: 'Sponsor form not found',
          });
        }

        logger.info('sponsor form fetched', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
          eventId: event.id,
        });

        return reply.status(200).send({
          success: true,
          data: sponsorForm,
        });
      } catch (error) {
        logger.error('failed to fetch sponsor form', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  app.patch('/:eventId/sponsor-form', { preHandler: authenticateOrganizer }, async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsedParams = eventIdSchema.safeParse(request.params);

        if (!parsedParams.success) {
          logger.warn('sponsor form params validation failed', {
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

        const parsedBody = updateSponsorFormSchema.safeParse(request.body);

        if (!parsedBody.success) {
          logger.warn('sponsor form body validation failed', {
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
          _id: parsedParams.data.eventId,
          status: { $nin: excludedStatuses },
          isVerified: true,
        });

        if (!event) {
          logger.warn('event not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
          });

          return reply.status(404).send({
            success: false,
            message: 'Event not found',
          });
        }

        const currentOrganizerRole = event.roles.find(
          (item) => item.organizerId.toString() === request.organizer.id,
        );

        if (
          !currentOrganizerRole ||
          ![EventRole.OWNER, EventRole.ORGANIZER].includes(
            currentOrganizerRole.role,
          )
        ) {
          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to update the sponsor form',
          });
        }

        const existingForm = await SponsorFormConfig.findOne({
          eventId: event._id,
        });

        if (
          !existingForm &&
          (!parsedBody.data.headline || !parsedBody.data.description)
        ) {
          return reply.status(400).send({
            success: false,
            message: 'Headline and description are required when creating a sponsor form',
          });
        }

        const sponsorForm = await SponsorFormConfig.findOneAndUpdate(
          { eventId: event._id },
          {
            $set: parsedBody.data,
            $setOnInsert: { eventId: event._id },
          },
          {
            new: true,
            upsert: true,
            runValidators: true,
            setDefaultsOnInsert: true,
          },
        );

        logger.info('sponsor form updated', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
          eventId: event.id,
        });

        return reply.status(200).send({
          success: true,
          message: 'Sponsor form updated successfully',
          data: sponsorForm,
        });
      } catch (error) {
        logger.error('failed to update sponsor form', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  app.get('/:eventId/sponsor-applications',{ preHandler: authenticateOrganizer }, async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsedParams = eventIdSchema.safeParse(request.params);

        if (!parsedParams.success) {
          logger.warn('sponsor application params validation failed', {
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

        const event = await Event.findOne({
          _id: parsedParams.data.eventId,
          status: { $nin: excludedStatuses },
          isVerified: true,
        });

        if (!event) {
          logger.warn('event not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
          });

          return reply.status(404).send({
            success: false,
            message: 'Event not found',
          });
        }

        const currentOrganizerRole = event.roles.find(
          (item) => item.organizerId.toString() === request.organizer.id,
        );

        if (
          !currentOrganizerRole ||
          ![EventRole.OWNER, EventRole.ORGANIZER].includes(
            currentOrganizerRole.role,
          )
        ) {
          logger.warn('unauthorized sponsor application access', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 403,
            organizerId: request.organizer.id,
          });

          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to view sponsor applications',
          });
        }

        const applications = await SponsorApplication.find({
          eventId: event._id,
        }).sort({ createdAt: -1 });

        logger.info('sponsor applications fetched', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
          eventId: event.id,
          count: applications.length,
        });

        return reply.status(200).send({
          success: true,
          data: applications,
        });
      } catch (error) {
        logger.error('failed to fetch sponsor applications', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  app.post('/:eventId/sponsor-applications/:applicationId/approve',{ preHandler: authenticateOrganizer }, async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsedParams = sponsorApplicationParamsSchema.safeParse(
          request.params,
        );

        if (!parsedParams.success) {
          logger.warn('sponsor application params validation failed', {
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

        const event = await Event.findOne({
          _id: parsedParams.data.eventId,
          status: { $nin: excludedStatuses },
          isVerified: true,
        });

        if (!event) {
          logger.warn('event not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
          });

          return reply.status(404).send({
            success: false,
            message: 'Event not found',
          });
        }

        const currentOrganizerRole = event.roles.find(
          (item) => item.organizerId.toString() === request.organizer.id,
        );

        if (
          !currentOrganizerRole ||
          ![EventRole.OWNER, EventRole.ORGANIZER].includes(
            currentOrganizerRole.role,
          )
        ) {
          logger.warn('unauthorized sponsor application approval', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 403,
            organizerId: request.organizer.id,
          });

          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to approve sponsor applications',
          });
        }

        const application = await SponsorApplication.findOne({
          _id: parsedParams.data.applicationId,
          eventId: event._id,
        });

        if (!application) {
          logger.warn('sponsor application not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
            applicationId: parsedParams.data.applicationId,
          });

          return reply.status(404).send({
            success: false,
            message: 'Sponsor application not found',
          });
        }

        if (application.status === SponsorApplicationStatus.ACCEPTED) {
          return reply.status(409).send({
            success: false,
            message: 'Sponsor application is already approved',
          });
        }

        application.status = SponsorApplicationStatus.ACCEPTED;
        application.reviewedAt = new Date();

        await application.save();

        logger.info('sponsor application approved', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
          eventId: event.id,
          applicationId: application.id,
        });

        return reply.status(200).send({
          success: true,
          message: 'Sponsor application approved successfully',
          data: {
            applicationId: application.id,
            status: application.status,
            reviewedAt: application.reviewedAt,
          },
        });
      } catch (error) {
        logger.error('failed to approve sponsor application', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  app.post('/:eventId/sponsor-applications/:applicationId/invite',{ preHandler: authenticateOrganizer },async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsedParams = sponsorApplicationParamsSchema.safeParse(
          request.params,
        );

        if (!parsedParams.success) {
          logger.warn('sponsor application params validation failed', {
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

        const event = await Event.findOne({
          _id: parsedParams.data.eventId,
          status: { $nin: excludedStatuses },
          isVerified: true,
        });

        if (!event) {
          logger.warn('event not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
          });

          return reply.status(404).send({
            success: false,
            message: 'Event not found',
          });
        }

        const currentOrganizerRole = event.roles.find(
          (item) => item.organizerId.toString() === request.organizer.id,
        );

        if (
          !currentOrganizerRole ||
          ![EventRole.OWNER, EventRole.ORGANIZER].includes(
            currentOrganizerRole.role,
          )
        ) {
          logger.warn('unauthorized sponsor invitation attempt', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 403,
          });

          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to invite sponsors',
          });
        }

        const application = await SponsorApplication.findOne({
          _id: parsedParams.data.applicationId,
          eventId: event._id,
        });

        if (!application) {
          logger.warn('sponsor application not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
          });

          return reply.status(404).send({
            success: false,
            message: 'Sponsor application not found',
          });
        }

        if (application.status !== SponsorApplicationStatus.ACCEPTED) {
          logger.warn('sponsor application is not accepted', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
          });

          return reply.status(400).send({
            success: false,
            message: 'Only accepted sponsor applications can be invited',
          });
        }


        await sendSponsorInvitationEmail({
          email: application.email,
          name: application.contactName,
          eventName: event.name,
        });

        application.invitaionStatus = SponserInvitationStatus.SENT; 
        await application.save();

        logger.info('sponsor invitation sent', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
          eventId: event.id,
          applicationId: application.id,
        });

        return reply.status(200).send({
          success: true,
          message: 'Sponsor invitation sent successfully',
          data: {
            applicationId: application.id,
            invitaionStatus: application.invitaionStatus,
          },
        });
      } catch (error) {
        logger.error('failed to send sponsor invitation', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  app.post('/:eventId/sponsor-applications/:applicationId/decline',{ preHandler: authenticateOrganizer }, async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsedParams = sponsorApplicationParamsSchema.safeParse(
          request.params,
        );

        if (!parsedParams.success) {
          logger.warn('sponsor application params validation failed', {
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

        const event = await Event.findOne({
          _id: parsedParams.data.eventId,
          status: { $nin: excludedStatuses },
          isVerified: true,
        });

        if (!event) {
          logger.warn('event not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
          });

          return reply.status(404).send({
            success: false,
            message: 'Event not found',
          });
        }

        const currentOrganizerRole = event.roles.find(
          (item) => item.organizerId.toString() === request.organizer.id,
        );

        if (
          !currentOrganizerRole ||
          ![EventRole.OWNER, EventRole.ORGANIZER].includes(
            currentOrganizerRole.role,
          )
        ) {
          logger.warn('unauthorized sponsor application decline attempt', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 403,
          });

          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to decline sponsor applications',
          });
        }

        const application = await SponsorApplication.findOne({
          _id: parsedParams.data.applicationId,
          eventId: event._id,
        });

        if (!application) {
          logger.warn('sponsor application not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
          });

          return reply.status(404).send({
            success: false,
            message: 'Sponsor application not found',
          });
        }

        if (application.status === SponsorApplicationStatus.REJECTED) {
          logger.warn('sponsor application already declined', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 409,
          });

          return reply.status(409).send({
            success: false,
            message: 'Sponsor application has already been declined',
          });
        }

        application.status = SponsorApplicationStatus.REJECTED;
        application.reviewedAt = new Date();

        await application.save();

        logger.info('sponsor application declined', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
          eventId: event.id,
          applicationId: application.id,
        });

        return reply.status(200).send({
          success: true,
          message: 'Sponsor application declined successfully',
          data: {
            applicationId: application.id,
            status: application.status,
            reviewedAt: application.reviewedAt,
          },
        });
      } catch (error) {
        logger.error('failed to decline sponsor application', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  app.post('/:eventId/discounts/volunteers',{ preHandler: authenticateOrganizer }, async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsedParams = eventIdSchema.safeParse(request.params);

        if (!parsedParams.success) {
          logger.warn('volunteer discount params validation failed', {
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

        const event = await Event.findOne({
          _id: parsedParams.data.eventId,
          status: { $nin: excludedStatuses },
          isVerified: true,
        });

        if (!event) {
          logger.warn('event not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
          });

          return reply.status(404).send({
            success: false,
            message: 'Event not found',
          });
        }

        const volunteers = event.roles.filter(
          (item) => item.role === EventRole.VOLUNTEER,
        );

        if (volunteers.length === 0) {
          return reply.status(200).send({
            success: true,
            message: 'No volunteers found for this event',
            data: {
              created: [],
              skipped: 0,
            },
          });
        }

        const VOLUNTEER_DISCOUNT_TYPE = DiscountType.PERCENTAGE;
        const VOLUNTEER_DISCOUNT_VALUE = 20;

        const created: IDiscountCode[] = [];
        let skipped = 0;

        for (const volunteer of volunteers) {
          const existingDiscount = await DiscountCode.findOne({
            eventId: event._id,
            organizerId: volunteer.organizerId,
          });

          if (existingDiscount) {
            skipped++;
            continue;
          }

          const code = `VOL-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

          const discount = await DiscountCode.create({
            eventId: event._id,
            volunteerId: volunteer.organizerId,
            code,
            discountType: VOLUNTEER_DISCOUNT_TYPE,
            discountValue:  VOLUNTEER_DISCOUNT_VALUE,
            usedCount: 0,
            isActive: true,
          });

          created.push(discount);
        }

        logger.info('volunteer discount codes generated', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 201,
          eventId: event.id,
          created: created.length,
          skipped,
        });

        return reply.status(201).send({
          success: true,
          message: 'Volunteer discount codes generated successfully',
          data: {
            created,
            skipped,
          },
        });
      } catch (error) {
        logger.error('failed to generate volunteer discount codes', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  app.post('/:eventId/agenda/tracks', { preHandler: authenticateOrganizer }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const params = eventIdSchema.safeParse(request.params);

      if (!params.success) {
        logger.warn('agenda track creation failed: invalid event ID', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 400,
          error: params.error.flatten(),
        });

        return reply.status(400).send({
          success: false,
          error: 'validation failed',
          message: params.error.flatten(),
        });
      }

      const body = createAgendaTrackSchema.safeParse(request.body);

      if (!body.success) {
        logger.warn('agenda track creation failed: invalid body', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 400,
          error: body.error.flatten(),
        });

        return reply.status(400).send({
          success: false,
          error: 'validation failed',
          message: body.error.flatten(),
        });
      }

      const event = await Event.findOne({
        _id: params.data.eventId,
        isVerified: true,
      });

      if (!event) {
        logger.warn('agenda track creation failed: event not found', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
          eventId: params.data.eventId,
        });

        return reply.status(404).send({
          success: false,
          error: 'event not found',
        });
      }

      const { name, description, color, day } = body.data;

      const duplicate = await AgendaTrack.findOne({
        eventId: event._id,
        name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
        ...(day ? { $or: [{ day }, { day: { $exists: false } }] } : {}),
      });

      if (duplicate) {
        logger.warn('agenda track creation failed: duplicate track', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 409,
          eventId: event._id,
          name,
          day,
        });

        return reply.status(409).send({
          success: false,
          error: 'TRACK_EXISTS',
          message: 'A track with that name already exists.',
        });
      }

      const track = await AgendaTrack.create({
        eventId: event._id,
        name,
        description: description ?? '',
        color: color ?? '#20a67a',
        ...(day ? { day } : {}),
      });

      const tracks = await AgendaTrack.find({ eventId: event._id }).sort({
        createdAt: 1,
      });

      logger.info('agenda track created successfully', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 201,
        eventId: event._id,
        trackId: track._id,
      });

      return reply.status(201).send({
        success: true,
        data: { tracks },
      });
    } catch (error) {
      logger.error('agenda track creation failed', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      return handleDbError(error, request, reply);
    }
  },
  );

  app.get('/:eventId/registry', { preHandler: authenticateOrganizer }, async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const params = eventIdSchema.safeParse(request.params);

        if (!params.success) {
          logger.warn('registry fetch failed: invalid event ID', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            error: params.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'validation failed',
            message: params.error.flatten(),
          });
        }

        const event = await Event.findOne({
          _id: params.data.eventId,
          isVerified: true,
        });

        if (!event) {
          logger.warn('registry fetch failed: event not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
            eventId: params.data.eventId,
          });

          return reply.status(404).send({
            success: false,
            error: 'event not found',
          });
        }

        const [registrations, discountCodes, orders] = await Promise.all([
          Registration.find({ eventId: event._id }).sort({ createdAt: -1 }),
          DiscountCode.find({ eventId: event._id }),
          Order.find({
            eventId: event._id,
            status: { $ne: OrderStatus.CANCELLED },
          }),
        ]);

        const rows = registrations.map((registration) => {
          const order = orders.find(
            (entry) =>
              entry.buyerEmail.toLowerCase() ===
              registration.holderEmail.toLowerCase(),
          );

          const amountMinor =
            registration.paymentStatus === 'PAID'
              ? order?.totalMinor ?? 0
              : 0;

          return {
            registrationId: registration._id.toString(),
            name: registration.holderName,
            email: registration.holderEmail,
            category: registration.participantCategory,
            registrationStatus: registration.status,
            paymentStatus: registration.paymentStatus,
            amountMinor,
            currency: order?.currency ?? 'INR',
            ticketNumber: registration.ticketNumber,
            registeredAt: registration.createdAt,
            checkInStatus: registration.checkInStatus,
          };
        });

        const paid = rows.filter(
          (row) => row.paymentStatus === 'PAID',
        ).length;

        const free = rows.filter(
          (row) => row.paymentStatus === 'FREE',
        ).length;

        const pendingPayments = rows.filter(
          (row) => row.paymentStatus === 'PENDING',
        ).length;

        const refunded = rows.filter(
          (row) => row.paymentStatus === 'REFUNDED',
        ).length;

        const registry = {
          eventId: event._id.toString(),
          eventName: event.name,
          currency: 'INR',
          registrations: rows.length,
          paid,
          free,
          pendingPayments,
          refunded,
          revenueMinor: rows.reduce(
            (total, row) =>
              total +
              (row.paymentStatus === 'PAID' ? row.amountMinor : 0),
            0,
          ),
          checkedIn: rows.filter(
            (row) => row.checkInStatus === CheckInStatus.CHECKED_IN,
          ).length,
          promoRedemptions: discountCodes.reduce(
            (total, code) => total + code.usedCount,
            0,
          ),
          rows,
          promoCodes: discountCodes,
        };

        logger.info('registry fetched successfully', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
          eventId: event._id,
          registrations: rows.length,
        });

        return reply.status(200).send({
          success: true,
          data: registry,
        });
      } catch (error) {
        logger.error('registry fetch failed', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  app.get('/:eventId/communications', { preHandler: authenticateOrganizer }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const params = eventIdSchema.safeParse(request.params);

      if (!params.success) {
          logger.warn('registry fetch failed: invalid event ID', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            error: params.error.flatten(),
        });

        return reply.status(400).send({
            success: false,
            error: 'validation failed',
            message: params.error.flatten(),
          });
      }

      const event = await Event.findOne({
        _id: params.data.eventId,
        isVerified: true,
      });

      if (!event) {
        logger.warn('event not found', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
          eventId: params.data.eventId,
        });

        return reply.status(404).send({
          success: false,
          error: 'Event not found',
        });
      }

      const communications = await Communication.find({ eventId:params.data.eventId })
        .sort({ createdAt: -1 })
        .lean();

      logger.info('communications fetched successfully', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 200,
        eventId: params.data.eventId,
        count: communications.length,
      });

      return reply.status(200).send({
        success: true,
        data: communications.map((communication) => ({
          id: communication._id.toString(),
          eventId: communication.eventId.toString(),
          channel: communication.channel,
          subject: communication.subject,
          body: communication.body,
          preview: communication.preview,
          audience: communication.audience,
          audienceKey: communication.audienceKey,
          status: communication.status,
          recipients: communication.recipients,
          delivery: communication.delivery,
          queuedAt: communication.queuedAt?.toISOString(),
          startedAt: communication.startedAt?.toISOString(),
          sentAt: communication.sentAt?.toISOString(),
          completedAt: communication.completedAt?.toISOString(),
          createdAt: communication.createdAt.toISOString(),
          lastError: communication.lastError,
          fromName: communication.fromName,
          fromEmail: communication.fromEmail,
          replyTo: communication.replyTo,
          provider: communication.provider,
          test: communication.test,
        })),
      });
    } catch (error) {
      logger.error('failed to fetch communications', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      return handleDbError(error, request, reply);
    }
  },
  );

  app.post('/:eventId/communications/test', { preHandler: authenticateOrganizer }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const params = eventIdSchema.safeParse(request.params);

      if (!params.success) {
        logger.warn('communication test failed: invalid event ID', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 400,
          error: params.error.flatten(),
        });

        return reply.status(400).send({
          success: false,
          error: 'validation failed',
          message: params.error.flatten(),
        });
      }

      const parsed = communicationTestSchema.safeParse(request.body);

      if (!parsed.success) {
        logger.warn('communication test validation failed', {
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

      const { subject, body, preview } = parsed.data;
      const message = body ?? preview!;
      const eventId = params.data.eventId;

      const event = await Event.findOne({
        _id: eventId,
        isVerified: true,
      });

      if (!event) {
        logger.warn('event not found', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
          eventId,
        });

        return reply.status(404).send({
          success: false,
          error: 'Event not found',
        });
      }

      const organizer = await Organizer.findById(request.organizer.id);
      if (!organizer) {
        logger.warn('organizer not found', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
          eventId,
        });

        return reply.status(404).send({
          success: false,
          error: 'organizer not found',
        });
      }

      const email = organizer.email

      await sendCommunicationTestEmail({
        email,
        subject,
        message,
        eventName: event.name,
      });

      logger.info('communication test email sent', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 200,
        eventId,
        email,
      });

      return reply.status(200).send({
        success: true,
        data: {
          sentTo: email,
          subject,
          status: 'SENT',
          provider: 'smtp',
        },
      });
    } catch (error) {
      logger.error('failed to send communication test email', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      return handleDbError(error, request, reply);
    }
  });

  app.get('/:eventId/communications/:communicationId', { preHandler: authenticateOrganizer }, async (request: FastifyRequest, reply: FastifyReply) => {
  try {
    const params = communicationParamsSchema.safeParse(request.params);

    if (!params.success) {
      logger.warn('communication fetch failed: invalid params', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 400,
        error: params.error.flatten(),
      });

      return reply.status(400).send({
        success: false,
        error: 'validation failed',
        message: params.error.flatten(),
      });
    }

    const { eventId, communicationId } = params.data;

    const event = await Event.findOne({
      _id: eventId,
      isVerified: true,
    });

    if (!event) {
      logger.warn('event not found', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 404,
        eventId,
      });

      return reply.status(404).send({
        success: false,
        error: 'Event not found',
      });
    }

    const communication = await Communication.findOne({
      _id: communicationId,
      eventId,
    }).lean();

    if (!communication) {
      logger.warn('communication not found', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 404,
        eventId,
        communicationId,
      });

      return reply.status(404).send({
        success: false,
        error: 'Communication not found',
      });
    }

    logger.info('communication fetched successfully', {
      method: request.method,
      route: request.routeOptions.url,
      statusCode: 200,
      eventId,
      communicationId,
    });

    return reply.status(200).send({
      success: true,
      data: {
        id: communication._id.toString(),
        eventId: communication.eventId.toString(),
        channel: communication.channel,
        subject: communication.subject,
        body: communication.body,
        preview: communication.preview,
        audience: communication.audience,
        audienceKey: communication.audienceKey,
        status: communication.status,
        recipients: communication.recipients,
        delivery: communication.delivery,
        queuedAt: communication.queuedAt?.toISOString(),
        startedAt: communication.startedAt?.toISOString(),
        sentAt: communication.sentAt?.toISOString(),
        completedAt: communication.completedAt?.toISOString(),
        createdAt: communication.createdAt.toISOString(),
        lastError: communication.lastError,
        fromName: communication.fromName,
        fromEmail: communication.fromEmail,
        replyTo: communication.replyTo,
        provider: communication.provider,
        test: communication.test,
      },
    });
  } catch (error) {
    logger.error('failed to fetch communication', {
      method: request.method,
      route: request.routeOptions.url,
      statusCode: 500,
      error,
    });

    return handleDbError(error, request, reply);
  }
  });

  app.post('/:eventId/communications/:communicationId/retry', { preHandler: authenticateOrganizer }, async (request: FastifyRequest, reply: FastifyReply) => {
  try {
    const params = communicationParamsSchema.safeParse(request.params);

    if (!params.success) {
      logger.warn('communication retry failed: invalid params', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 400,
        error: params.error.flatten(),
      });

      return reply.status(400).send({
        success: false,
        error: 'validation failed',
        message: params.error.flatten(),
      });
    }

    const { eventId, communicationId } = params.data;

    const event = await Event.findOne({
      _id: eventId,
      isVerified: true,
    });

    if (!event) {
      logger.warn('communication retry failed: event not found', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 404,
        eventId,
      });

      return reply.status(404).send({
        success: false,
        error: 'Event not found',
      });
    }

    const communication = await Communication.findOne({
      _id: communicationId,
      eventId,
    });

    if (!communication) {
      logger.warn('communication retry failed: communication not found', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 404,
        eventId,
        communicationId,
      });

      return reply.status(404).send({
        success: false,
        error: 'Communication not found',
      });
    }

    if (
      communication.status !== CommunicationStatus.PARTIAL &&
      communication.status !== CommunicationStatus.FAILED
    ) {
      logger.warn('communication retry rejected: not retryable', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 409,
        eventId,
        communicationId,
        status: communication.status,
      });

      return reply.status(409).send({
        success: false,
        error: 'Communication is not retryable',
        message: 'Only partially sent or failed communications can be retried.',
      });
    }

    const failedCount = communication.delivery.failed;

    if (failedCount <= 0) {
      return reply.status(409).send({
        success: false,
        error: 'No failed recipients to retry',
      });
    }

    communication.status = CommunicationStatus.QUEUED;
    communication.queuedAt = new Date();
    communication.startedAt = undefined;
    communication.completedAt = undefined;
    communication.lastError = undefined;
    communication.delivery.queued = failedCount;
    communication.delivery.failed = 0;

    await communication.save();

    logger.info('communication retry queued successfully', {
      method: request.method,
      route: request.routeOptions.url,
      statusCode: 200,
      eventId,
      communicationId,
      retryCount: failedCount,
    });

    return reply.status(200).send({
      success: true,
      data: communication,
    });
  } catch (error) {
    logger.error('failed to retry communication', {
      method: request.method,
      route: request.routeOptions.url,
      statusCode: 500,
      error,
    });

    return handleDbError(error, request, reply);
  }
  });

  app.post('/:eventId/communications/:communicationId/cancel', { preHandler: authenticateOrganizer }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const params = communicationParamsSchema.safeParse(request.params);

      if (!params.success) {
        logger.warn('communication cancel failed: invalid params', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 400,
          error: params.error.flatten(),
        });

        return reply.status(400).send({
          success: false,
          error: 'validation failed',
          message: params.error.flatten(),
        });
      }

      const { eventId, communicationId } = params.data;

      const event = await Event.findOne({
        _id: eventId,
        isVerified: true,
      });

      if (!event) {
        logger.warn('communication cancel failed: event not found', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
          eventId,
        });

        return reply.status(404).send({
          success: false,
          error: 'Event not found',
        });
      }

      const communication = await Communication.findOne({
        _id: communicationId,
        eventId,
      });

      if (!communication) {
        logger.warn('communication cancel failed: communication not found', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
          eventId,
          communicationId,
        });

        return reply.status(404).send({
          success: false,
          error: 'Communication not found',
        });
      }

      if (
        communication.status !== CommunicationStatus.QUEUED &&
        communication.status !== CommunicationStatus.SENDING
      ) {
        logger.warn('communication cancel rejected: not cancellable', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 409,
          eventId,
          communicationId,
          status: communication.status,
        });

        return reply.status(409).send({
          success: false,
          error: 'Communication is not cancellable',
          message: 'This communication is no longer queued.',
        });
      }

      communication.status = CommunicationStatus.CANCELLED;
      communication.delivery.queued = 0;
      communication.completedAt = new Date();

      await communication.save();

      logger.info('communication cancelled successfully', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 200,
        eventId,
        communicationId,
      });

      return reply.status(200).send({
        success: true,
        data: communication,
      });
    } catch (error) {
      logger.error('failed to cancel communication', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });

      return handleDbError(error, request, reply);
    }
  });

  app.get('/:eventId/badges', async (request: FastifyRequest, reply: FastifyReply) => {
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
          message: parsedParams.error.flatten(),
        });
      }
 
      const event = await Event.findById(parsedParams.data.eventId);
 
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
 
      const badges = await BadgeDesign.find({
        eventId: parsedParams.data.eventId,
      }).sort({ createdAt: -1 });
 
      return reply.status(200).send({
        success: true,
        message: 'Badges fetched successfully',
        badges,
      });
    } catch (error) {
      logger.error('Failed to fetch badges', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });
 
      handleDbError(error, request, reply);
    }
  });

   app.post('/:eventId/badges', async (request: FastifyRequest, reply: FastifyReply) => {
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
          message: parsedParams.error.flatten(),
        });
      }
 
      const parsedBody = createBadgeDesignSchema.safeParse(request.body);
 
      if (!parsedBody.success) {
        logger.warn('Badge design validation failed', {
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
 
      const event = await Event.findById(parsedParams.data.eventId);
 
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
 
      const input = parsedBody.data;
 
      const badge = await BadgeDesign.create({
        eventId: parsedParams.data.eventId,
        name: input.name,
        description: input.description,
        layout: input.layout,
        accent: input.accent,
        fields: input.fields,
        footer: input.footer,
        backgroundImage: input.backgroundImage || undefined,
        backgroundPreset: input.backgroundPreset || undefined,
        canvasFields: input.canvasFields,
        canvasWidth: input.canvasFields ? bounded(input.canvasWidth, 200, 2000, 600) : undefined,
        canvasHeight: input.canvasFields ? bounded(input.canvasHeight, 200, 2000, 900) : undefined,
        previewAttendeeId: input.previewAttendeeId || undefined,
        previewAttendeeName: input.previewAttendeeName || undefined,
        status: input.status,
      });
 
      return reply.status(201).send({
        success: true,
        message: 'Badge created successfully',
        badge,
      });
    } catch (error) {
      logger.error('Failed to create badge', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 500,
        error,
      });
 
      handleDbError(error, request, reply);
    }
  });
  
}