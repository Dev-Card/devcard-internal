
GET    /public/events/all
GET    /public/events/:slug
GET    /public/events/:slug/registration-form
POST   /public/events/:slug/registrations
GET    /public/events/:slug/workshops
POST   /public/events/:slug/workshops/:workshopId/register
POST   /public/events/:slug/waitlist

GET    /events/:eventId
POST   /events/:eventId/publish
POST   /events/:eventId/cancel

GET    /events/:eventId/settings
PATCH  /events/:eventId/settings

GET    /events/:eventId/website

GET    /events/:eventId/registration-form
PATCH  /events/:eventId/registration-form

GET    /events/:eventId/attendees
GET    /events/:eventId/attendees/:registrationId
POST   /events/:eventId/attendees/:registrationId/notes
POST   /events/:eventId/attendees/bulk
POST   /events/:eventId/attendees/export

POST   /events/:eventId/registrations/:registrationId/approve
POST   /events/:eventId/registrations/:registrationId/reject

GET    /events/:eventId/ticket-types
POST   /events/:eventId/ticket-types
PATCH  /events/:eventId/ticket-types/:ticketTypeId

GET    /events/:eventId/tickets
POST   /events/:eventId/tickets/:ticketId/revoke
POST   /events/:eventId/tickets/:ticketId/reissue

GET    /events/:eventId/orders
POST   /events/:eventId/orders/:orderId/refund

GET    /events/:eventId/discounts
POST   /events/:eventId/discounts
POST   /events/:eventId/discounts/volunteers

GET    /events/:eventId/waitlist
POST   /events/:eventId/waitlist/:entryId/promote

GET    /events/:eventId/checkins/summary
POST   /events/:eventId/checkins
POST   /events/:eventId/checkins/manual
GET    /events/:eventId/checkin-manifest

GET    /events/:eventId/analytics/summary

POST   /events/:eventId/agenda
POST   /events/:eventId/speakers

GET    /events/:eventId/workshops
POST   /events/:eventId/workshops
POST   /events/:eventId/workshops/:workshopId/register

GET    /events/:eventId/session-registrations
PATCH  /events/:eventId/session-registrations/:sessionRegistrationId

GET    /events/:eventId/sponsor-tiers
POST   /events/:eventId/sponsor-tiers

GET    /events/:eventId/sponsors
POST   /events/:eventId/sponsors
GET    /events/:eventId/sponsors/analytics

GET    /events/:eventId/volunteers
POST   /events/:eventId/volunteers
PATCH  /events/:eventId/volunteers/:volunteerId