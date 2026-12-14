import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { loginSchema, oauthCallbackSchema, registerSchema, resendVerificationSchema, verifyEmailSchema,securityPinSchema } from '../validations/organiser.validation';
import { handleDbError } from '../utils/error.util';
import { comparePassword, comparePin, hashPassword, hashPin, encryptToken } from '../utils/encryption';
import { 
  createOrganisationSchema,
  organisationParamsSchema,
  inviteOrganisationMemberSchema,
  createEventSchema,
  createEventTemplateSchema,
  createCustomDomainSchema,
  verifyDomainParamsSchema,
  updateLocalisationSettingsSchema,
  createApiKeySchema,
  deleteApiKeyParamsSchema,
  searchOrganisationSchema,
  createOrganisationJoinRequestSchema,
  verifyOrganisationSchema,
  organisationJoinRequestParamsSchema,
  organisationJoinRequestDecisionSchema
 } from '../validations/organisation.validation';
import { logger } from '../utils/logger';
import crypto from 'crypto'
import bcrypt from 'bcryptjs';
import config from '../config';
import mongoose from 'mongoose';
import { resolveTxt } from 'node:dns/promises';
import { DomainStatus , ApiKeyStatus, OrganisationVerificationStatus} from '../models/types';

import { sendVerificationEmail , sendOrganisationInvitationEmail} from '../services/emailService';
import { authenticateOrganizer } from '../utils/authenticateOrganizer';

import { Organizer } from '../models/organiser.model';
import { Organisation } from '../models/organisation.model';
import { OrganisationInvitation } from '../models/organisation-invitation.model';
import Event from '../models/event.models';
import { EventTemplate } from '../models/event-template.model';
import { CustomDomain } from '../models/custom-domain.model';
import { LocalisationSettings } from '../models/localisation-settings.model';
import { ApiKey } from '../models/api-key.model';
import { AuditLog } from '../models/audit-log.model';
import { OrganisationJoinRequest } from '../models/organisation-join-request.model';

const cookieOptions = {
  path: '/',
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const, 
  maxAge: 60 * 60 * 24, 
};

const stateCookie = {
  path: '/',
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const, 
  maxAge: 10 * 60, 
}

function setAuthCookie(reply: FastifyReply, token: string) {
  return reply.setCookie('accessToken', token, cookieOptions);
}
const fakeHashPromise = hashPassword('any-fake-password');
const redirectUri = `${config.backend_url}/auth/github/callback`;
const googleredirectUri = `${config.backend_url}/auth/github/callback`;
const verificationName = (domain: string) => `_lomoqo-verify.${domain}`;

