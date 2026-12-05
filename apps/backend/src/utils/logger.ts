import winston from 'winston';

const { combine, timestamp, errors, json, colorize, simple } = winston.format;
const isProd = process.env.NODE_ENV === 'production';

export const logger = winston.createLogger({
  level: isProd ? 'info' : 'debug',
  silent: process.env.NODE_ENV === 'test',
  format: combine(timestamp(), errors({ stack: true }), json()),
  defaultMeta: { service: 'devcard-api' },
  // stdout only: let the host or container collect and rotate logs
  transports: [
    new winston.transports.Console({
      format: isProd ? undefined : combine(colorize(), simple()),
    }),
  ],
});