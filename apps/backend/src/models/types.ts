//Organizers Types

export const OrganizerType = {
  COMPANY: "COMPANY",
  STUDENT_CLUB: "STUDENT_CLUB",
  COMMUNITY: "COMMUNITY",
  NONPROFIT: "NONPROFIT",
  OTHER: "OTHER",
} as const;

export type OrganizerType = (typeof OrganizerType)[keyof typeof OrganizerType];

export const OrganizerStatus = {
  PENDING: "PENDING",
  ACTIVE: "ACTIVE",
  REJECTED: "REJECTED",
} as const;

export type OrganizerStatus = (typeof OrganizerStatus)[keyof typeof OrganizerStatus];

export const Role = {
  SUPERADMIN: "SUPERADMIN", 
  ADMIN: "ADMIN", 
  USER: "USER",
} as const;

export type Role = (typeof Role)[keyof typeof Role];
//////////////////////////////////////////////////////////////////////////////////////////////////

//Connect Types
export const CardVisibility = {
  PUBLIC: "PUBLIC",
  UNLISTED: "UNLISTED",
  PRIVATE: "PRIVATE",
} as const;

export type CardVisibility = (typeof CardVisibility)[keyof typeof CardVisibility];

export const TeamRole = {
  OWNER: "OWNER",
  ADMIN: "ADMIN",
  MEMBER: "MEMBER",
} as const;

export type TeamRole = (typeof TeamRole)[keyof typeof TeamRole];

//////////////////////////////////////////////////////////////////////////////////////////////////

//Events
export enum EventCategory {
  CONFERENCE = 'CONFERENCE',
  MEETUP = 'MEETUP',
  HACKATHON = 'HACKATHON',
  WORKSHOP = 'WORKSHOP',
  NETWORKING = 'NETWORKING',
  CONCERT = 'CONCERT',
  SPORTS = 'SPORTS',
}

export enum EventVisibility {
  PUBLIC = 'PUBLIC',
  PRIVATE = 'PRIVATE',
  UNLISTED = 'UNLISTED',
}

export enum EventStatus {
  DRAFT = 'DRAFT',
  PUBLISHED = 'PUBLISHED',
  REGISTRATION_OPEN = 'REGISTRATION_OPEN',
  SOLD_OUT = 'SOLD_OUT',
  ONGOING = 'ONGOING',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

export enum RegistrationMode {
  OPEN = 'OPEN',
  APPROVAL_REQUIRED = 'APPROVAL_REQUIRED',
  INVITE_ONLY = 'INVITE_ONLY',
  SOLD_OUT = 'SOLD_OUT',
  CLOSED = 'CLOSED',
}

//////////////////////////////////////////////////////////////////////////////////////////////////

export enum RegistrationStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  WAITLISTED = 'WAITLISTED',
  REJECTED = 'REJECTED',
  CANCELLED = 'CANCELLED',
  ATTENDED = 'ATTENDED',
  NO_SHOW = 'NO_SHOW',
}

export enum TicketVisibility {
  PUBLIC = 'PUBLIC',
  HIDDEN = 'HIDDEN',
}

export enum TicketStatus {
  ACTIVE = 'ACTIVE',
  USED = 'USED',
  REVOKED = 'REVOKED',
  CANCELLED = 'CANCELLED',
}

export enum OrderStatus {
  PENDING = 'PENDING',
  PAID = 'PAID',
  FAILED = 'FAILED',
  REFUNDED = 'REFUNDED',
  CANCELLED = 'CANCELLED',
}

export enum PaymentProvider {
  RAZORPAY = 'RAZORPAY',
  STRIPE = 'STRIPE',
}

export enum PaymentStatus {
  CREATED = 'CREATED',
  PENDING = 'PENDING',
  SUCCEEDED = 'SUCCEEDED',
  FAILED = 'FAILED',
  REFUNDED = 'REFUNDED',
  PARTIALLY_REFUNDED = 'PARTIALLY_REFUNDED',
}

export enum WaitlistStatus {
  WAITING = 'WAITING',
  OFFERED = 'OFFERED',
  PROMOTED = 'PROMOTED',
  DECLINED = 'DECLINED',
  EXPIRED = 'EXPIRED',
}

export enum CheckInStatus {
  NOT_CHECKED_IN = 'NOT_CHECKED_IN',
  CHECKED_IN = 'CHECKED_IN',
}

export enum TicketTypeVisibility {
  PUBLIC = 'PUBLIC',
  PRIVATE = 'PRIVATE',
}

export enum DiscountType {
  PERCENTAGE = 'PERCENTAGE',
  FIXED = 'FIXED',
}

export enum SessionRegistrationStatus {
  REGISTERED = 'REGISTERED',
  WAITLISTED = 'WAITLISTED',
  ATTENDED = 'ATTENDED',
  CANCELLED = 'CANCELLED',
}

export enum SponsorStatus {
  PROSPECT = 'PROSPECT',
  CONFIRMED = 'CONFIRMED',
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
}

export enum VolunteerTaskPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL',
}

export enum VolunteerTaskStatus {
  TODO = 'TODO',
  IN_PROGRESS = 'IN_PROGRESS',
  DONE = 'DONE',
  BLOCKED = 'BLOCKED',
}

export enum VolunteerStatus {
  APPLIED = 'APPLIED',
  APPROVED = 'APPROVED',
  ACTIVE = 'ACTIVE',
  DECLINED = 'DECLINED',
}

export enum VolunteerSelectionStatus {
  PENDING = 'PENDING',
  EVALUATED = 'EVALUATED',
  SHORTLISTED = 'SHORTLISTED',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  WAITLISTED = 'WAITLISTED',
}

