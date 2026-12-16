import dotenv from 'dotenv';
import { logger } from '../utils/logger';

// dotenv.config();

interface Config {
  nodeEnvironment: string;
  port: number;
  mongoUrl: string;
  jwtSecret: string;
  accessTokenExpiry: string;
  databaseName: string;

  organizerGoogleClientId: string;
  organizerGoogleClientSecret: string;
  googleRedirectUri: string;
  organizerGithubClientId: string;
  organizerGithubClientSecret: string;
  githubRedirectUri: string;
  publicAppUrl: string;
  backend_url: string
  smtp_host: string; 
  smtp_port: number
  smtp_user:string; 
  smtp_password:string; 
  smtp_from:string; 
  qr_encryption_key: string;
  manifestSecret: string; 
}

function loadConfig(): Config {
  const nodeEnvironment = process.env.NODE_ENV;
  const port = process.env.PORT;
  const mongoUrl = process.env.MONGO_DB_URL;
  const jwtSecret = process.env.JWT_SECRET;
  const accessTokenExpiry = process.env.ACCESS_TOKEN_EXPIRY;
  const databaseName = process.env.DATABASE_NAME;

  const organizerGoogleClientId = process.env.ORGANIZER_GOOGLE_CLIENT_ID;
  const organizerGoogleClientSecret = process.env.ORGANIZER_GOOGLE_CLIENT_SECRET;
  const googleRedirectUri = process.env.ORGANIZER_GOOGLE_REDIRECT_URI;

  const organizerGithubClientId = process.env.ORGANIZER_GITHUB_CLIENT_ID;
  const organizerGithubClientSecret = process.env.ORGANIZER_GITHUB_CLIENT_SECRET;
  const githubRedirectUri = process.env.ORGANIZER_GITHUB_REDIRECT_URI;

  const publicAppUrl = process.env.PUBLIC_APP_URL;
  const backend_url = process.env.BACKEND_URL;

  const smtpHost = process.env.SMTP_HOST;
  const smtpPort = process.env.SMTP_PORT;
  const smtpUser = process.env.SMTP_USER;
  const smtpPassword = process.env.SMTP_PASSWORD;
  const smtpFrom = process.env.SMTP_FROM;
  const qr_encryption_key = process.env.QR_ENCRYPTION_KEY
  const manifestSecret = process.env.MANIFEST_SIGNING_SECRET

  const requiredEnv = [
    ['NODE_ENV', nodeEnvironment],
    ['PORT', port],
    ['MONGO_DB_URL', mongoUrl],
    ['JWT_SECRET', jwtSecret],
    ['ACCESS_TOKEN_EXPIRY', accessTokenExpiry],
    ['DATABASE_NAME', databaseName],
    ['ORGANIZER_GOOGLE_CLIENT_ID', organizerGoogleClientId],
    ['ORGANIZER_GOOGLE_CLIENT_SECRET', organizerGoogleClientSecret],
    ['ORGANIZER_GOOGLE_REDIRECT_URI', googleRedirectUri],
    ['ORGANIZER_GITHUB_CLIENT_ID', organizerGithubClientId],
    ['ORGANIZER_GITHUB_CLIENT_SECRET', organizerGithubClientSecret],
    ['ORGANIZER_GITHUB_REDIRECT_URI', githubRedirectUri],
    ['PUBLIC_APP_URL', publicAppUrl],
    ['BACKEND_URL', backend_url],
    ['SMTP_HOST', smtpHost],
    ['SMTP_PORT', smtpPort],
    ['SMTP_USER', smtpUser],
    ['SMTP_PASSWORD', smtpPassword],
    ['SMTP_FROM', smtpFrom],
    ['MANIFEST_SIGNING_SECRET', manifestSecret],
  ] as const;

  const missingEnv = requiredEnv
    .filter(([, value]) => !value)
    .map(([key]) => key);

  if (missingEnv.length > 0) {
    logger.error( 'Environment variables missing');
    throw new Error(`Missing environment variables: ${missingEnv.join(', ')}`);
  }
  const numericEnv = [port, smtpPort];

  if (numericEnv.some((value) => Number.isNaN(Number(value)))) {
    logger.error('Invalid numeric environment variable');
    throw new Error('Invalid numeric environment variable');
  }

  if (
    !nodeEnvironment ||
    !port ||
    !mongoUrl ||
    !jwtSecret ||
    !accessTokenExpiry ||
    !databaseName ||
    !organizerGoogleClientId ||
    !organizerGoogleClientSecret ||
    !googleRedirectUri ||
    !organizerGithubClientId ||
    !organizerGithubClientSecret ||
    !githubRedirectUri ||
    !publicAppUrl ||
    !backend_url ||
    !smtpFrom || 
    !smtpPort || 
    !smtpPassword || 
    !smtpUser || 
    !smtpHost  ||
    !qr_encryption_key ||
    !manifestSecret
  ) {
    throw new Error('Environment variable is missing');
  }

  return {
    nodeEnvironment,
    port: Number(port),
    mongoUrl,
    jwtSecret,
    accessTokenExpiry,
    databaseName,
    organizerGoogleClientId,
    organizerGoogleClientSecret,
    googleRedirectUri,
    organizerGithubClientId,
    organizerGithubClientSecret,
    githubRedirectUri,
    publicAppUrl,
    backend_url, 
    smtp_host:smtpHost, 
    smtp_user:smtpUser, 
    smtp_port: Number(smtpPort), 
    smtp_password: smtpPassword, 
    smtp_from: smtpFrom, 
    qr_encryption_key,
    manifestSecret
  };
}

const config = loadConfig();

export default config;