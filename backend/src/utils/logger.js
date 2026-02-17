import winston from 'winston';

const { combine, timestamp, printf, colorize } = winston.format;

const logFormat = printf(({ level, message, timestamp, context }) => {
  const ctx = context ? `[${context}]` : '';
  return `${timestamp} ${level} ${ctx} ${message}`;
});

export function createLogger(context = 'App') {
  const logger = winston.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    format: combine(
      timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
      logFormat
    ),
    defaultMeta: { context },
    transports: [
      new winston.transports.Console({
        format: combine(
          colorize(),
          timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
          logFormat
        )
      })
    ]
  });

  return {
    info: (message, ...args) => logger.info(formatMessage(message, args)),
    error: (message, ...args) => logger.error(formatMessage(message, args)),
    warn: (message, ...args) => logger.warn(formatMessage(message, args)),
    debug: (message, ...args) => logger.debug(formatMessage(message, args))
  };
}

function formatMessage(message, args) {
  if (args.length === 0) return message;
  const extra = args.map(arg =>
    typeof arg === 'object' ? JSON.stringify(arg, null, 2) : arg
  ).join(' ');
  return `${message} ${extra}`;
}

export default createLogger;