export async function organizerAuthRoutes(
  app: FastifyInstance,
): Promise<void> {
  // POST /auth/register
  app.post('/auth/register', async (request:FastifyRequest, reply:FastifyReply) => {
    try {
    const parsed = registerSchema.safeParse(request.body);

    if (!parsed.success) {
      logger.warn('validation failed', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 400,
        error: parsed.error.flatten(),
      });

      return reply.status(400).send({
        success: false, 
        error: 'validation failed', 
        message: parsed.error.flatten(),
      });
    }

    const {email, name, password} = parsed.data;

    const existingProfile = await Organizer.findOne({email: email})

    if(existingProfile){
      logger.warn('orgainser email already exists', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 409,
      });

      return reply.status(409).send({
        success: false, 
        message: "Unable to complete registration. Please review your details and try again."
      })
    }
    const hashedPassword = await hashPassword(password)
    const verificationToken = crypto.randomBytes(32).toString('hex');

    const verificationTokenHash = crypto
      .createHash('sha256')
      .update(verificationToken)
      .digest('hex');

    const verificationExpires = new Date(Date.now() + 15 * 60 * 1000);

    const organizer = await Organizer.create({
      email: email, 
      password: hashedPassword, 
      organizationName: name, 
      tokenVersion: 1, 
      emailVerificationExpires: verificationExpires, 
      emailVerificationToken: verificationTokenHash
    })

    await sendVerificationEmail({email, organizerName: name, verificationToken})

    const token = await reply.jwtSign(
      {
        id: organizer.id,
        sub: organizer.id,
        accountType: 'ORGANIZER',
        version: organizer.tokenVersion, 
      },
      { expiresIn: '1d' },
    );

    setAuthCookie(reply, token)

    return reply.status(201).send({
      message: 'Organizer account created',
      redirectTo: 'Account created. Please verify your email', 
      emailVerified: organizer.emailVerified
    });

    } catch (err: unknown) {
      handleDbError(err , request, reply)
    }
  });

  // POST /organizers/login
  app.post('/auth/login', async (request:FastifyRequest, reply:FastifyReply) => {
    try {
      const parsed = loginSchema.safeParse(request.body);
      
      if (!parsed.success) {
        logger.warn('validation failed', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 400,
          error: parsed.error.flatten(),
      });
      
      return reply.status(400).send({
        success: false, 
        error: 'validation failed', 
        message: parsed.error.flatten(),
      });
    }
    
    const { email, password } = parsed.data;

    const organizer = await Organizer.findOne({email: email})

    const hash = organizer ? organizer.password : await fakeHashPromise;
    const isPasswordValid = await comparePassword(password, hash);

    if (!organizer || !isPasswordValid) {
      logger.warn('orgainzer does not exist with this email', {
        method: request.method,
        route: request.routeOptions.url,
        reason: !organizer ? 'EMAIL_NOT_FOUND' : 'WRONG_PASSWORD',
        statusCode: 401,
      });

      return reply.status(401).send({
        success: false, 
        error: 'Invalid email or password.',
      });
    }

    if (!organizer.emailVerified) {
      logger.warn('orgainzer email is not verified', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 403,
      });

      return reply.code(403).send({
        success: false, 
        error: "Please verify your email before logging in",
      });
    }

    const token = await reply.jwtSign(
      {
        id: organizer.id,
        sub: organizer.id,
        accountType: 'ORGANIZER',
        version: organizer.tokenVersion, 
      },
      { expiresIn: '1d' },
    );

    setAuthCookie(reply, token)

    return reply.send({
      success: true, 
      message: 'Signed in successfully',
      organizer: {
        id: organizer.id,
        organizationName: organizer.organizationName,
      },
    });
    } catch (err: unknown) {
      handleDbError(err, request, reply)
    }
  });

  // 1. Sends user to GitHub
  app.get('/auth/github', async (request:FastifyRequest, reply:FastifyReply) => {
    try {
      const clientId = config.organizerGithubClientId
  
      if (!clientId) {
        logger.error('GitHub client id is missing',{
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 400,
        });
  
        return reply.status(500).send({ 
          success: false,
          error: 'GitHub login is unavailable' 
        });
      }
  
      const state = crypto.randomBytes(32).toString('hex');

      reply.setCookie('organizer_oauth_state', state, stateCookie);

      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        scope: 'read:user user:email',
        state,
      });
  
      return reply.redirect(`https://github.com/login/oauth/authorize?${params}`);
    } catch (error) {
      reply.status(500).send({ 
        success: false, 
        error: 'Internal Server Error' 
      });
    }
  });

  app.get('/github/callback', async (request:FastifyRequest, reply:FastifyReply) => {
    try {
      const storedState = request.cookies?.organizer_oauth_state;
      
      const parsed = oauthCallbackSchema.safeParse(request.query);
      if (!parsed.success || !storedState || parsed.data.state !== storedState) {
        logger.warn('invalid oauth callback', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 400,
        });

        reply.clearCookie('organizer_oauth_state', stateCookie);

        return reply.status(400).send({
          success: false, 
          error: 'Invalid GitHub login request' 
        });
      }
      reply.clearCookie('organizer_oauth_state', stateCookie);
      
      const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          client_id: config.organizerGithubClientId, 
          client_secret: config.organizerGithubClientSecret,
          code: parsed.data.code,
          redirect_uri: redirectUri,
        }),
        signal: AbortSignal.timeout(10_000),
      });
      const tokenData = (await tokenRes.json()) as { access_token?: string; error?: string };

      if (!tokenRes.ok || !tokenData.access_token) {
        logger.warn('GitHub token exchange failed', { 
          method: request.method,
          route: request.routeOptions.url,
          error: tokenData.error,
          statusCode: 400 
        });
        return reply.status(400).send({ 
          success: false,
          error: 'GitHub login failed' 
        });
      }

      const headers = {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: 'application/vnd.github+json',
      };
      
      const [userRes, emailsRes] = await Promise.all([
        fetch('https://api.github.com/user', { headers, signal: AbortSignal.timeout(10_000) }),
        fetch('https://api.github.com/user/emails', { headers, signal: AbortSignal.timeout(10_000) }),
      ]);

      if (!userRes.ok || !emailsRes.ok) {
        logger.warn('GitHub profile request failed', {
          method: request.method,
          route: request.routeOptions.url, 
          statusCode: 502 
        });

        return reply.status(502).send({ 
          success: false, 
          error: 'GitHub login failed' 
        });
      }

      const githubUser = (await userRes.json()) as { id: number; login: string; name: string | null };
      const emails = (await emailsRes.json()) as { email: string; primary: boolean; verified: boolean }[];
      const email = emails.find((e) => e.primary && e.verified)?.email.toLowerCase();

      if (!email) {
        logger.warn('No verified email on GitHub', {
          method: request.method,
          route: request.routeOptions.url, 
          statusCode: 400 
        });

        return reply.status(400).send({ 
          success: false,
          error: 'No verified email on GitHub' 
        });
      }

      const githubId = String(githubUser.id);
      let organizer = await Organizer.findOne({ githubId });

      if (!organizer) {
        const existing = await Organizer.findOne({ email });

        if (existing) {
          if (!existing.emailVerified || existing.githubId) {
            logger.warn('GitHub account linking refused', { 
              method: request.method,
              route: request.routeOptions.url, 
              organizerId: existing.id, 
              statusCode: 409 
            });
            return reply.status(409).send({
              success: false,
              error: 'Unable to sign in with GitHub. Try signing in with your password.',
            });
          }
          existing.githubId = githubId;
          organizer = await existing.save();
        } else {
          const hashPassword = await bcrypt.hash( crypto.randomBytes(32).toString('hex'), 12)

          organizer = await Organizer.create({
            email,
            githubId,
            password: hashPassword, 
            organizationName: githubUser.name || githubUser.login,
            emailVerified: true,  //need to research about this 
            tokenVersion: 1,
          });
        }
      }

      const token = await reply.jwtSign(
        {
          id: organizer.id,
          sub: organizer.id,
          accountType: 'ORGANIZER',
          version: organizer.tokenVersion,
        },
        { expiresIn: '1d' },
      );

      setAuthCookie(reply, token);
      return reply.redirect(`${config.publicAppUrl}/dashboard`);
    } catch (err: unknown) {
      handleDbError(err, request , reply)
    }
  });

  // 1. Sends user to Google
  app.get('/auth/google', async (request:FastifyRequest, reply: FastifyReply) => {
    try {
      const clientId = config.organizerGoogleClientId

      if (!clientId) {
        logger.error('Google client id is missing', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 500,
        });

        return reply.status(500).send({
          success: false,
          error: 'Google login is unavailable',
        });
      }

      const state = crypto.randomBytes(32).toString('hex');
      reply.setCookie('organizer_oauth_state', state, stateCookie);

      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: googleredirectUri,
        response_type: 'code',
        scope: 'openid email profile',
        state,
        access_type: 'online',
      });

      return reply.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
    } catch (error) {
      return reply.status(500).send({
        success: false,
        error: 'Internal Server Error',
      });
    }
  });

  app.get('/google/callback', async (request:FastifyRequest, reply: FastifyReply) => {
  try {
    const storedState = request.cookies?.organizer_oauth_state;

    const parsed = oauthCallbackSchema.safeParse(request.query);

    if (!parsed.success ||!storedState || parsed.data.state !== storedState) {
      logger.warn('Invalid Google OAuth callback', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 400,
      });

      reply.clearCookie('organizer_oauth_state', stateCookie);

      return reply.status(400).send({
        success: false,
        error: 'Invalid Google login request',
      });
    }

    reply.clearCookie('organizer_oauth_state', stateCookie);

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: config.organizerGoogleClientId,
        client_secret: config.organizerGoogleClientSecret,
        code: parsed.data.code,
        grant_type: 'authorization_code',
        redirect_uri: googleredirectUri,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    const tokenData = (await tokenRes.json()) as {
      access_token?: string;
      id_token?: string;
      error?: string;
    };

    if (!tokenRes.ok || !tokenData.access_token) {
      logger.warn('Google token exchange failed', {
        method: request.method,
        route: request.routeOptions.url,
        error: tokenData.error,
        statusCode: 400,
      });

      return reply.status(400).send({
        success: false,
        error: 'Google login failed',
      });
    }

    const userRes = await fetch(
      'https://www.googleapis.com/oauth2/v2/userinfo',
      {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
        },
        signal: AbortSignal.timeout(10_000),
      },
    );

    if (!userRes.ok) {
      logger.warn('Google profile request failed', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 502,
      });

      return reply.status(502).send({
        success: false,
        error: 'Google login failed',
      });
    }

    const googleUser = (await userRes.json()) as {
      id: string;
      email: string;
      verified_email: boolean;
      name: string;
      picture?: string;
    };

    if (!googleUser.id || !googleUser.email || !googleUser.verified_email) {

      logger.warn({
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 400,
        error: 'No verified email returned by Google'
      })

      return reply.status(400).send({
        success: false,
        error: 'No verified email returned by Google',
      });
    }

    const email = googleUser.email.trim().toLowerCase();
    const googleId = String(googleUser.id);

    let organizer = await Organizer.findOne({ googleId });

    if (!organizer) {
      const existing = await Organizer.findOne({ email });

      if (existing) {
        if (!existing.emailVerified || existing.googleId) {
          logger.warn('Google account linking refused', {
            method: request.method,
            route: request.routeOptions.url,
            organizerId: existing.id,
            statusCode: 409,
          });

          return reply.status(409).send({
            success: false,
            error: 'Unable to sign in with Google. Try signing in with your password.',
          });
        }

        existing.googleId = googleId;
        organizer = await existing.save();
      } else {
        const hashPassword = await bcrypt.hash(crypto.randomBytes(32).toString('hex'),12 );

        organizer = await Organizer.create({
          email,
          googleId,
          password: hashPassword,
          organizationName: googleUser.name,
          emailVerified: true,
          tokenVersion: 1,
        });
      }
    }

    const token = await reply.jwtSign(
      {
        id: organizer.id,
        sub: organizer.id,
        accountType: 'ORGANIZER',
        version: organizer.tokenVersion,
      },
      { expiresIn: '1d' },
    );

    setAuthCookie(reply, token);

    return reply.redirect(`${config.publicAppUrl}/dashboard`);

  } catch (err: unknown) {
    handleDbError(err, request, reply);
  }
  });

  // POST /organizers/logout
  app.post('/auth/logout', {
    preHandler: authenticateOrganizer,
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const organizer = await Organizer.findByIdAndUpdate(
        request.organizer.id,
        { $inc: { tokenVersion: 1 } },
        { new: true }
      );

      if (!organizer) {
        return reply.status(404).send({
          success: false,
          error: 'Unable to complete logout.',
        });
      }

      return reply
        .clearCookie('accessToken', { path: '/' })
        .status(200)
        .send({
          success: true,
          message: 'Signed out successfully.',
        });

    } catch (error) {
      handleDbError(error, request, reply);
    }
  });

  //TODO: After Testing need to change this
  const verifyEmail =  async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const parsed = verifyEmailSchema.safeParse(request.query);

      if (!parsed.success) {
        logger.warn('validation failed', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 400,
          error: parsed.error.flatten(),
        });

        return reply.status(400).send({
          success: false, 
          error: 'validation failed', 
          message: parsed.error.flatten(),
        });
      }

      const { token } = parsed.data;

      const verificationTokenHash = crypto.createHash('sha256').update(token).digest('hex');

      const organizer = await Organizer.findOne({
        emailVerificationToken: verificationTokenHash,
        emailVerificationExpires: { $gt: new Date() },
        emailVerified: false,
      });

      if (!organizer) {
        logger.warn('Invalid or expired verification link', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
          });

        return reply.status(400).send({
          success: false, 
          error: 'Invalid or expired verification link', 
        });
      }

      organizer.emailVerified = true 
      organizer.emailVerificationToken = null;
      organizer.emailVerificationExpires = null;

      await organizer.save()

      return reply.status(200).send({
        success: true,
        message: 'Email verified successfully',
      });

    } catch (error) {
      handleDbError(error, request, reply)
    }
  }

  app.post('/auth/verify-email', verifyEmail);
  app.get('/auth/verify-email', verifyEmail);

  app.post('/auth/resend-verification', {
    config : {
      rateLimit: {
        max: 3, 
        timeWindow: '15 minutes'
      }
    }
  },  async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const parsed = resendVerificationSchema.safeParse(request.body);

      if (!parsed.success) {
        logger.warn('validation failed', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 400,
          error: parsed.error.flatten(),
        });

        return reply.status(400).send({
          success: false, 
          error: 'validation failed', 
          message: parsed.error.flatten(),
        });
      }

      const { email } = parsed.data;

      const genericResponse = {
        success: true,
        error:
          'If an unverified account exists with this email, a verification link will be sent.',
      };

      const organizer = await Organizer.findOne({ email });

      if (!organizer || organizer.emailVerified) {
        logger.warn('Email does not exist', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 200,
        })

        return reply.status(200).send(genericResponse);
      }

      const cooldownMs =  60 * 1000;
      const now = new Date();

      if (organizer.emailVerificationLastSentAt &&
        now.getTime() - organizer.emailVerificationLastSentAt.getTime() < cooldownMs
      ) {
        return reply.status(200).send(genericResponse);
      }

      const verificationToken = crypto.randomBytes(32).toString('hex');

      const verificationTokenHash = crypto
        .createHash('sha256')
        .update(verificationToken)
        .digest('hex');

      const verificationExpires = new Date(now.getTime() + 15 * 60 * 1000);

      const updatedOrganizer = await Organizer.findOneAndUpdate(
        {
          _id: organizer._id,
          emailVerified: false,
          $or: [
            { emailVerificationLastSentAt: null },
            { emailVerificationLastSentAt: { $exists: false } },
            { emailVerificationLastSentAt: { $lte: new Date(now.getTime() - cooldownMs) } },
          ],
        },
        {
          $set: {
            emailVerificationToken: verificationTokenHash,
            emailVerificationExpires: verificationExpires,
            emailVerificationLastSentAt: now,
          },
        },
        { new: true },
      );

      if (!updatedOrganizer) {
        return reply.status(200).send(genericResponse);
      }

      try {
        await sendVerificationEmail({
          email: updatedOrganizer.email, 
          organizerName: updatedOrganizer.organizationName,
          verificationToken
        })
      } catch (error) {
        await Organizer.updateOne(
          {
            _id: updatedOrganizer._id,
            emailVerificationToken: verificationTokenHash,
          },
          {
            $set: {
              emailVerificationToken: null,
              emailVerificationExpires: null,
            },
          },
        );

        logger.warn("Delivery failed", {
          method: request.method,
          route: request.routeOptions.url,
          message: (error as Error).message
        })
      }

      return reply.status(200).send({
        success: true,
        message: 'If an unverified account exists with this email, a verification link will be sent.',
      });

    } catch (error) {
      handleDbError(error, request, reply)
    }
  });

  app.get('/auth/me',
    {
      preHandler: authenticateOrganizer
    },async(request: FastifyRequest, reply: FastifyReply) => {
    try {

      //TODO: CACHE THIS
      const organizer = await Organizer.findById(request.organizer.id).select('-password');

      if (!organizer) {
        logger.warn('Organizer not found', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
        })
        return reply.code(404).send({
          success: false, 
          message: 'Organizer not found',
        });
      }

    const organizerData = {
      id: organizer.id,
      email: organizer.email,
      organizationName: organizer.organizationName,
      description: organizer.description,
      tokenVersion: organizer.tokenVersion,
      website: organizer.website,
      logoUrl: organizer.logoUrl,
      role: organizer.role,
      phoneNumber: organizer.phoneNumber,
      city: organizer.city,
      country: organizer.country,
      emailVerified: organizer.emailVerified,
    };
    return reply.status(200).send({
      success: true, 
      organizer: organizerData,
    })
    } catch (error) {
      handleDbError(error, request, reply)
    }
  })

  app.post('/auth/security-pin', {
    preHandler: authenticateOrganizer
  }, async(request: FastifyRequest, reply: FastifyReply) => {
    try {
    const parsed = securityPinSchema.safeParse(request.body);

    if (!parsed.success) {
      logger.warn('validation failed', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 400,
        error: parsed.error.flatten(),
      });

      return reply.status(400).send({
        success: false, 
        error: 'validation failed', 
        message: parsed.error.flatten(),
      });
    }

    const {pin} = parsed.data;

    const organizerId = request.organizer.id
    const organizer = await Organizer.findById(organizerId)

    if (!organizer || !organizer.emailVerified) {
      logger.warn('security pin setup validation failed', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 400,
        organizerFound: !!organizer,
        emailVerified: organizer?.emailVerified ?? null,
      });

      return reply.status(400).send({
        success: false,
        error: 'Unable to set security PIN. Please verify your email first.',
      });
    }

    if (organizer.securityPinHash) {

      logger.warn('Security PIN is already configured.', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 409,
      })
      return reply.status(409).send({
        success: false,
        error: 'Security PIN is already configured.',
      });
    }   

    const hashedPin = await hashPin(pin)
    const updatedOrganizer = await Organizer.findOneAndUpdate(
      {
        _id: organizerId,
        securityPinHash: null,
        emailVerified: true,
      },
      {
        $set: { securityPinHash: hashedPin },
      },
      { new: true }
    );

    if (!updatedOrganizer) {
      logger.warn('security pin setup conflict', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 409,
        organizerId,
      });

      return reply.status(409).send({
        success: false,
        error: 'Security PIN is already configured.',
      });
    }

    return reply.status(200).send({
      success: true,
      message: 'Security PIN is configured.'
    })
    } catch (error) {
      handleDbError(error, request, reply)
    }
  })

  app.post('/auth/security-pin/verify', {
  preHandler: [
      authenticateOrganizer,
      app.rateLimit({
        max: 5,
        timeWindow: '1 hour',
        keyGenerator: (request) => request.organizer.id,
      }),
    ],
  }, async(request: FastifyRequest, reply: FastifyReply) => {
    try {
    const parsed = securityPinSchema.safeParse(request.body);

    if (!parsed.success) {
      logger.warn('validation failed', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 400,
        error: parsed.error.flatten(),
      });

      return reply.status(400).send({
        success: false, 
        error: 'validation failed', 
        message: parsed.error.flatten(),
      });
    }

    const {pin} = parsed.data;

    const organizerId = request.organizer.id
    const organizer = await Organizer.findById(organizerId)

    if (!organizer || !organizer.emailVerified) {
      logger.warn('security pin setup validation failed', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 400,
        organizerFound: !!organizer,
        emailVerified: organizer?.emailVerified ?? null,
      });

      return reply.status(400).send({
        success: false,
        error: 'Unable to set security PIN. Please verify your email first.',
      });
    }

    if (!organizer.securityPinHash) {
      logger.warn('Security PIN is not configured', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 409,
      })

      return reply.status(409).send({
        success: false,
        error: 'Security PIN is not configured.',
      });
    }

    const isPinCorrect = await comparePin(pin, organizer.securityPinHash)

    if (!isPinCorrect) {
      logger.warn('security pin verification failed', {
        method: request.method,
        route: request.routeOptions.url,
        statusCode: 400,
        organizerId: request.organizer.id,
      });

      return reply.status(400).send({
        success: false,
        error: 'Unable to verify security PIN.',
      });
    }

    return reply.status(200).send({
      success: true, 
      message: "Pin verified"
    })
    } catch (error) {
      handleDbError(error, request, reply)
    }
  })
}

