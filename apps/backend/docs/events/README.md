```
POST   /organizers/auth/register
POST   /organizers/auth/login
GET    /organizers/auth/github
GET    /organizers/github/callback
GET    /organizers/auth/google
GET    /organizers/google/callback
POST   /organizers/auth/logout
POST   /organizers/auth/verify-email
GET    /organizers/auth/verify-email
POST   /organizers/auth/resend-verification
GET    /organizers/auth/me
POST   /organizers/auth/security-pin
POST   /organizers/auth/security-pin/verify
 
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
 
GET    /events/:eventId/session-registrations
 
POST   /events/:eventId/workshops/:workshopId/register
 
PATCH  /events/:eventId/session-registrations/:sessionRegistrationId
 
GET    /events/:eventId/sponsor-tiers
POST   /events/:eventId/sponsor-tiers
 
GET    /events/:eventId/sponsors
POST   /events/:eventId/sponsors
GET    /events/:eventId/sponsors/analytics
 
GET    /events/:eventId/volunteers
POST   /events/:eventId/volunteers
PATCH  /events/:eventId/volunteers/:volunteerId
 
GET    /events/:eventId/volunteer-shifts
POST   /events/:eventId/volunteer-shifts
 
GET    /events/:eventId/volunteer-tasks
POST   /events/:eventId/volunteer-tasks
PATCH  /events/:eventId/volunteer-tasks/:taskId
 
GET    /events/:eventId/communications
POST   /events/:eventId/communications
 
GET    /events/:eventId/certificate-templates
GET    /events/:eventId/certificates
POST   /events/:eventId/certificates/:certificateId/revoke
GET    /events/:eventId/certificate-jobs
POST   /events/:eventId/certificates/generate
 
GET    /events/:eventId/badge-jobs
POST   /events/:eventId/badge-jobs
 
GET    /health
```
 
Interactive docs: `/docs`
 
