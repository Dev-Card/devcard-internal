import { EventRole } from '../models/types';
import type { IEvent } from '../models/event.models';

interface CheckEventPermissionParams {
  event: IEvent;
  organizerId: string;
  allowedRoles: EventRole[];
}

export const checkEventPermission = ({
  event,
  organizerId,
  allowedRoles,
}: CheckEventPermissionParams): boolean => {
  return event.roles.some(
    (member) =>
      member.organizerId.toString() === organizerId &&
      allowedRoles.includes(member.role),
  );
};

export const EventPermissions = {
  FULL_ACCESS: [
    EventRole.OWNER,
  ],

  MANAGEMENT: [
    EventRole.OWNER,
    EventRole.ORGANIZER,
  ],

  VOLUNTEER_MANAGEMENT: [
    EventRole.OWNER,
    EventRole.ORGANIZER,
    EventRole.VOLUNTEER_LEAD,
  ],

  VOLUNTEER_ACCESS: [
    EventRole.OWNER,
    EventRole.ORGANIZER,
    EventRole.VOLUNTEER_LEAD,
    EventRole.VOLUNTEER,
  ],
} as const;
