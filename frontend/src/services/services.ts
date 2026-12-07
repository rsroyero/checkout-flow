import type { ApiClient } from './api-client';
import type { CardTokenizer } from './card-tokenizer';

export type Services = {
  api: ApiClient;
  cardTokenizer: CardTokenizer;
  delay(milliseconds: number): Promise<void>;
};

export const delay = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));
