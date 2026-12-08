import serverlessExpress from '@codegenie/serverless-express';
import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyResultV2,
  Context,
  Handler,
} from 'aws-lambda';
import express from 'express';
import { AppModule } from './app.module';
import { configureApp } from './infrastructure/adapters/http/configure-app';
import { loadConfig } from './infrastructure/config/app-config';
import { runWithRequestId } from './infrastructure/logging/request-context';
import { TraceLogger } from './infrastructure/logging/trace-logger';

type HttpHandler = Handler<APIGatewayProxyEventV2, APIGatewayProxyResultV2>;

let server: Promise<HttpHandler> | undefined;

const bootstrap = async (): Promise<HttpHandler> => {
  const config = loadConfig(process.env);
  const expressApp = express();
  const app = await NestFactory.create(
    AppModule.register(config),
    new ExpressAdapter(expressApp),
    { logger: new TraceLogger() },
  );
  configureApp(app, config);
  await app.init();
  return serverlessExpress({ app: expressApp });
};

export const handler = async (
  event: APIGatewayProxyEventV2,
  context: Context,
): Promise<APIGatewayProxyResultV2 | void> => {
  server ??= bootstrap();
  const proxy = await server;
  return runWithRequestId(context.awsRequestId, () =>
    proxy(event, context, () => undefined),
  );
};
