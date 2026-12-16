import { jsonSchemaTransform } from 'fastify-type-provider-zod';
import { z, type ZodTypeAny } from 'zod';
import * as auth from '../validations/organiser.validation.js';
import * as ev from '../validations/event.validation.js';
import * as org from '../validations/organisation.validation.js';
import * as me from '../validations/me.validation.js';
import type { FastifyDynamicSwaggerOptions } from '@fastify/swagger';

type Doc = {
  tags: string[];
  body?: ZodTypeAny;
  querystring?: ZodTypeAny;
  params?: ZodTypeAny;
  security?: Record<string, string[]>[];
};

type Transform = NonNullable<FastifyDynamicSwaggerOptions['transform']>;

const routes: Record<string, Doc> = {};
const locked = [{ cookieAuth: [] }];

function add(tag: string, key: string, schema: Omit<Doc, 'tags'> = {}) {
  routes[key] = { tags: [tag], ...schema };
}

const A = '/organizers';
add('Auth', `POST ${A}/auth/register`, { body: auth.registerSchema });
add('Auth', `POST ${A}/auth/login`, { body: auth.loginSchema });
add('Auth', `GET ${A}/auth/github`);
add('Auth', `GET ${A}/github/callback`, { querystring: auth.oauthCallbackSchema });
add('Auth', `GET ${A}/auth/google`);
add('Auth', `GET ${A}/google/callback`, { querystring: auth.oauthCallbackSchema });
add('Auth', `POST ${A}/auth/logout`, { security: locked });
add('Auth', `POST ${A}/auth/verify-email`, { querystring: auth.verifyEmailSchema });
add('Auth', `GET ${A}/auth/verify-email`, { querystring: auth.verifyEmailSchema });
add('Auth', `POST ${A}/auth/resend-verification`, { body: auth.resendVerificationSchema });
add('Auth', `GET ${A}/auth/me`, { security: locked });
add('Auth', `POST ${A}/auth/security-pin`, { body: auth.securityPinSchema, security: locked });
add('Auth', `POST ${A}/auth/security-pin/verify`, { body: auth.securityPinSchema, security: locked });

const P = '/public/events';
const slug = { params: ev.slugSchema, security: locked };
const openSlug = { params: ev.slugSchema };
add('Public events', `GET ${P}/all`, { querystring: ev.getEventsQuerySchema });
add('Public events', `GET ${P}/:slug`, slug);
add('Public events', `GET ${P}/:slug/registration-form`, slug);
add('Public events', `POST ${P}/:slug/registrations`, { ...slug, body: ev.registrationBodySchema });
add('Public events', `GET ${P}/:slug/workshops`, slug);
add('Public events', `POST ${P}/:slug/workshops/:workshopId/register`, {
  params: ev.workshopRegistrationParamsSchema, security: locked,
});
add('Public events', `POST ${P}/:slug/waitlist`, { ...slug, body: ev.waitlistBodySchema });
// add('Public events', `GET ${P}/:slug/venue`, slug);
add('Public events', `GET ${P}/:slug/ticket-types`, slug);
add('Public events', `GET ${P}/:slug/speaker-form`, slug);
add('Public events', `POST ${P}/:slug/speaker-applications`, {
  ...openSlug, body: ev.createSpeakerApplicationSchema,
});
add('Public events', `GET ${P}/:slug/sponsors`, slug);
add('Public events', `GET ${P}/:slug/sponsor-form`, slug);
add('Public events', `POST ${P}/:slug/sponsor-applications`, {
  ...openSlug, body: ev.createSponsorApplicationSchema,
});

// ─── Public communications (communicationPublicRoutes) ───
const PC = '/public/communications';
// Mirrors unsubscribeQuerySchema, which is local to the route file
const unsubscribeQuerySchema = z.object({
  token: z.string().trim().min(1, 'Unsubscribe token is required'),
});
add('Public communications', `GET ${PC}/unsubscribe`, { querystring: unsubscribeQuerySchema });

const E = '/events/:eventId';
const id = { params: ev.eventIdSchema };
const reg = { params: ev.reqistrationIdAndEventIdSchema };
const ticket = { params: ev.eventIdAndTicketIdSchema };
const authedId = { ...id, security: locked };
const agendaSession = { params: ev.eventIdAndSessionIdSchema, security: locked };
const speakerApp = { params: ev.speakerApplicationParamsSchema, security: locked };
const sponsorApp = { params: ev.sponsorApplicationParamsSchema, security: locked };
const comm = { params: ev.communicationParamsSchema, security: locked };

