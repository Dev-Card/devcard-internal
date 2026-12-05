export const OrganizerType = {
  COMPANY: "COMPANY",
  STUDENT_CLUB: "STUDENT_CLUB",
  COMMUNITY: "COMMUNITY",
  NONPROFIT: "NONPROFIT",
  OTHER: "OTHER",
} as const;

export type OrganizerType = (typeof OrganizerType)[keyof typeof OrganizerType];

export const Role = {
  SUPERORGANISER: "SUPERORGANISER",
  ORGANISER: "ORGANISER",
  VOLUNTEERLEAD: "VOLUNTEERLEAD",
  VOLUNTEER: "VOLUNTEER",
  USER: "USER",
} as const;

export type Role = (typeof Role)[keyof typeof Role];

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


export const OrganizerStatus = {
  PENDING: "PENDING",
  ACTIVE: "ACTIVE",
  REJECTED: "REJECTED",
} as const;

export type OrganizerStatus = (typeof OrganizerStatus)[keyof typeof OrganizerStatus];