export async function organizerRoutes(
  app: FastifyInstance,
): Promise<void> {
  app.get('/',
    {
      preHandler: authenticateOrganizer
    },async(request: FastifyRequest, reply: FastifyReply) => {
    try {
      const organizerId = request.organizer.id;

      const organisations = await Organisation.find({
        'members.organizerId': organizerId,
      }).lean()

      const data = organisations.map((organisation) => ({
        id: organisation._id.toString(),
        name: organisation.name,
        ownerUserId: organisation.ownerId.toString(),
        logoColor: organisation.logoColor,
        roleLabels: organisation.roleLabels,
        capabilities: organisation.capabilities,
        memberCount: organisation.members.length,
        eventCount: organisation.events.length,
        description: organisation.description,
      }));

      return reply.status(200).send({
        success: true,
        data,
      });
    } catch (error) {
      handleDbError(error, request, reply)
    }
  })

  app.post('/',
    {
      preHandler: authenticateOrganizer
    },async(request: FastifyRequest, reply: FastifyReply) => {
    try {
      const parsed = createOrganisationSchema.safeParse(request.body);
      
      if (!parsed.success) {
        logger.warn('validation failed', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 400,
          error: parsed.error.flatten(),
      });
      
      return reply.status(400).send({
        success: false, 
        error: 'validation failed', 
        message: parsed.error.flatten(),
      });
      }
      const organizerId = request.organizer.id;

      const organisation = new Organisation({
        name: parsed.data.name,
        description: parsed.data.description, 
        ownerId: organizerId 
      })
      await organisation.save()

      return reply.status(200).send({
        success: true,
        message: "Organization created", 
        organisation
      })

    } catch (error) {
      handleDbError(error, request, reply)
    }
  })

  app.get('/:organisationId',
    {
      preHandler: authenticateOrganizer
    },async(request: FastifyRequest, reply: FastifyReply) => {
    try {
      const parsed = organisationParamsSchema.safeParse(request.params);
      
      if (!parsed.success) {
        logger.warn('validation failed', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 400,
          error: parsed.error.flatten(),
      });
      
      return reply.status(400).send({
        success: false, 
        error: 'validation failed', 
        message: parsed.error.flatten(),
      });
      }
      const organizerId = request.organizer.id;

      const organisation = await Organisation.findById({
        _id: parsed.data.organisationId
      })

      if(!organisation){
        logger.warn('Organisation not found', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 400,
        });
      
        return reply.status(400).send({
          success: false, 
          error: 'Organisation not found', 
        });
      }

      const isOwner = organisation.ownerId.toString() === organizerId;

      const isMember = organisation.members.some(
        (member) => member.organizerId.toString() === organizerId,
      );

      if (!isOwner && !isMember) {
        logger.error('Organizer does not have access to this organisation', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 403,
          organizerId,
          organisationId: parsed.data.organisationId,
        });

        return reply.status(403).send({
          success: false,
          message: 'You do not have permission to access this organisation',
        });
      }

      return reply.status(200).send({
        success: true,
        message: "Organization fetched", 
        organisation
      })

    } catch (error) {
      handleDbError(error, request, reply)
    }
  })

  app.get(
    '/:organisationId/members',
    {
      preHandler: authenticateOrganizer,
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsed = organisationParamsSchema.safeParse(request.params);

        if (!parsed.success) {
          logger.warn('Validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            error: parsed.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'Validation failed',
            message: parsed.error.flatten(),
          });
        }

        const organizerId = request.organizer.id;

        const organisation = await Organisation.findById(
          parsed.data.organisationId,
        );

        if (!organisation) {
          logger.warn('Organisation not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
            organisationId: parsed.data.organisationId,
          });

          return reply.status(404).send({
            success: false,
            error: 'Organisation not found',
          });
        }

        const isOwner = organisation.ownerId.toString() === organizerId;

        const isMember = organisation.members.some(
          (member) => member.organizerId.toString() === organizerId,
        );

        if (!isOwner && !isMember) {
          logger.warn('Organizer does not have access to this organisation', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 403,
            organizerId,
            organisationId: parsed.data.organisationId,
          });

          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to access this organisation',
          });
        }

        await organisation.populate([
          {
            path: 'members.organizerId',
            select: '-password -securityPinHash -emailVerificationToken',
          },
          {
            path: 'members.assignedBy',
            select: '-password -securityPinHash -emailVerificationToken',
          },
        ]);
        
        return reply.status(200).send({
          success: true,
          message: 'Organisation members fetched successfully',
          data: organisation.members,
        });

      } catch (error) {
        handleDbError(error, request, reply);
      }
    },
  );

  app.post('/:organisationId/members',
    {
      preHandler: authenticateOrganizer
    },async(request: FastifyRequest, reply: FastifyReply) => {
    try {
      const parsed = organisationParamsSchema.safeParse(request.params);
      
      if (!parsed.success) {
        logger.warn('validation failed', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 400,
          error: parsed.error.flatten(),
      });
      
        return reply.status(400).send({
          success: false, 
          error: 'validation failed', 
          message: parsed.error.flatten(),
        });
      }
      const parsedBody = inviteOrganisationMemberSchema.safeParse(request.body);
      
      if (!parsedBody.success) {
        logger.warn('validation failed', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 400,
          error: parsedBody.error.flatten(),
      });
      
        return reply.status(400).send({
          success: false, 
          error: 'validation failed', 
          message: parsedBody.error.flatten(),
        });
      }
      const organisation = await Organisation.findById(parsed.data.organisationId); 

      if (!organisation) {
        logger.warn('Organisation not found', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
          organisationId: parsed.data.organisationId,
        });

        return reply.status(404).send({
          success: false,
          error: 'Organisation not found',
        });
      }

      const {name, email , organizerIdFromFrontend, role} = parsedBody.data; 
      const organizerId = request.organizer.id;

      const user = await Organizer.findById(organizerIdFromFrontend)

      if (!user) {
        logger.warn('Organizer not found', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 404,
          organizerId: organizerIdFromFrontend,
        });

        return reply.status(404).send({
          success: false,
          error: 'Organizer not found',
          message: 'The organizer you are trying to invite does not exist.',
        });
      }

      const isOwner = organisation.ownerId.toString() === organizerId;

      const isMember = organisation.members.some(
        (member) => member.organizerId.toString() === organizerId,
      );

      if (!isOwner && !isMember) {
        logger.error('User does not have access to this organisation', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 403,
          organizerId,
          organisationId: parsed.data.organisationId,
        });

        return reply.status(403).send({
          success: false,
          message: 'You do not have permission to access this organisation',
        });
      }

      const existingMember = organisation.members.some(
        (member) =>
          member.organizerId.toString() === organizerIdFromFrontend,
      );

      if (existingMember) {
        logger.warn('Organizer is already a member', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 409,
          organizerId: organizerIdFromFrontend,
          organisationId: parsed.data.organisationId,
        });

        return reply.status(409).send({
          success: false,
          message: 'Organizer is already a member of this organisation',
        });
      }

      if (user.email !== email.toLowerCase().trim()) {
        logger.warn('Invitation email does not match organizer email', {
          method: request.method,
          route: request.routeOptions.url,
          statusCode: 400,
          organizerId: organizerIdFromFrontend,
        });

        return reply.status(400).send({
          success: false,
          message: 'The provided email does not match the organizer account',
        });
      }

      const invitationToken = crypto.randomBytes(32).toString('hex');
      const hashedToken =  encryptToken(invitationToken)

      await OrganisationInvitation.create({
        organisationId: organisation._id,
        organizerId: user._id,
        email: user.email,
        name,
        role,
        invitedBy: organizerId,
        tokenHash: hashedToken,
        expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
      });

      await sendOrganisationInvitationEmail({
        email: user.email,
        name,
        organisationName: organisation.name,
        invitedBy: request.organizer.name,
        invitationToken,
      });

      return reply.status(200).send({
        success: true,
        message: "Invitation email sent", 
      })

    } catch (error) {
      handleDbError(error, request, reply)
    }
  })

  app.get(
    '/:organisationId/events',
    {
      preHandler: authenticateOrganizer,
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsed = organisationParamsSchema.safeParse(request.params);

        if (!parsed.success) {
          logger.warn('Validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            error: parsed.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'Validation failed',
            message: parsed.error.flatten(),
          });
        }

        const organizerId = request.organizer.id;

        const organisation = await Organisation.findById(
          parsed.data.organisationId,
        ).populate('events.eventId');

        if (!organisation) {
          logger.warn('Organisation not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
            organisationId: parsed.data.organisationId,
          });

          return reply.status(404).send({
            success: false,
            error: 'Organisation not found',
          });
        }

        const isOwner = organisation.ownerId.toString() === organizerId;

        const isMember = organisation.members.some(
          (member) => member.organizerId.toString() === organizerId,
        );

        if (!isOwner && !isMember) {
          logger.warn('Organizer does not have access to this organisation', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 403,
            organizerId,
            organisationId: parsed.data.organisationId,
          });

          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to access this organisation',
          });
        }

        return reply.status(200).send({
          success: true,
          message: 'Organisation events fetched successfully',
          data: organisation.events,
        });
      } catch (error) {
        handleDbError(error, request, reply);
      }
    },
  );

  app.post(
    '/:organisationId/events',
    {
      preHandler: authenticateOrganizer,
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsedParams = organisationParamsSchema.safeParse(request.params);

        if (!parsedParams.success) {
          logger.warn('Validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            error: parsedParams.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'Validation failed',
            message: parsedParams.error.flatten(),
          });
        }

        const parsedBody = createEventSchema.safeParse(request.body);

        if (!parsedBody.success) {
          logger.warn('Validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            error: parsedBody.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'Validation failed',
            message: parsedBody.error.flatten(),
          });
        }

        const organizerId = request.organizer.id;
        const organisationId = parsedParams.data.organisationId;

        const organisation = await Organisation.findById(organisationId);

        if (!organisation) {
          logger.warn('Organisation not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
            organisationId,
          });

          return reply.status(404).send({
            success: false,
            error: 'Organisation not found',
          });
        }

        const isMember = organisation.members.some(
          (member) => member.organizerId.toString() === organizerId,
        );

        if (!isMember) {
          logger.warn('Organizer does not have access to this organisation', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 403,
            organizerId,
            organisationId,
          });

          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to create events in this organisation',
          });
        }

        const session = await mongoose.startSession();

        try {
          session.startTransaction();

          const event = new Event({
            ...parsedBody.data,
            organisationId: organisation._id,
            organiserId: organizerId,
          });

          await event.save({ session });

          organisation.events.push({
            eventId: event._id,
            createdAt: new Date(),
            endedAt: null,
          });

          await organisation.save({ session });

          await session.commitTransaction();

          return reply.status(201).send({
            success: true,
            message: 'Event created successfully',
            data: event,
          });
        } catch (error) {
          await session.abortTransaction();
          throw error;
        } finally {
          await session.endSession();
        }

        return reply.status(201).send({
          success: true,
          message: 'Event created successfully',
          data: event,
        });
      } catch (error) {
        handleDbError(error, request, reply);
      }
    },
  );

  app.get(
    '/:organisationId/event-templates',
    {
      preHandler: authenticateOrganizer,
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsed = organisationParamsSchema.safeParse(request.params);

        if (!parsed.success) {
          logger.warn('Validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            error: parsed.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'Validation failed',
            message: parsed.error.flatten(),
          });
        }

        const organizerId = request.organizer.id;

        const organisation = await Organisation.findById(
          parsed.data.organisationId,
        );

        if (!organisation) {
          logger.warn('Organisation not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
            organisationId: parsed.data.organisationId,
          });

          return reply.status(404).send({
            success: false,
            error: 'Organisation not found',
          });
        }

        const isOwner = organisation.ownerId.toString() === organizerId;

        const isMember = organisation.members.some(
          (member) => member.organizerId.toString() === organizerId,
        );

        if (!isOwner && !isMember) {
          logger.warn('Organizer does not have access to this organisation', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 403,
            organizerId,
            organisationId: parsed.data.organisationId,
          });

          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to access this organisation',
          });
        }

        const eventTemplates = await EventTemplate.find({
          organisationId: organisation._id,
        });

        return reply.status(200).send({
          success: true,
          message: 'Organisation event templates fetched successfully',
          data: eventTemplates,
        });
      } catch (error) {
        handleDbError(error, request, reply);
      }
    },
  );

  app.get(
    '/:organisationId/domains',
    {
      preHandler: authenticateOrganizer,
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsed = organisationParamsSchema.safeParse(request.params);

        if (!parsed.success) {
          logger.warn('validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            error: parsed.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'validation failed',
            message: parsed.error.flatten(),
          });
        }

        const organizerId = request.organizer.id;

        const organisation = await Organisation.findById(
          parsed.data.organisationId,
        );

        if (!organisation) {
          logger.warn('Organisation not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
            organisationId: parsed.data.organisationId,
          });

          return reply.status(404).send({
            success: false,
            error: 'Organisation not found',
          });
        }

        const isOwner = organisation.ownerId.toString() === organizerId;

        const isMember = organisation.members.some(
          (member) => member.organizerId.toString() === organizerId,
        );

        if (!isOwner && !isMember) {
          logger.warn('Organizer does not have access to this organisation', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 403,
            organizerId,
            organisationId: parsed.data.organisationId,
          });

          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to access this organisation',
          });
        }

        const domains = await CustomDomain.find({
          organisationId: organisation._id,
        });

        return reply.status(200).send({
          success: true,
          message: 'Organisation domains fetched successfully',
          data: domains,
        });
      } catch (error) {
        handleDbError(error, request, reply);
      }
    },
  );

  app.post(
    '/:organisationId/domains',
    {
      preHandler: authenticateOrganizer,
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsedParams = organisationParamsSchema.safeParse(request.params);
        const parsedBody = createCustomDomainSchema.safeParse(request.body);

        if (!parsedParams.success || !parsedBody.success) {
          const error = parsedParams.error?.flatten() ?? parsedBody.error?.flatten();

          logger.warn('validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            error,
          });

          return reply.status(400).send({
            success: false,
            error: 'validation failed',
            message: error,
          });
        }

        const organizerId = request.organizer.id;
        const organisation = await Organisation.findById(
          parsedParams.data.organisationId,
        );

        if (!organisation) {
          return reply.status(404).send({
            success: false,
            error: 'Organisation not found',
          });
        }

        const isOwner = organisation.ownerId.toString() === organizerId;
        const isMember = organisation.members.some(
          (member) => member.organizerId.toString() === organizerId,
        );

        if (!isOwner && !isMember) {
          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to access this organisation',
          });
        }

        const { domain: domainName } = parsedBody.data;

        const verifiedDomain = await CustomDomain.exists({
          domain: domainName,
          status: DomainStatus.VERIFIED,
        });

        if (verifiedDomain) {
          return reply.status(409).send({
            success: false,
            message: 'This domain is already registered',
          });
        }

        let domain = await CustomDomain.findOne({
          organisationId: organisation._id,
          domain: domainName,
        });
        const isNew = !domain;

        if (!domain) {
          domain = await CustomDomain.create({
            organisationId: organisation._id,
            domain: domainName,
            verificationRecord: crypto.randomBytes(16).toString('hex'),
          });
        }

        return reply.status(isNew ? 201 : 200).send({
          success: true,
          message: 'Add this DNS record, then verify the domain',
          data: {
            domainId: domain._id,
            domain: domain.domain,
            status: domain.status,
            dnsRecord: {
              type: 'TXT',
              name: verificationName(domain.domain),
              value: domain.verificationRecord,
            },
          },
        });
      } catch (error) {
        handleDbError(error, request, reply);
      }
    },
  );

  app.post(
    '/:organisationId/event-templates',
    {
      preHandler: authenticateOrganizer,
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsed = organisationParamsSchema.safeParse(request.params);

        if (!parsed.success) {
          logger.warn('validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            error: parsed.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'validation failed',
            message: parsed.error.flatten(),
          });
        }

        const parsedBody = createEventTemplateSchema.safeParse(request.body);

        if (!parsedBody.success) {
          logger.warn('validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            error: parsedBody.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'validation failed',
            message: parsedBody.error.flatten(),
          });
        }

        const organizerId = request.organizer.id;

        const organisation = await Organisation.findById(
          parsed.data.organisationId,
        );

        if (!organisation) {
          logger.warn('Organisation not found', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 404,
            organisationId: parsed.data.organisationId,
          });

          return reply.status(404).send({
            success: false,
            error: 'Organisation not found',
          });
        }

        const isOwner = organisation.ownerId.toString() === organizerId;

        const isMember = organisation.members.some(
          (member) => member.organizerId.toString() === organizerId,
        );

        if (!isOwner && !isMember) {
          logger.warn('Organizer does not have access to this organisation', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 403,
            organizerId,
            organisationId: parsed.data.organisationId,
          });

          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to access this organisation',
          });
        }

        const eventTemplate = new EventTemplate({
          organisationId: organisation._id,
          name: parsedBody.data.name,
          description: parsedBody.data.description,
        });

        await eventTemplate.save();

        return reply.status(201).send({
          success: true,
          message: 'Event template created successfully',
          data: eventTemplate,
        });
      } catch (error) {
        handleDbError(error, request, reply);
      }
    },
  );

  app.post(
    '/:organisationId/domains/:domainId/verify',
    {
      preHandler: authenticateOrganizer,
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsedParams = verifyDomainParamsSchema.safeParse(request.params);

        if (!parsedParams.success) {
          logger.warn('validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            error: parsedParams.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'validation failed',
            message: parsedParams.error.flatten(),
          });
        }

        const { organisationId, domainId } = parsedParams.data;
        const organizerId = request.organizer.id;

        const organisation = await Organisation.findById(organisationId);

        if (!organisation) {
          return reply.status(404).send({
            success: false,
            error: 'Organisation not found',
          });
        }

        const isOwner = organisation.ownerId.toString() === organizerId;
        const isMember = organisation.members.some(
          (member) => member.organizerId.toString() === organizerId,
        );

        if (!isOwner && !isMember) {
          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to access this organisation',
          });
        }

        // filter by organisationId too, or one org can verify another's domain
        const domain = await CustomDomain.findOne({
          _id: domainId,
          organisationId,
        });

        if (!domain) {
          return reply.status(404).send({
            success: false,
            message: 'Domain not found',
          });
        }

        if (domain.status === DomainStatus.VERIFIED) {
          return reply.status(200).send({
            success: true,
            message: 'Domain already verified',
            data: domain,
          });
        }

        let records: string[][] = [];

        try {
          records = await resolveTxt(`_lomoqo-verify.${domain.domain}`);
        } catch (error) {
          const code = (error as NodeJS.ErrnoException).code;

          if (code !== 'ENOTFOUND' && code !== 'ENODATA') {
            logger.error('DNS lookup failed', { domain: domain.domain, code });

            return reply.status(503).send({
              success: false,
              message: 'DNS lookup failed, please try again',
            });
          }
        }

        const isVerified = records.some(
          (chunks) => chunks.join('') === domain.verificationRecord,
        );

        if (!isVerified) {
          return reply.status(400).send({
            success: false,
            message: 'TXT record not found yet. DNS changes can take a while.',
          });
        }

        domain.status = DomainStatus.VERIFIED;
        domain.verifiedAt = new Date();
        await domain.save();

        return reply.status(200).send({
          success: true,
          message: 'Domain verified successfully',
        });
      } catch (error) {
        handleDbError(error, request, reply);
      }
    },
  );

  app.get(
    '/:organisationId/localisation',
    {
      preHandler: authenticateOrganizer,
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsed = organisationParamsSchema.safeParse(request.params);

        if (!parsed.success) {
          logger.warn('validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            error: parsed.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'validation failed',
            message: parsed.error.flatten(),
          });
        }

        const organizerId = request.organizer.id;

        const organisation = await Organisation.findById(
          parsed.data.organisationId,
        );

        if (!organisation) {
          return reply.status(404).send({
            success: false,
            error: 'Organisation not found',
          });
        }

        const isOwner = organisation.ownerId.toString() === organizerId;

        const isMember = organisation.members.some(
          (member) => member.organizerId.toString() === organizerId,
        );

        if (!isOwner && !isMember) {
          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to access this organisation',
          });
        }

        const localisation = await LocalisationSettings.findOneAndUpdate(
          { organisationId: organisation._id },
          {
            $setOnInsert: {
              defaultLocale: 'en-IN',
              enabledLocales: ['en-IN'],
              autoTranslate: false,
            },
          },
          {
            new: true,
            upsert: true,
            runValidators: true,
          },
        );

        return reply.status(200).send({
          success: true,
          message: 'Localisation settings fetched successfully',
          data: localisation,
        });
      } catch (error) {
        handleDbError(error, request, reply);
      }
    },
  );

  app.patch(
    '/:organisationId/localisation',
    {
      preHandler: authenticateOrganizer,
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsedParams = organisationParamsSchema.safeParse(request.params);

        if (!parsedParams.success) {
          logger.warn('validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            error: parsedParams.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'validation failed',
            message: parsedParams.error.flatten(),
          });
        }

        const parsedBody = updateLocalisationSettingsSchema.safeParse(
          request.body,
        );

        if (!parsedBody.success) {
          logger.warn('validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            error: parsedBody.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'validation failed',
            message: parsedBody.error.flatten(),
          });
        }

        const organizerId = request.organizer.id;

        const organisation = await Organisation.findById(
          parsedParams.data.organisationId,
        );

        if (!organisation) {
          return reply.status(404).send({
            success: false,
            error: 'Organisation not found',
          });
        }

        const isOwner = organisation.ownerId.toString() === organizerId;

        const isMember = organisation.members.some(
          (member) => member.organizerId.toString() === organizerId,
        );

        if (!isOwner && !isMember) {
          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to update this organisation',
          });
        }

        const localisation = await LocalisationSettings.findOneAndUpdate(
          { organisationId: organisation._id },
          {
            $set: parsedBody.data,
            $setOnInsert: {
              defaultLocale: 'en-IN',
              enabledLocales: ['en-IN'],
              autoTranslate: false,
            },
          },
          {
            new: true,
            upsert: true,
            runValidators: true,
          },
        );

        return reply.status(200).send({
          success: true,
          message: 'Localisation settings updated successfully',
          data: localisation,
        });
      } catch (error) {
        handleDbError(error, request, reply);
      }
    },
  );

  app.get(
    '/:organisationId/api-keys',
    {
      preHandler: authenticateOrganizer,
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsed = organisationParamsSchema.safeParse(request.params);

        if (!parsed.success) {
          logger.warn('validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            error: parsed.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'validation failed',
            message: parsed.error.flatten(),
          });
        }

        const organizerId = request.organizer.id;

        const organisation = await Organisation.findById(
          parsed.data.organisationId,
        );

        if (!organisation) {
          return reply.status(404).send({
            success: false,
            error: 'Organisation not found',
          });
        }

        const isOwner = organisation.ownerId.toString() === organizerId;

        const isMember = organisation.members.some(
          (member) => member.organizerId.toString() === organizerId,
        );

        if (!isOwner && !isMember) {
          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to access this organisation',
          });
        }

        const apiKeys = await ApiKey.find({
          organisationId: organisation._id,
        })
          .select('-keyHash')
          .sort({ createdAt: -1 });

        return reply.status(200).send({
          success: true,
          message: 'API keys fetched successfully',
          data: apiKeys,
        });
      } catch (error) {
        handleDbError(error, request, reply);
      }
    },
  );

  app.post(
    '/:organisationId/api-keys',
    {
      preHandler: authenticateOrganizer,
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsedParams = organisationParamsSchema.safeParse(request.params);

        if (!parsedParams.success) {
          logger.warn('validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            error: parsedParams.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'validation failed',
            message: parsedParams.error.flatten(),
          });
        }

        const parsedBody = createApiKeySchema.safeParse(request.body);

        if (!parsedBody.success) {
          logger.warn('validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            error: parsedBody.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'validation failed',
            message: parsedBody.error.flatten(),
          });
        }

        const organizerId = request.organizer.id;

        const organisation = await Organisation.findById(
          parsedParams.data.organisationId,
        );

        if (!organisation) {
          return reply.status(404).send({
            success: false,
            error: 'Organisation not found',
          });
        }

        const isOwner = organisation.ownerId.toString() === organizerId;

        const isMember = organisation.members.some(
          (member) => member.organizerId.toString() === organizerId,
        );

        if (!isOwner && !isMember) {
          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to access this organisation',
          });
        }

        const rawApiKey = `lomoqo_${crypto.randomBytes(32).toString('hex')}`;

        const keyHash = crypto
          .createHash('sha256')
          .update(rawApiKey)
          .digest('hex');

        const keyPreview = `${rawApiKey.slice(0, 12)}...${rawApiKey.slice(-4)}`;

        const apiKey = new ApiKey({
          organisationId: organisation._id,
          name: parsedBody.data.name,
          keyHash,
          keyPreview,
          scopes: parsedBody.data.scopes,
        });

        await apiKey.save();

        return reply.status(201).send({
          success: true,
          message: 'API key created successfully',
          data: {
            id: apiKey._id,
            name: apiKey.name,
            key: rawApiKey,
            keyPreview: apiKey.keyPreview,
            scopes: apiKey.scopes,
            status: apiKey.status,
            createdAt: apiKey.createdAt,
          },
        });
      } catch (error) {
        handleDbError(error, request, reply);
      }
    },
  );

  app.delete(
    '/:organisationId/api-keys/:keyId',
    {
      preHandler: authenticateOrganizer,
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsedParams = deleteApiKeyParamsSchema.safeParse(request.params);

        if (!parsedParams.success) {
          logger.warn('validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            error: parsedParams.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'validation failed',
            message: parsedParams.error.flatten(),
          });
        }

        const organizerId = request.organizer.id;

        const organisation = await Organisation.findById(
          parsedParams.data.organisationId,
        );

        if (!organisation) {
          return reply.status(404).send({
            success: false,
            error: 'Organisation not found',
          });
        }

        const isOwner = organisation.ownerId.toString() === organizerId;

        const isMember = organisation.members.some(
          (member) => member.organizerId.toString() === organizerId,
        );

        if (!isOwner && !isMember) {
          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to access this organisation',
          });
        }

        const apiKey = await ApiKey.findOne({
          _id: parsedParams.data.keyId,
          organisationId: organisation._id,
        });

        if (!apiKey) {
          return reply.status(404).send({
            success: false,
            error: 'API key not found',
          });
        }

        if (apiKey.status === ApiKeyStatus.REVOKED) {
          return reply.status(409).send({
            success: false,
            message: 'API key has already been revoked',
          });
        }

        apiKey.status = ApiKeyStatus.REVOKED;
        apiKey.revokedAt = new Date();

        await apiKey.save();

        return reply.status(200).send({
          success: true,
          message: 'API key revoked successfully',
        });
      } catch (error) {
        handleDbError(error, request, reply);
      }
    },
  );

  app.get(
    '/:organisationId/audit',
    {
      preHandler: authenticateOrganizer,
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsed = organisationParamsSchema.safeParse(request.params);

        if (!parsed.success) {
          logger.warn('validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            error: parsed.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'validation failed',
            message: parsed.error.flatten(),
          });
        }

        const organizerId = request.organizer.id;

        const organisation = await Organisation.findById(
          parsed.data.organisationId,
        );

        if (!organisation) {
          return reply.status(404).send({
            success: false,
            error: 'Organisation not found',
          });
        }

        const isOwner = organisation.ownerId.toString() === organizerId;

        const isMember = organisation.members.some(
          (member) => member.organizerId.toString() === organizerId,
        );

        if (!isOwner && !isMember) {
          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to access this organisation',
          });
        }

        const auditLogs = await AuditLog.find({
          organisationId: organisation._id,
        }).sort({ createdAt: -1 });

        return reply.status(200).send({
          success: true,
          message: 'Audit logs fetched successfully',
          data: auditLogs,
        });
      } catch (error) {
        handleDbError(error, request, reply);
      }
    },
  );

  app.get(
    '/organisations/search',
    {
      preHandler: authenticateOrganizer,
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsed = searchOrganisationSchema.safeParse(request.query);

        if (!parsed.success) {
          logger.warn('validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            error: parsed.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'validation failed',
            message: parsed.error.flatten(),
          });
        }

        const { search } = parsed.data;
        const organizerId = request.organizer.id;

        const escapedSearch = search?.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

        const organisations = await Organisation.find({
          name: { $regex: escapedSearch, $options: 'i' },
          verificationStatus: OrganisationVerificationStatus.APPROVED,
        })
          .select('name description logoColor logoUrl members')
          .lean().limit(parsed.data.limit)

        const data = organisations.map((organisation) => {
          const membership = organisation.members.find(
            (member) => member.organizerId.toString() === organizerId,
          );

          return {
            id: organisation._id.toString(),
            name: organisation.name,
            description: organisation.description,
            logoColor: organisation.logoColor,
            logoUrl: organisation.logoUrl,
            membershipStatus: membership ? 'MEMBER' : 'NOT_MEMBER',
          };
        });

        return reply.status(200).send({
          success: true,
          message: 'Organisations fetched successfully',
          data,
        });
      } catch (error) {
        handleDbError(error, request, reply);
      }
    },
  );

  app.post(
    '/:organisationId/join-requests',
    {
      preHandler: authenticateOrganizer,
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsedParams = organisationParamsSchema.safeParse(request.params);

        if (!parsedParams.success) {
          logger.warn('validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            error: parsedParams.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'validation failed',
            message: parsedParams.error.flatten(),
          });
        }

        const parsedBody = createOrganisationJoinRequestSchema.safeParse(
          request.body,
        );

        if (!parsedBody.success) {
          logger.warn('validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            error: parsedBody.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'validation failed',
            message: parsedBody.error.flatten(),
          });
        }

        const organizerId = request.organizer.id;

        const organisation = await Organisation.findById(
          parsedParams.data.organisationId,
        );

        if (!organisation) {
          return reply.status(404).send({
            success: false,
            error: 'Organisation not found',
          });
        }

        const isMember = organisation.members.some(
          (member) => member.organizerId.toString() === organizerId,
        );

        if (isMember) {
          return reply.status(409).send({
            success: false,
            message: 'You are already a member of this organisation',
          });
        }

        const existingRequest = await OrganisationJoinRequest.findOne({
          organisationId: organisation._id,
          organizerId,
          status: 'PENDING',
        });

        if (existingRequest) {
          return reply.status(409).send({
            success: false,
            message: 'You already have a pending join request',
          });
        }

        const joinRequest = new OrganisationJoinRequest({
          organisationId: organisation._id,
          organizerId,
          message: parsedBody.data.message,
          requestedRole: parsedBody.data.requestedRole,
          status: 'PENDING',
        });

        await joinRequest.save();

        return reply.status(201).send({
          success: true,
          message: 'Organisation join request submitted successfully',
          data: joinRequest,
        });
      } catch (error) {
        handleDbError(error, request, reply);
      }
    },
  );
}