add('Events', `GET ${E}`, id);
add('Events', `POST ${E}/publish`, id);
add('Events', `POST ${E}/cancel`, id);
add('Events', `GET ${E}/settings`, id);
add('Events', `PATCH ${E}/settings`, { ...id, body: ev.updateEventSettingsSchema });
add('Events', `GET ${E}/website`, id);
add('Events', `GET ${E}/registration-form`, id);
add('Events', `PATCH ${E}/registration-form`, { ...id, body: ev.registrationFormSchema });
add('Events', `GET ${E}/venue`, authedId);
add('Events', `PATCH ${E}/venue`, {...id, body: ev.venueSchema});
add('Events', `GET ${E}/registry`, authedId);

add('Team', `GET ${E}/members`, authedId);
add('Team', `POST ${E}/members`, authedId);
add('Team', `PATCH ${E}/members/:memberId`, {
  params: ev.eventMemberParamsSchema, body: ev.updateEventMemberRoleSchema, security: locked,
});
add('Team', `GET ${E}/access`, authedId);
add('Team', `POST ${E}/access/roles`, { ...authedId, body: ev.addEventRoleSchema });
add('Team', `PATCH ${E}/roles`, { ...authedId, body: ev.addEventRoleSchema });
add('Team', `DELETE ${E}/roles/:organizerId`, {
  params: ev.deleteEventRoleParamsSchema, security: locked,
});

add('Attendees', `GET ${E}/attendees`, { ...id, querystring: ev.attendeeQuerySchema });
add('Attendees', `GET ${E}/attendees/:registrationId`, reg);
add('Attendees', `POST ${E}/attendees/:registrationId/notes`, { ...reg, body: ev.attendeeNoteSchema });
add('Attendees', `POST ${E}/attendees/bulk`, { ...id, body: ev.bulkAttendeeSchema });
add('Attendees', `POST ${E}/attendees/export`, id);
add('Attendees', `POST ${E}/registrations/:registrationId/approve`, reg);
add('Attendees', `POST ${E}/registrations/:registrationId/reject`, reg);
add('Tickets', `GET ${E}/ticket-types`, id);
add('Tickets', `POST ${E}/ticket-types`, { ...id, body: ev.createTicketTypeSchema });
add('Tickets', `PATCH ${E}/ticket-types/:ticketTypeId`, { ...ticket, body: ev.updateTicketTypeSchema });
add('Tickets', `GET ${E}/tickets`, id);
add('Tickets', `POST ${E}/tickets/:ticketId/revoke`);
add('Tickets', `POST ${E}/tickets/:ticketId/reissue`);
add('Orders', `GET ${E}/orders`, id);
add('Orders', `POST ${E}/orders/:orderId/refund`, { params: ev.eventIdAndOrderIdScehma });
add('Discounts', `GET ${E}/discounts`, id);
add('Discounts', `POST ${E}/discounts`, { ...id, body: ev.createDiscountSchema });
add('Discounts', `POST ${E}/discounts/volunteers`, authedId);
add('Waitlist', `GET ${E}/waitlist`, id);
add('Waitlist', `POST ${E}/waitlist/:entryId/promote`, { params: ev.eventIdAndEntryIdSchema });
add('Check-in', `GET ${E}/checkins/summary`, id);
add('Check-in', `POST ${E}/checkins`, { ...id, body: ev.checkInSchema });
add('Check-in', `POST ${E}/checkins/manual`, { ...id, body: ev.manualCheckInSchema });
add('Check-in', `GET ${E}/checkin-manifest`, id);
add('Analytics', `GET ${E}/analytics/summary`, id);

add('Agenda', `POST ${E}/agenda`, { ...id, body: ev.createAgendaSchema });
add('Agenda', `PATCH ${E}/agenda/:sessionId`, { ...agendaSession, body: ev.updateAgendaSessionSchema });
add('Agenda', `DELETE ${E}/agenda/:sessionId`, agendaSession);
add('Agenda', `POST ${E}/agenda/tracks`, { ...authedId, body: ev.createAgendaTrackSchema });
add('Agenda', `POST ${E}/speakers`, { ...id, body: ev.createSpeakerSchema });

