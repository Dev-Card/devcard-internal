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
  SUPERORGANISER: "SUPERORGANISER",
  ORGANISER: "ORGANISER",
  VOLUNTEERLEAD: "VOLUNTEERLEAD",
  VOLUNTEER: "VOLUNTEER",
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