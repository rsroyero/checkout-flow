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

type HttpHandler = Handler<APIGatewayProxyEventV2, APIGatewayProxyResultV2>;

let server: Promise<HttpHandler> | undefined;

const bootstrap = async (): Promise<HttpHandler> => {
  const config = loadConfig(process.env);
  const expressApp = express();
  const app = await NestFactory.create(
    AppModule.register(config),
    new ExpressAdapter(expressApp),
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
  return proxy(event, context, () => undefined);
};