export async function organizerAdiminRoutes(
  app: FastifyInstance,
): Promise<void> {

  app.get(
    '/admin/organisations/queue',
    {
      preHandler: authenticateOrganizer,
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const organizer = request.organizer; 

        if (organizer.role !== 'SUPERADMIN') {
          logger.warn('Unauthorized access attempt', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 403,
            organizerId: organizer.id,
          });

          return reply.status(403).send({
            success: false,
            error: 'Forbidden',
            message: 'You do not have permission to perform this action.',
          });
        }

        const organisations = await Organisation.find({
          verificationStatus: OrganisationVerificationStatus.PENDING,
        })
          .populate('ownerId', 'organizationName email')
          .sort({ createdAt: -1 })
          .lean();

        const data = organisations.map((organisation) => ({
          id: organisation._id.toString(),
          name: organisation.name,
          description: organisation.description,
          logoUrl: organisation.logoUrl,
          logoColor: organisation.logoColor,
          website: organisation.website,
          owner: organisation.ownerId,
          createdAt: organisation.createdAt,
          verificationStatus: organisation.verificationStatus,
        }));

        return reply.status(200).send({
          success: true,
          data,
        });
      } catch (error) {
        handleDbError(error, request, reply);
      }
    },
  );

  app.post(
    '/admin/organisations/:organisationId/verify',
    {
      preHandler: authenticateOrganizer,
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {

        const organizer = request.organizer; 
        if (organizer.role !== 'SUPERADMIN') {
          logger.warn('Unauthorized access attempt', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 403,
            organizerId: organizer.id,
          });

          return reply.status(403).send({
            success: false,
            error: 'Forbidden',
            message: 'You do not have permission to perform this action.',
          });
        }

        const parsedParams = organisationParamsSchema.safeParse(request.params);

        if (!parsedParams.success) {
          logger.warn('validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            error: parsedParams.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'validation failed',
            message: parsedParams.error.flatten(),
          });
        }

        const parsedBody = verifyOrganisationSchema.safeParse(request.body);

        if (!parsedBody.success) {
          logger.warn('validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            error: parsedBody.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'validation failed',
            message: parsedBody.error.flatten(),
          });
        }

        const organisation = await Organisation.findById(
          parsedParams.data.organisationId,
        );

        if (!organisation) {
          return reply.status(404).send({
            success: false,
            error: 'Organisation not found',
          });
        }

        organisation.verificationStatus = parsedBody.data.decision
        await organisation.save();

        return reply.status(200).send({
          success: true,
          message: `Organisation ${parsedBody.data.decision.toLowerCase()}d successfully`,
          data: {
            id: organisation._id.toString(),
            name: organisation.name,
            ownerUserId: organisation.ownerId.toString(),
            logoColor: organisation.logoColor,
            roleLabels: organisation.roleLabels,
            capabilities: organisation.capabilities,
            memberCount: organisation.members.length,
            eventCount: organisation.events.length,
            description: organisation.description,
          },
        });
      } catch (error) {
        handleDbError(error, request, reply);
      }
    },
  );

  app.post(
    '/:organisationId/join-requests/:requestId/decision',
    {
      preHandler: authenticateOrganizer,
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsedParams = organisationJoinRequestParamsSchema.safeParse(
          request.params,
        );

        if (!parsedParams.success) {
          logger.warn('validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            error: parsedParams.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'validation failed',
            message: parsedParams.error.flatten(),
          });
        }

        const parsedBody = organisationJoinRequestDecisionSchema.safeParse(
          request.body,
        );

        if (!parsedBody.success) {
          logger.warn('validation failed', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 400,
            error: parsedBody.error.flatten(),
          });

          return reply.status(400).send({
            success: false,
            error: 'validation failed',
            message: parsedBody.error.flatten(),
          });
        }

        const organizerId = request.organizer.id;

        const organisation = await Organisation.findById(
          parsedParams.data.organisationId,
        );

        if (!organisation) {
          return reply.status(404).send({
            success: false,
            error: 'Organisation not found',
          });
        }

        const isOwner = organisation.ownerId.toString() === organizerId;

        const isMember = organisation.members.some(
          (member) =>
            member.organizerId.toString() === organizerId &&
            ['OWNER', 'CO_OWNER', 'SUPER_ADMIN', 'ADMIN'].includes(member.role),
        );

        if (!isOwner && !isMember) {
          logger.warn('Unauthorized organisation join request decision', {
            method: request.method,
            route: request.routeOptions.url,
            statusCode: 403,
            organizerId,
          });

          return reply.status(403).send({
            success: false,
            message: 'You do not have permission to perform this action.',
          });
        }

        const joinRequest = await OrganisationJoinRequest.findOne({
          _id: parsedParams.data.requestId,
          organisationId: organisation._id,
        });

        if (!joinRequest) {
          return reply.status(404).send({
            success: false,
            error: 'Join request not found',
          });
        }

        if (joinRequest.status !== 'PENDING') {
          return reply.status(409).send({
            success: false,
            message: 'This join request has already been processed',
          });
        }

        if (parsedBody.data.decision === 'APPROVE') {
          const alreadyMember = organisation.members.some(
            (member) =>
              member.organizerId.toString() === joinRequest.organizerId.toString(),
          );

          if (!alreadyMember) {
            organisation.members.push({
              organizerId: joinRequest.organizerId,
              role: joinRequest.requestedRole,
              createdAt: new Date(),
              assignedBy: new mongoose.Types.ObjectId(organizerId),
            });

            await organisation.save();
          }

          joinRequest.status = 'APPROVED';
        } else {
          joinRequest.status = 'REJECTED';
        }

        joinRequest.reviewedBy = new mongoose.Types.ObjectId(organizerId);
        joinRequest.reviewedAt = new Date();

        await joinRequest.save();

        return reply.status(200).send({
          success: true,
          message: `Join request ${parsedBody.data.decision.toLowerCase()}d successfully`,
          data: joinRequest,
        });
      } catch (error) {
        handleDbError(error, request, reply);
      }
    },
  );
}
