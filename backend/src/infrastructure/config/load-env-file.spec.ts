import { loadEnvFile } from './load-env-file';

describe('loadEnvFile', () => {
  const loadEnv = jest
    .spyOn(process, 'loadEnvFile')
    .mockImplementation(() => undefined);

  beforeEach(() => loadEnv.mockClear());

  afterAll(() => loadEnv.mockRestore());

  it('loads the file when it exists', () => {
    loadEnvFile('package.json');

    expect(loadEnv).toHaveBeenCalledWith('package.json');
  });

  it('does nothing when the file does not exist', () => {
    loadEnvFile('missing.env');

    expect(loadEnv).not.toHaveBeenCalled();
  });
});
