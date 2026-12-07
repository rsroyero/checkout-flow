import { NestFactory } from '@nestjs/core';
import { existsSync } from 'node:fs';
import { AppModule } from './app.module';
import { configureApp } from './infrastructure/adapters/http/configure-app';
import { APP_CONFIG, AppConfig } from './infrastructure/config/app-config';

async function bootstrap() {
  if (existsSync('.env')) {
    process.loadEnvFile('.env');
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('In-memory persistence must not run in production');
  }
  const app = await NestFactory.create(AppModule);
  const config = app.get<AppConfig>(APP_CONFIG);
  configureApp(app, config);
  await app.listen(config.port);
}
void bootstrap();
