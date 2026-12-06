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