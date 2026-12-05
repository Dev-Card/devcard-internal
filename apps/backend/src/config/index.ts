import dotenv from 'dotenv';
import { logger } from '../utils/logger';

dotenv.config();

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

  const requiredEnv = [
    nodeEnvironment, port, mongoUrl, jwtSecret, accessTokenExpiry,
    databaseName, organizerGoogleClientId,
    organizerGoogleClientSecret, googleRedirectUri,
    organizerGithubClientId, organizerGithubClientSecret,
    githubRedirectUri, publicAppUrl,
  ];

  if (requiredEnv.some((value) => !value)) {
    logger.error('Environment variable missing');
    throw new Error('Environment variable is missing');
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
    !smtpHost  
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
  };
}

const config = loadConfig();

export default config;