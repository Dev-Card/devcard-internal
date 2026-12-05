import mongoose from "mongoose"
import type { FastifyReply, FastifyRequest } from 'fastify';

interface GoogleTokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  token_type: string;
  scope?: string;
}

interface GoogleTokenErrorResponse {
  error: string;
  error_description?: string;
}

export interface GitHubTokenResponse {
  access_token: string;
  token_type: string;
  scope: string;
}

export interface GitHubTokenErrorResponse {
  error: string;
  error_description?: string;
}


export function getErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export function handleDbError(error: unknown, request: FastifyRequest, reply: FastifyReply): FastifyReply {
  request.log.error(error);

  if (error instanceof mongoose.mongo.MongoServerError) {
    // 11000: Unique index violation
    if (error.code === 11000) {
      return reply.status(409).send({ success: false ,error: 'Conflict: Record already exists or violates unique constraint' });
    }
    // 121: Collection schema validation failed
    if (error.code === 121) {
      return reply.status(400).send({success: false , error: 'Constraint failed: Document failed validation' });
    }
    return reply.status(400).send({success: false , error: `Database error: ${error.message}` });
  }
  // Record not found (.orFail() or save() on a deleted document)
  if (error instanceof mongoose.Error.DocumentNotFoundError) {
    return reply.status(404).send({ success: false ,error: 'Not Found: Record does not exist' });
  }
  // Invalid ObjectId or wrong field type
  if (error instanceof mongoose.Error.CastError) {
    return reply.status(400).send({ error: `Invalid value for field: ${error.path}` });
  }
  if (error instanceof mongoose.Error.ValidationError) {
    return reply.status(400).send({ success: false ,error: 'Database validation failed' });
  }
  return reply.status(500).send({ success: false ,error: 'Internal Server Error' });
}

export function isGoogleTokenError(
  data: GoogleTokenResponse | GoogleTokenErrorResponse,
): data is GoogleTokenErrorResponse {
  return 'error' in data;
}

export function isGitHubTokenError(
  data: GitHubTokenResponse | GitHubTokenErrorResponse,
): data is GitHubTokenErrorResponse {
  return 'error' in data;
}