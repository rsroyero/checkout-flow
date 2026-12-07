import { createJsonStorage } from './json-storage';

describe('createJsonStorage', () => {
  beforeEach(() => localStorage.clear());

  it('saves and loads a value as JSON', () => {
    const storage = createJsonStorage<{ step: string }>('key', localStorage);

    storage.save({ step: 'summary' });

    expect(localStorage.getItem('key')).toBe('{"step":"summary"}');
    expect(storage.load()).toEqual({ step: 'summary' });
  });

  it('loads null when nothing was saved', () => {
    expect(createJsonStorage('key', localStorage).load()).toBeNull();
  });

  it('loads null when the saved value is not valid JSON', () => {
    localStorage.setItem('key', '{broken');

    expect(createJsonStorage('key', localStorage).load()).toBeNull();
  });
});