add('Speakers', `PATCH ${E}/speaker-form`, { ...authedId, body: ev.updateSpeakerFormSchema });
add('Speakers', `GET ${E}/speaker-invites`, authedId);
add('Speakers', `PATCH ${E}/speaker-invites`, { ...authedId, body: ev.speakerInvitationSchema });
add('Speakers', `GET ${E}/speaker-applications`, authedId);
add('Speakers', `POST ${E}/speaker-applications/:applicationId/approve`, speakerApp);
add('Speakers', `POST ${E}/speaker-applications/:applicationId/decline`, speakerApp);

add('Workshops', `GET ${E}/workshops`, id);
add('Workshops', `POST ${E}/workshops`, { ...id, body: ev.createWorkshopSchema });
add('Workshops', `GET ${E}/session-registrations`, id);
add('Workshops', `POST ${E}/workshops/:workshopId/register`, { params: ev.workshopRegistrationAndEventParamsSchema });
add('Workshops', `PATCH ${E}/session-registrations/:sessionRegistrationId`, {
  params: ev.sessionRegistrationParamsSchema, body: ev.updateSessionRegistrationSchema,
});

add('Sponsors', `GET ${E}/sponsor-tiers`, id);
add('Sponsors', `POST ${E}/sponsor-tiers`, { ...id, body: ev.createSponsorTierSchema });
add('Sponsors', `GET ${E}/sponsors`, id);
add('Sponsors', `POST ${E}/sponsors`, { ...id, body: ev.createSponsorSchema });
add('Sponsors', `GET ${E}/sponsors/analytics`, id);
add('Sponsors', `GET ${E}/sponsor-form`, authedId);
add('Sponsors', `PATCH ${E}/sponsor-form`, { ...authedId, body: ev.updateSponsorFormSchema });
add('Sponsors', `GET ${E}/sponsor-applications`, authedId);
add('Sponsors', `POST ${E}/sponsor-applications/:applicationId/approve`, sponsorApp);
add('Sponsors', `POST ${E}/sponsor-applications/:applicationId/invite`, sponsorApp);
add('Sponsors', `POST ${E}/sponsor-applications/:applicationId/decline`, sponsorApp);

add('Volunteers', `GET ${E}/volunteers`, id);
add('Volunteers', `POST ${E}/volunteers`, { ...id, body: ev.createVolunteerSchema });
add('Volunteers', `PATCH ${E}/volunteers/:volunteerId`, {
  params: ev.eventIdAndVolunteerIdSchema, body: ev.updateVolunteerSchema,
});
add('Volunteers', `GET ${E}/volunteer-shifts`, id);
add('Volunteers', `POST ${E}/volunteer-shifts`, { ...id, body: ev.createVolunteerShiftSchema });
add('Volunteers', `GET ${E}/volunteer-tasks`, id);
add('Volunteers', `POST ${E}/volunteer-tasks`, { ...id, body: ev.createVolunteerTaskSchema });
add('Volunteers', `PATCH ${E}/volunteer-tasks/:taskId`, {
  params: ev.eventIdAndTaskIdSchema, body: ev.updateVolunteerTaskSchema,
});

add('Communications', `GET ${E}/communications`, authedId);
add('Communications', `POST ${E}/communications`, { ...id, body: ev.createCommunicationSchema });
add('Communications', `POST ${E}/communications/test`, { ...authedId, body: ev.communicationTestSchema });
add('Communications', `GET ${E}/communications/:communicationId`, comm);
add('Communications', `POST ${E}/communications/:communicationId/retry`, comm);
add('Communications', `POST ${E}/communications/:communicationId/cancel`, comm);

add('Certificates', `GET ${E}/certificate-templates`, id);
add('Certificates', `GET ${E}/certificates`, id);
add('Certificates', `POST ${E}/certificates/:certificateId/revoke`, { params: ev.eventIdAndCertificateIdSchema });
add('Certificates', `GET ${E}/certificate-jobs`, id);
add('Certificates', `POST ${E}/certificates/generate`, { ...id, body: ev.generateCertificatesSchema });
// The /badges routes have no preHandler, so they are documented without security
add('Badges', `GET ${E}/badges`, id);
add('Badges', `POST ${E}/badges`, { ...id, body: ev.createBadgeDesignSchema });
add('Badges', `GET ${E}/badge-jobs`, id);
add('Badges', `POST ${E}/badge-jobs`, { ...id, body: ev.createBadgePrintJobSchema });