export enum VolunteerEligibility {
  PENDING = 'PENDING',
  ELIGIBLE = 'ELIGIBLE',
  INELIGIBLE = 'INELIGIBLE',
  REVIEW = 'REVIEW',
}

export enum VolunteerSource {
  HOSTED = 'HOSTED',
  EMBED = 'EMBED',
  MANUAL = 'MANUAL',
}

export interface IVolunteerScores {
  experience: number;
  availability: number;
  communication: number;
  problemSolving: number;
  teamwork: number;
}

export interface IVolunteerEvaluationEntry {
  at: Date;
  evaluator: string;
  eligibility: VolunteerEligibility;
  decision: VolunteerSelectionStatus;
  scores?: IVolunteerScores;
  notes?: string;
  total?: number;
}

export enum CommunicationChannel {
  EMAIL = 'EMAIL',
  PUSH = 'PUSH',
  IN_APP = 'IN_APP',
}

export enum CommunicationStatus {
  DRAFT = 'DRAFT',
  QUEUED = 'QUEUED',
  SENDING = 'SENDING',
  SENT = 'SENT',
  PARTIAL = 'PARTIAL',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
}

export enum CommunicationAudienceKey {
  ALL_ATTENDEES = 'ALL_ATTENDEES',
  CONFIRMED_ATTENDEES = 'CONFIRMED_ATTENDEES',
  CHECKED_IN_ATTENDEES = 'CHECKED_IN_ATTENDEES',
  NOT_CHECKED_IN_ATTENDEES = 'NOT_CHECKED_IN_ATTENDEES',
}

export enum CertificateTemplateStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
}

export enum CertificateStatus {
  ISSUED = 'ISSUED',
  REVOKED = 'REVOKED',
}

export enum CertificateJobStatus {
  QUEUED = 'QUEUED',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

export enum CertificateAudience {
  ALL_REGISTERED = 'ALL_REGISTERED',
  ATTENDEES = 'ATTENDEES',
  SPEAKERS = 'SPEAKERS',
  VOLUNTEERS = 'VOLUNTEERS',
}

export enum BadgeJobStatus {
  QUEUED = 'QUEUED',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

export enum EventRole {
  OWNER = 'OWNER',
  ORGANIZER = 'ORGANIZER',
  VOLUNTEER_LEAD = 'VOLUNTEER_LEAD',
  VOLUNTEER = 'VOLUNTEER',
  SPEAKER = 'SPEAKER'
}

export enum OrganisationRole {
  OWNER = 'OWNER',
  CO_OWNER = 'CO_OWNER',
  SUPER_ADMIN = 'SUPER_ADMIN',
  ADMIN = 'ADMIN',
  OPERATIONS_MANAGER = 'OPERATIONS_MANAGER',
  EVENT_MANAGER = 'EVENT_MANAGER',
  FINANCE_MANAGER = 'FINANCE_MANAGER',
  CONTENT_MANAGER = 'CONTENT_MANAGER',
  MARKETING_MANAGER = 'MARKETING_MANAGER',
  TEAM_LEAD = 'TEAM_LEAD',
  MEMBER = 'MEMBER',
}

export enum OrganisationCapability {
  EVENT_MANAGEMENT = 'EVENT_MANAGEMENT',
  EVENT_TEMPLATES = 'EVENT_TEMPLATES',
  TEAM_MANAGEMENT = 'TEAM_MANAGEMENT',
  VOLUNTEER_MANAGEMENT = 'VOLUNTEER_MANAGEMENT',
  REGISTRATION_MANAGEMENT = 'REGISTRATION_MANAGEMENT',
  TICKET_MANAGEMENT = 'TICKET_MANAGEMENT',
  PAYMENT_MANAGEMENT = 'PAYMENT_MANAGEMENT',
  CERTIFICATE_MANAGEMENT = 'CERTIFICATE_MANAGEMENT',
  BADGE_PRINTING = 'BADGE_PRINTING',
  COMMUNICATIONS = 'COMMUNICATIONS',
  ANALYTICS = 'ANALYTICS',
  CUSTOM_DOMAINS = 'CUSTOM_DOMAINS',
  API_ACCESS = 'API_ACCESS',
  AUDIT_LOGS = 'AUDIT_LOGS',
  LOCALISATION = 'LOCALISATION',
}

export enum DomainStatus {
  PENDING = 'PENDING',
  VERIFIED = 'VERIFIED',
  FAILED = 'FAILED',
}

export enum ApiKeyStatus {
  ACTIVE = 'ACTIVE',
  REVOKED = 'REVOKED',
}

export enum OrganisationVerificationStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export enum SpeakerApplicationStatus {
  UNDER_REVIEW = 'UNDER_REVIEW',
  ACCEPTED = 'ACCEPTED',
  REJECTED = 'REJECTED',
}

export enum SponsorApplicationStatus {
  UNDER_REVIEW = 'UNDER_REVIEW',
  ACCEPTED = 'ACCEPTED',
  REJECTED = 'REJECTED',
}
export enum SponsorSource {
  PUBLIC_FORM = 'PUBLIC_FORM',
  BACKER_DASHBOARD = 'BACKER_DASHBOARD',
}

export enum SpeakerInvitationStatus {
  PENDING = 'PENDING',
  SENT = 'SENT',
  ACCEPTED = 'ACCEPTED',
  DECLINED = 'DECLINED',
  EXPIRED = 'EXPIRED',
}

export enum SponserInvitationStatus {
  PENDING = 'PENDING',
  SENT = 'SENT',
  ACCEPTED = 'ACCEPTED',
  DECLINED = 'DECLINED',
  EXPIRED = 'EXPIRED',
}

export enum BadgeStatus {
  DRAFT = 'DRAFT',
  ACTIVE = 'ACTIVE',
}