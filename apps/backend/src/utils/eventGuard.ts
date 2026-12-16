import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import mongoose from 'mongoose';
import Event from '../models/event.models';
import { authenticateOrganizer } from '../utils/authenticateOrganizer';
import { handleDbError } from '../utils/error.util';
import { logger } from '../utils/logger';
import { checkEventPermission, EventPermissions } from './event-permission';

const { FULL_ACCESS, MANAGEMENT, VOLUNTEER_MANAGEMENT, VOLUNTEER_ACCESS } = EventPermissions;

const ANY_USER = 'ANY_USER';

type Rule =
  | typeof FULL_ACCESS
  | typeof MANAGEMENT
  | typeof VOLUNTEER_MANAGEMENT
  | typeof VOLUNTEER_ACCESS
  | typeof ANY_USER;

const ROUTE_RULES: Record<string, Rule> = {
  // Event lifecycle and settings
  'GET /:eventId': VOLUNTEER_ACCESS,
  'POST /:eventId/publish': FULL_ACCESS,
  'POST /:eventId/cancel': FULL_ACCESS,
  'GET /:eventId/settings': MANAGEMENT,
  'PATCH /:eventId/settings': FULL_ACCESS,
  'GET /:eventId/website': MANAGEMENT,
  'GET /:eventId/registration-form': MANAGEMENT,
  'PATCH /:eventId/registration-form': MANAGEMENT,
  'GET /:eventId/venue': VOLUNTEER_ACCESS,
  'PATCH /:eventId/venue': MANAGEMENT,

  // Attendees and registrations
  'GET /:eventId/attendees': MANAGEMENT,
  'GET /:eventId/attendees/:registrationId': MANAGEMENT,
  'POST /:eventId/attendees/:registrationId/notes': MANAGEMENT,
  'POST /:eventId/attendees/bulk': MANAGEMENT,
  'POST /:eventId/attendees/export': MANAGEMENT,
  'POST /:eventId/registrations/:registrationId/approve': MANAGEMENT,
  'POST /:eventId/registrations/:registrationId/reject': MANAGEMENT,
  'GET /:eventId/waitlist': MANAGEMENT,
  'POST /:eventId/waitlist/:entryId/promote': MANAGEMENT,
  'GET /:eventId/registry': MANAGEMENT,

  // Tickets, orders, discounts
  'GET /:eventId/ticket-types': MANAGEMENT,
  'POST /:eventId/ticket-types': MANAGEMENT,
  'PATCH /:eventId/ticket-types/:ticketTypeId': MANAGEMENT,
  'GET /:eventId/tickets': MANAGEMENT,
  'POST /:eventId/tickets/:ticketId/revoke': MANAGEMENT,
  'POST /:eventId/tickets/:ticketId/reissue': MANAGEMENT,
  'GET /:eventId/orders': MANAGEMENT,
  'POST /:eventId/orders/:orderId/refund': FULL_ACCESS,
  'GET /:eventId/discounts': MANAGEMENT,
  'POST /:eventId/discounts': MANAGEMENT,
  'POST /:eventId/discounts/volunteers': MANAGEMENT,

  // Check-in
  'GET /:eventId/checkins/summary': VOLUNTEER_ACCESS,
  'POST /:eventId/checkins': VOLUNTEER_ACCESS,
  'POST /:eventId/checkins/manual': VOLUNTEER_ACCESS,
  'GET /:eventId/checkin-manifest': VOLUNTEER_ACCESS,

  // Programme
  'GET /:eventId/analytics/summary': MANAGEMENT,
  'POST /:eventId/agenda': MANAGEMENT,
  'POST /:eventId/agenda/tracks': MANAGEMENT,
  'PATCH /:eventId/agenda/:sessionId': MANAGEMENT,
  'DELETE /:eventId/agenda/:sessionId': MANAGEMENT,
  'POST /:eventId/speakers': MANAGEMENT,
  'GET /:eventId/workshops': VOLUNTEER_ACCESS,
  'POST /:eventId/workshops': MANAGEMENT,
  'GET /:eventId/session-registrations': MANAGEMENT,
  'PATCH /:eventId/session-registrations/:sessionRegistrationId': MANAGEMENT,
  // Attendee self-registration: the handler requires a CONFIRMED registration
  'POST /:eventId/workshops/:workshopId/register': ANY_USER,

  // Speakers
  'PATCH /:eventId/speaker-form': MANAGEMENT,
  'GET /:eventId/speaker-invites': MANAGEMENT,
  'PATCH /:eventId/speaker-invites': MANAGEMENT,
  'GET /:eventId/speaker-applications': MANAGEMENT,
  'POST /:eventId/speaker-applications/:applicationId/approve': MANAGEMENT,
  'POST /:eventId/speaker-applications/:applicationId/decline': MANAGEMENT,

  // Sponsors
  'GET /:eventId/sponsor-tiers': MANAGEMENT,
  'POST /:eventId/sponsor-tiers': MANAGEMENT,
  'GET /:eventId/sponsors': MANAGEMENT,
  'POST /:eventId/sponsors': MANAGEMENT,
  'GET /:eventId/sponsors/analytics': MANAGEMENT,
  'GET /:eventId/sponsor-form': MANAGEMENT,
  'PATCH /:eventId/sponsor-form': MANAGEMENT,
  'GET /:eventId/sponsor-applications': MANAGEMENT,
  'POST /:eventId/sponsor-applications/:applicationId/approve': MANAGEMENT,
  'POST /:eventId/sponsor-applications/:applicationId/invite': MANAGEMENT,
  'POST /:eventId/sponsor-applications/:applicationId/decline': MANAGEMENT,

  // Volunteers
  'GET /:eventId/volunteers': VOLUNTEER_MANAGEMENT,
  'POST /:eventId/volunteers': VOLUNTEER_MANAGEMENT,
  'PATCH /:eventId/volunteers/:volunteerId': VOLUNTEER_MANAGEMENT,
  'GET /:eventId/volunteer-shifts': VOLUNTEER_MANAGEMENT,
  'POST /:eventId/volunteer-shifts': VOLUNTEER_MANAGEMENT,
  'GET /:eventId/volunteer-tasks': VOLUNTEER_MANAGEMENT,
  'POST /:eventId/volunteer-tasks': VOLUNTEER_MANAGEMENT,
  'PATCH /:eventId/volunteer-tasks/:taskId': VOLUNTEER_MANAGEMENT,

  // Communications, certificates, badges
  'GET /:eventId/communications': MANAGEMENT,
  'POST /:eventId/communications': MANAGEMENT,
  'POST /:eventId/communications/test': MANAGEMENT,
  'GET /:eventId/communications/:communicationId': MANAGEMENT,
  'POST /:eventId/communications/:communicationId/retry': MANAGEMENT,
  'POST /:eventId/communications/:communicationId/cancel': MANAGEMENT,
  'GET /:eventId/certificate-templates': MANAGEMENT,
  'GET /:eventId/certificates': MANAGEMENT,
  'POST /:eventId/certificates/:certificateId/revoke': FULL_ACCESS,
  'GET /:eventId/certificate-jobs': MANAGEMENT,
  'POST /:eventId/certificates/generate': MANAGEMENT,
  'GET /:eventId/badges': MANAGEMENT,
  'POST /:eventId/badges': MANAGEMENT,
  'GET /:eventId/badge-jobs': MANAGEMENT,
  'POST /:eventId/badge-jobs': MANAGEMENT,

  'GET /:eventId/members': VOLUNTEER_ACCESS,
  'POST /:eventId/members': VOLUNTEER_ACCESS,
  'PATCH /:eventId/members/:memberId': VOLUNTEER_ACCESS,
  'GET /:eventId/access': VOLUNTEER_ACCESS,
  'POST /:eventId/access/roles': VOLUNTEER_ACCESS,
  'PATCH /:eventId/roles': VOLUNTEER_ACCESS,
  'DELETE /:eventId/roles/:organizerId': VOLUNTEER_ACCESS,
};

