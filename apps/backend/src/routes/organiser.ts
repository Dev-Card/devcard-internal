import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { loginSchema, oauthCallbackSchema, registerSchema, resendVerificationSchema, verifyEmailSchema,securityPinSchema } from '../validations/organiser.validation';
import { handleDbError } from '../utils/error.util';
import { comparePassword, comparePin, hashPassword, hashPin } from '../utils/encryption';
import { logger } from '../utils/logger';
import { Organizer } from '../models/organiser.model';
import crypto from 'crypto'
import bcrypt from 'bcryptjs';
import config from '../config';
import { sendVerificationEmail } from '../services/emailService';
import { authenticateOrganizer } from '../utils/authenticateOrganizer';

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
        type: organizer.type,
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
      type: organizer.type,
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



