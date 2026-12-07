import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './infrastructure/adapters/http/configure-app';
import { loadConfig } from './infrastructure/config/app-config';
import { loadEnvFile } from './infrastructure/config/load-env-file';

async function bootstrap() {
  loadEnvFile('.env');
  const config = loadConfig(process.env);
  const app = await NestFactory.create(AppModule.register(config));
  configureApp(app, config);
  await app.listen(config.port);
}
void bootstrap();
