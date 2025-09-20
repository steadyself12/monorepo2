import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import helmet from 'helmet';
import * as cors from 'cors';
import { createLogger } from '@steadyself/common';

async function bootstrap() {
  const logger = createLogger('conversations');
  const app = await NestFactory.create(AppModule, {
    logger: logger as any,
  });

  // Security middleware
  app.use(helmet());
  
  // CORS configuration for Expo
  app.use(cors({
    origin: [
      /^http:\/\/localhost:\d+$/,
      /^https:\/\/localhost:\d+$/,
      /^https:\/\/.*\.expo\.dev$/,
    ],
    credentials: true,
  }));

  const port = process.env.PORT || 3004;
  await app.listen(port);
  logger.info(`Conversations service running on port ${port}`);
}
bootstrap();
