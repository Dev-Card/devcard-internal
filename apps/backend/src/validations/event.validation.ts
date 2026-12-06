import { z } from "zod";

const getEventsQuerySchema = z.strictObject({
  search: z.string().trim().min(1).max(100).optional(),
  category: z.enum([
    "CONFERENCE",
    "WORKSHOP",
    "MEETUP",
    "WEBINAR",
    "HACKATHON",
    "CONCERT",
    "EXHIBITION",
    "OTHER",
  ]).optional(),
  featured: z.enum(["true", "false"])
    .transform(value => value === "true")
    .optional(),

  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export {getEventsQuerySchema}