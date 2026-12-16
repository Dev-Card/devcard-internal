import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { logger } from "../utils/logger";
import mongoose from "mongoose";
import { z } from "zod";

import { verifyUnsubscribeToken } from "../utils/unsubscribeToken";
import EmailSuppression from "../models/emailSuppression.model";
import { EmailSuppressionScope } from "../models/emailSuppression.model";

const unsubscribeQuerySchema = z.object({
  token: z.string().trim().min(1, 'Unsubscribe token is required'),
});

const unsubscribeCommunication = async (request: FastifyRequest, reply: FastifyReply) => {
  try {
    const query = unsubscribeQuerySchema.safeParse(request.query)
    if (!query.success) {
      return reply.status(400).type('text/html').send(
        '<h2>Invalid unsubscribe link</h2>',
      );
    }

    const payload = verifyUnsubscribeToken(query.data.token);

    if (!payload) {
      logger.warn('unsubscribe failed: invalid or expired token', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 400,
      });

      return reply.status(400).type('text/html').send(
        '<h2>This unsubscribe link is invalid or has expired.</h2>',
      );
    }

    const emailKey = payload.email.trim().toLowerCase();

    await EmailSuppression.updateOne(
      {
        eventId: payload.eventId,
        emailKey,
        scope: EmailSuppressionScope.EVENT,
      },
      {
        $setOnInsert: {
          eventId: payload.eventId,
          email: payload.email,
          emailKey,
          reason: 'UNSUBSCRIBED',
          scope: EmailSuppressionScope.EVENT,
          sourceCommunicationId: payload.communicationId
            ? new mongoose.Types.ObjectId(payload.communicationId)
            : undefined,
        },
      },
      { upsert: true },
    );

    logger.info('email unsubscribed successfully', {
      method: request.method,
      route: request.routeOptions.url,
      statusCode: 200,
      eventId: payload.eventId,
      emailKey,
    });

    return reply.status(200).type('text/html').send(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Unsubscribed</title>
        </head>
        <body style="font-family: Arial, sans-serif; text-align: center; padding: 60px 20px;">
          <h2>You have been unsubscribed.</h2>
          <p>You will no longer receive email communications for this event.</p>
        </body>
      </html>
    `);
  } catch (error) {
    logger.error('failed to process unsubscribe request', {
      method: request.method,
      route: request.routeOptions.url,
      statusCode: 500,
      error,
    });

    return reply.status(500).type('text/html').send(
      '<h2>Unable to process your request. Please try again later.</h2>',
    );
  }
}

export async function communicationPublicRoutes(
  app: FastifyInstance,
): Promise<void> {
  app.get('/unsubscribe', unsubscribeCommunication);
}