const ruleFor = (method: string, path: string): Rule | undefined =>
  ROUTE_RULES[`${method === 'HEAD' ? 'GET' : method} ${path}`];

export function registerEventGuard(app: FastifyInstance): void {
  app.addHook('onRoute', (route) => {
    for (const method of [route.method].flat()) {
      if (!ruleFor(method, route.routePath)) {
        throw new Error(`No permission rule for ${method} ${route.routePath}`);
      }
    }
  });

  // Plugin hooks run before route-level preHandlers, so authenticate here first
  app.addHook('preHandler', authenticateOrganizer);

  app.addHook('preHandler', async (request: FastifyRequest, reply: FastifyReply) => {
    const path = request.routeOptions.url?.slice(app.prefix.length) ?? '';
    const rule = ruleFor(request.method, path);

    if (!rule) {
      return reply.status(403).send({ success: false, message: 'Forbidden' });
    }
    if (rule === ANY_USER) return;

    const { eventId } = request.params as { eventId?: string };
    if (!eventId || !mongoose.isValidObjectId(eventId)) {
      return reply.status(400).send({ success: false, message: 'Invalid event ID' });
    }

    try {
      const event = await Event.findById(eventId);
      if (!event) {
        return reply.status(404).send({ success: false, message: 'Event not found' });
      }

      const isCreator = event.organiserId?.toString() === request.organizer.id;
      const allowed =
        isCreator ||
        checkEventPermission({
          event,
          organizerId: request.organizer.id,
          allowedRoles: [...rule],
        });

      if (!allowed) {
        logger.warn('Event permission denied', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 403,
          eventId,
          organizerId: request.organizer.id,
        });
        return reply.status(403).send({
          success: false,
          message: 'You are not authorized to perform this action for this event',
        });
      }
    } catch (error) {
      handleDbError(error, request, reply);
      return reply;
    }
  });
}