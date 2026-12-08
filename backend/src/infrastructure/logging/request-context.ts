import { AsyncLocalStorage } from 'node:async_hooks';

type RequestContext = { requestId: string };

const storage = new AsyncLocalStorage<RequestContext>();

export const runWithRequestId = <T>(requestId: string, callback: () => T): T =>
  storage.run({ requestId }, callback);

export const currentRequestId = (): string | undefined =>
  storage.getStore()?.requestId;
