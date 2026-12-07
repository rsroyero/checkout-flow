import { existsSync } from 'node:fs';

export const loadEnvFile = (path: string): void => {
  if (existsSync(path)) {
    process.loadEnvFile(path);
  }
};
