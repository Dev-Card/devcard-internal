import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { authenticateOrganizer } from '../utils/authenticateOrganizer';
import { handleDbError } from '../utils/error.util';
import { logger } from '../utils/logger';
import { TicketStatus } from '../models/types';
import mongoose from 'mongoose';
import crypto from 'crypto'
import { sendVerificationEmail } from '../services/emailService';

import {
    updateProfileSchema, 
    paginationSchema, 
    registrationParamsSchema, 
    ticketParamsSchema, 
    notificationParamsSchema
} from '../validations/me.validation'

import { Organizer } from '../models/organiser.model';
import Registration from '../models/registration.model';
import Ticket from '../models/ticket.model';
import { RegistrationStatus } from '../models/types';
import { Certificate } from '../models/certificate.model';
import { Notification } from '../models/notification.model';
import Event from '../models/event.models';



export async function meRoutes(app: FastifyInstance): Promise<void> {
    // PATCH /me
    app.patch(
    '',
    { preHandler: authenticateOrganizer },
    async (request: FastifyRequest, reply: FastifyReply) => {
        try {
        const organizerId = request.organizer.id;

        const parsedBody = updateProfileSchema.safeParse(request.body);

        if (!parsedBody.success) {
            logger.warn('profile update validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            organizerId,
            error: parsedBody.error.flatten(),
            });

            return reply.status(400).send({
            success: false,
            error: 'Validation failed',
            message: parsedBody.error.flatten(),
            });
        }

        const { name, email } = parsedBody.data;

        const organizer = await Organizer.findById(organizerId);

        if (!organizer) {
            logger.warn('organizer profile not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
            organizerId,
            });

            return reply.status(404).send({
            success: false,
            error: 'Not found',
            message: 'User not found',
            });
        }

        const emailChanged = email !== undefined && email !== organizer.email;

        if (emailChanged) {
            const existingProfile = await Organizer.findOne({
            email,
            _id: { $ne: organizerId },
            });

            if (existingProfile) {
            logger.warn('organizer email already exists', {
                method: request.method,
                route: request.routeOptions.url,
                statusCode: 409,
                organizerId,
            });

            return reply.status(409).send({
                success: false,
                message: 'Unable to update profile. Please review your details and try again.',
            });
            }
        }

        if (name !== undefined) {
            organizer.organizationName = name;
        }

        let verificationToken: string | undefined;

        if (emailChanged) {
            verificationToken = crypto.randomBytes(32).toString('hex');

            const verificationTokenHash = crypto
            .createHash('sha256')
            .update(verificationToken)
            .digest('hex');

            const verificationExpires = new Date(
            Date.now() + 15 * 60 * 1000,
            );

            organizer.email = email;
            organizer.emailVerified = false;
            organizer.emailVerificationToken = verificationTokenHash;
            organizer.emailVerificationExpires = verificationExpires;
        }

        await organizer.save();

        if (emailChanged && verificationToken) {
            try {
            await sendVerificationEmail({
                email,
                organizerName: organizer.organizationName,
                verificationToken,
            });
            } catch (error) {
            logger.error('failed to send profile verification email', {
                method: request.method,
                route: request.routeOptions.url,
                statusCode: 500,
                organizerId,
                error,
            });

            return reply.status(500).send({
                success: false,
                error: 'Email delivery failed',
                message: 'Profile updated, but verification email could not be sent. Please request another verification email.',
            });
            }
        }

        const updatedOrganizer = await Organizer.findById(organizerId).select(
            '-password -securityPinHash -emailVerificationToken',
        );

        logger.info('organizer profile updated', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 200,
            organizerId,
            emailChanged,
        });

        return reply.status(200).send({
            success: true,
            message: emailChanged
            ? 'Profile updated. Please verify your new email address.'
            : 'Profile updated successfully.',
            data: updatedOrganizer,
        });
        } catch (error) {
        logger.error('failed to update organizer profile', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 500,
            error,
        });

        return handleDbError(error, request, reply);
        }
    },
    );

  // GET /me/registrations
  app.get(
    '/registrations',
    { preHandler: authenticateOrganizer },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const organizerId = request.organizer.id;
        const parsedQuery = paginationSchema.safeParse(request.query);

        if (!parsedQuery.success) {
          logger.warn('registration pagination validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            organizerId,
            error: parsedQuery.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'Validation failed',
            messmongooseage: parsedQuery.error.flatten(),
          });
        }

        const { page, limit } = parsedQuery.data;
        const skip = (page - 1) * limit;

        const [registrations, total] = await Promise.all([
          Registration.find({ ownerUserId: organizerId })
            .populate('eventId')
            .populate('ticketId')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit),
          Registration.countDocuments({ ownerUserId: organizerId }),
        ]);

        logger.info('user registrations fetched', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
          organizerId,
          count: registrations.length,
        });

        return reply.status(200).send({
          success: true,
          data: registrations,
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
          },
        });
      } catch (error) {
        logger.error('failed to fetch user registrations', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  // GET /me/registrations/:registrationId
  app.get(
    '/registrations/:registrationId',
    { preHandler: authenticateOrganizer },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const organizerId = request.organizer.id;
        const parsedParams = registrationParamsSchema.safeParse(request.params);

        if (!parsedParams.success) {
          logger.warn('registration params validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            organizerId,
            error: parsedParams.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'Validation failed',
            message: parsedParams.error.flatten(),
          });
        }

        const registration = await Registration.findOne({
          _id: parsedParams.data.registrationId,
          ownerUserId: organizerId,
        })
          .populate('eventId')
          .populate('ticketId');

        if (!registration) {
          logger.warn('registration not found or access denied', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
            organizerId,
            registrationId: parsedParams.data.registrationId,
          });

          return reply.status(404).send({
            success: false,
            error: 'Not found',
            message: 'Registration not found',
          });
        }

        logger.info('registration fetched', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
          organizerId,
          registrationId: registration.id,
        });

        return reply.status(200).send({
          success: true,
          data: registration,
        });
      } catch (error) {
        logger.error('failed to fetch registration', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  // POST /me/registrations/:registrationId/cancel
  app.post(
    '/registrations/:registrationId/cancel',
    { preHandler: authenticateOrganizer },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const session = await mongoose.startSession();

      try {
        const organizerId = request.organizer.id;
        const parsedParams = registrationParamsSchema.safeParse(request.params);

        if (!parsedParams.success) {
          logger.warn('registration cancellation params validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            organizerId,
            error: parsedParams.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'Validation failed',
            message: parsedParams.error.flatten(),
          });
        }

        let registration: any = null;

        await session.withTransaction(async () => {
          registration = await Registration.findOne({
            _id: parsedParams.data.registrationId,
            ownerUserId: organizerId,
          }).session(session);

          if (!registration) {
            return;
          }

          if (
            registration.status === RegistrationStatus.CANCELLED ||
            registration.status === RegistrationStatus.ATTENDED
          ) {
            return;
          }

          const wasConfirmed =
            registration.status === RegistrationStatus.CONFIRMED;

          registration.status = RegistrationStatus.CANCELLED;
          await registration.save({ session });

          await Ticket.updateOne(
            { registrationId: registration._id },
            {
              $set: {
                status: TicketStatus.CANCELLED,
              },
            },
            { session },
          );

          if (wasConfirmed) {
            await Event.updateOne(
              {
                _id: registration.eventId,
                registeredCount: { $gt: 0 },
              },
              {
                $inc: { registeredCount: -1 },
              },
              { session },
            );
          }
        });

        if (!registration) {
          logger.warn('registration cancellation failed: not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
            organizerId,
            registrationId: parsedParams.data.registrationId,
          });

          return reply.status(404).send({
            success: false,
            error: 'Not found',
            message: 'Registration not found',
          });
        }

        let alreadyCancelled = false;
        if (alreadyCancelled) {
        return reply.status(409).send({
            success: false,
            message: 'Registration is already cancelled',
        });
        }

        const updatedRegistration = await Registration.findById(
          registration._id,
        )
          .populate('eventId')
          .populate('ticketId');

        logger.info('registration cancelled', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
          organizerId,
          registrationId: registration.id,
        });

        if (
          registration.paymentStatus &&
          !['FREE', 'UNPAID', 'NOT_REQUIRED', 'REFUNDED'].includes(
            registration.paymentStatus,
          )
        ) {
          logger.warn('registration cancelled; payment refund requires payment provider integration', {
            method: request.method,
            route: request.routeOptions.url,
            organizerId,
            registrationId: registration.id,
            paymentStatus: registration.paymentStatus,
          });
        }

        return reply.status(200).send({
          success: true,
          data: updatedRegistration,
        });
      } catch (error) {
        logger.error('failed to cancel registration', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      } finally {
        await session.endSession();
      }
    },
  );

  // GET /me/tickets
  app.get(
    '/tickets',
    { preHandler: authenticateOrganizer },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const organizerId = request.organizer.id;
        const parsedQuery = paginationSchema.safeParse(request.query);

        if (!parsedQuery.success) {
          logger.warn('ticket pagination validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            organizerId,
            error: parsedQuery.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'Validation failed',
            message: parsedQuery.error.flatten(),
          });
        }

        const { page, limit } = parsedQuery.data;
        const skip = (page - 1) * limit;

        const registrations = await Registration.find({
          ownerUserId: organizerId,
        }).select('_id');

        const registrationIds = registrations.map(
          registration => registration._id,
        );

        const [tickets, total] = await Promise.all([
          Ticket.find({ registrationId: { $in: registrationIds } })
            .populate('eventId')
            .populate('registrationId')
            .sort({ issuedAt: -1 })
            .skip(skip)
            .limit(limit),
          Ticket.countDocuments({
            registrationId: { $in: registrationIds },
          }),
        ]);

        logger.info('user tickets fetched', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
          organizerId,
          count: tickets.length,
        });

        return reply.status(200).send({
          success: true,
          data: tickets,
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
          },
        });
      } catch (error) {
        logger.error('failed to fetch user tickets', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  // GET /me/tickets/:ticketId
  app.get(
    '/tickets/:ticketId',
    { preHandler: authenticateOrganizer },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const organizerId = request.organizer.id;
        const parsedParams = ticketParamsSchema.safeParse(request.params);

        if (!parsedParams.success) {
          logger.warn('ticket params validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            organizerId,
            error: parsedParams.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'Validation failed',
            message: parsedParams.error.flatten(),
          });
        }

        const ticket = await Ticket.findById(parsedParams.data.ticketId)
          .populate('eventId')
          .populate('registrationId');

        if (!ticket) {
          logger.warn('ticket not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
            organizerId,
            ticketId: parsedParams.data.ticketId,
          });

          return reply.status(404).send({
            success: false,
            error: 'Not found',
            message: 'Ticket not found',
          });
        }

        const registration = await Registration.findOne({
          _id: ticket.registrationId,
          ownerUserId: organizerId,
        });

        if (!registration) {
          logger.warn('unauthorized ticket access attempt', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 403,
            organizerId,
            ticketId: ticket.id,
          });

          return reply.status(403).send({
            success: false,
            error: 'Forbidden',
            message: 'You do not have permission to access this ticket',
          });
        }

        logger.info('ticket fetched', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
          organizerId,
          ticketId: ticket.id,
        });

        return reply.status(200).send({
          success: true,
          data: ticket,
        });
      } catch (error) {
        logger.error('failed to fetch ticket', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  // GET /me/notifications
  app.get(
    '/notifications',
    { preHandler: authenticateOrganizer },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const organizerId = request.organizer.id;
        const parsedQuery = paginationSchema.safeParse(request.query);

        if (!parsedQuery.success) {
          logger.warn('notification pagination validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            organizerId,
            error: parsedQuery.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'Validation failed',
            message: parsedQuery.error.flatten(),
          });
        }

        const { page, limit } = parsedQuery.data;
        const skip = (page - 1) * limit;

        const [notifications, total] = await Promise.all([
          Notification.find({ recipientId: organizerId })
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit),
          Notification.countDocuments({ recipientId: organizerId }),
        ]);

        logger.info('user notifications fetched', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
          organizerId,
          count: notifications.length,
        });

        return reply.status(200).send({
          success: true,
          data: notifications,
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
          },
        });
      } catch (error) {
        logger.error('failed to fetch notifications', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  // PATCH /me/notifications/:notificationId/read
  app.patch(
    '/notifications/:notificationId/read',
    { preHandler: authenticateOrganizer },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const organizerId = request.organizer.id;
        const parsedParams = notificationParamsSchema.safeParse(request.params);

        if (!parsedParams.success) {
          logger.warn('notification params validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            organizerId,
            error: parsedParams.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'Validation failed',
            message: parsedParams.error.flatten(),
          });
        }

        const notification = await Notification.findOneAndUpdate(
          {
            _id: parsedParams.data.notificationId,
            recipientId: organizerId,
          },
          {
            $set: {
              isRead: true,
              readAt: new Date(),
            },
          },
          { new: true, runValidators: true },
        );

        if (!notification) {
          logger.warn('notification not found or access denied', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
            organizerId,
            notificationId: parsedParams.data.notificationId,
          });

          return reply.status(404).send({
            success: false,
            error: 'Not found',
            message: 'Notification not found',
          });
        }

        logger.info('notification marked as read', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
          organizerId,
          notificationId: notification.id,
        });

        return reply.status(200).send({
          success: true,
          data: notification,
        });
      } catch (error) {
        logger.error('failed to mark notification as read', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  // GET /me/certificates
  app.get(
    '/certificates',
    { preHandler: authenticateOrganizer },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const organizerId = request.organizer.id;
        const parsedQuery = paginationSchema.safeParse(request.query);

        if (!parsedQuery.success) {
          logger.warn('certificate pagination validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            organizerId,
            error: parsedQuery.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'Validation failed',
            message: parsedQuery.error.flatten(),
          });
        }

        const { page, limit } = parsedQuery.data;
        const skip = (page - 1) * limit;

        const [certificates, total] = await Promise.all([
          Certificate.find({ organizerId })
            .populate('eventId')
            .sort({ issuedAt: -1 })
            .skip(skip)
            .limit(limit),
          Certificate.countDocuments({ organizerId }),
        ]);

        logger.info('user certificates fetched', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
          organizerId,
          count: certificates.length,
        });

        return reply.status(200).send({
          success: true,
          data: certificates,
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
          },
        });
      } catch (error) {
        logger.error('failed to fetch certificates', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
          error,
        });

        return handleDbError(error, request, reply);
      }
    },
  );

  // GET /me/events
  app.get(
    '/events',
    { preHandler: authenticateOrganizer },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const organizerId = request.organizer.id;

        const events = await Event.find({
          'roles.organizerId': organizerId,
        }).sort({ startsAt: -1 });

        logger.info('user events fetched', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
          organizerId,
          count: events.length,
        });

        return reply.status(200).send({
          success: true,
          data: events,
        });
      } catch (error) {
        logger.error('failed to fetch user events', {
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