import pino from 'pino';

export function createLogger(name: string) {
  const isDev = process.env.NODE_ENV !== 'production';
  
  return pino({
    name,
    level: isDev ? 'debug' : 'info',
    transport: isDev ? {
      target: 'pino-pretty',
      options: {
        colorize: true,
        translateTime: 'HH:MM:ss Z',
        ignore: 'pid,hostname',
      },
    } : undefined,
  });
}