// ─── Organisations ───
// Must match the prefix used to register organizerRoutes in app.ts
const O = '/organisations';
const orgId = { params: org.organisationParamsSchema, security: locked };

add('Organisations', `GET ${O}`, { security: locked });
add('Organisations', `POST ${O}`, { body: org.createOrganisationSchema, security: locked });
add('Organisations', `GET ${O}/organisations/search`, { querystring: org.searchOrganisationSchema, security: locked });
add('Organisations', `GET ${O}/:organisationId`, orgId);
add('Organisations', `GET ${O}/:organisationId/members`, orgId);
add('Organisations', `POST ${O}/:organisationId/members`, { ...orgId, body: org.inviteOrganisationMemberSchema });
add('Organisations', `GET ${O}/:organisationId/events`, orgId);
add('Organisations', `POST ${O}/:organisationId/events`, { ...orgId, body: org.createEventSchema });
add('Organisations', `GET ${O}/:organisationId/event-templates`, orgId);
add('Organisations', `POST ${O}/:organisationId/event-templates`, { ...orgId, body: org.createEventTemplateSchema });
add('Organisations', `GET ${O}/:organisationId/domains`, orgId);
add('Organisations', `POST ${O}/:organisationId/domains`, { ...orgId, body: org.createCustomDomainSchema });
add('Organisations', `POST ${O}/:organisationId/domains/:domainId/verify`, {
  params: org.verifyDomainParamsSchema, security: locked,
});
add('Organisations', `GET ${O}/:organisationId/localisation`, orgId);
add('Organisations', `PATCH ${O}/:organisationId/localisation`, { ...orgId, body: org.updateLocalisationSettingsSchema });
add('Organisations', `GET ${O}/:organisationId/api-keys`, orgId);
add('Organisations', `POST ${O}/:organisationId/api-keys`, { ...orgId, body: org.createApiKeySchema });
add('Organisations', `DELETE ${O}/:organisationId/api-keys/:keyId`, {
  params: org.deleteApiKeyParamsSchema, security: locked,
});
add('Organisations', `GET ${O}/:organisationId/audit`, orgId);
add('Organisations', `POST ${O}/:organisationId/join-requests`, { ...orgId, body: org.createOrganisationJoinRequestSchema });

// ─── Admin (organizerAdiminRoutes) ───
const AD = '/admin/organisation';
add('Admin', `GET ${AD}/admin/organisations/queue`, { security: locked });
add('Admin', `POST ${AD}/admin/organisations/:organisationId/verify`, { ...orgId, body: org.verifyOrganisationSchema });
add('Admin', `POST ${AD}/:organisationId/join-requests/:requestId/decision`, {
  params: org.organisationJoinRequestParamsSchema,
  body: org.organisationJoinRequestDecisionSchema,
  security: locked,
});

// ─── Me (meRoutes) ───
const M = '/me';
const page = { querystring: me.paginationSchema, security: locked };

add('Me', `PATCH ${M}`, { body: me.updateProfileSchema, security: locked });
add('Me', `GET ${M}/registrations`, page);
add('Me', `GET ${M}/registrations/:registrationId`, { params: me.registrationParamsSchema, security: locked });
add('Me', `POST ${M}/registrations/:registrationId/cancel`, { params: me.registrationParamsSchema, security: locked });
add('Me', `GET ${M}/tickets`, page);
add('Me', `GET ${M}/tickets/:ticketId`, { params: me.ticketParamsSchema, security: locked });
add('Me', `GET ${M}/notifications`, page);
add('Me', `PATCH ${M}/notifications/:notificationId/read`, { params: me.notificationParamsSchema, security: locked });
add('Me', `GET ${M}/certificates`, page);
add('Me', `GET ${M}/events`, { security: locked });

export const swaggerTransform: Transform = (input) => {
  const { route, url } = input as typeof input & { route: { method: string | string[] } };
  const method = [route.method].flat()[0];
  // '/' under a prefix reaches Swagger as '/prefix/'
  const doc = routes[`${method} ${url.replace(/(.)\/$/, '$1')}`];
  return jsonSchemaTransform({ ...input, schema: { ...input.schema, ...doc } });
};

export const securitySchemes = {
  cookieAuth: { type: 'apiKey' as const, in: 'cookie' as const, name: 'accessToken' },
};

export const documentedRoutes = Object.keys(routes);