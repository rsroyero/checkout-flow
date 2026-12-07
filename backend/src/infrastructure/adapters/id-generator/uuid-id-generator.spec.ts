import { UuidIdGenerator } from './uuid-id-generator';

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('UuidIdGenerator', () => {
  describe('generate', () => {
    it('returns a random UUID v4', () => {
      expect(new UuidIdGenerator().generate()).toMatch(UUID_V4);
    });

    it('returns a different id on each call', () => {
      const generator = new UuidIdGenerator();

      expect(generator.generate()).not.toBe(generator.generate());
    });
  });
});
