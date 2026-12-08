import { INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppConfig } from '../../config/app-config';
import { HttpErrorFilter } from './http-error.filter';
import { requestLogging } from './request-logging.middleware';

export const configureApp = (
  app: INestApplication,
  config: AppConfig,
): void => {
  app.use(requestLogging);
  app.use(helmet());
  app.enableCors({ origin: config.corsOrigin });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new HttpErrorFilter());

  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('checkout-flow API')
      .setDescription('Compra de un producto pagando con tarjeta de crédito')
      .setVersion('1.0')
      .build(),
  );
  SwaggerModule.setup('docs', app, document);
};
