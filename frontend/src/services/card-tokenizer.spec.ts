/** @jest-environment node */
import { CardTokenizationError, createCardTokenizer } from './card-tokenizer';

const card = {
  number: '4242424242424242',
  cvc: '123',
  expMonth: '12',
  expYear: '29',
  cardHolder: 'Ana Gomez',
};

describe('createCardTokenizer', () => {
  const fetchFn = jest.fn<Promise<Response>, Parameters<typeof fetch>>();
  const tokenizer = createCardTokenizer(
    'https://gateway.test/v1',
    'pub_test',
    fetchFn,
  );

  beforeEach(() => fetchFn.mockReset());

  it('sends the card to the payment provider with the public key and returns the token', async () => {
    fetchFn.mockResolvedValue(
      new Response(
        JSON.stringify({
          data: { id: 'tok_1', brand: 'VISA', last_four: '4242' },
        }),
      ),
    );

    await expect(tokenizer.tokenize(card)).resolves.toEqual({
      token: 'tok_1',
      brand: 'VISA',
      lastFour: '4242',
    });
    expect(fetchFn).toHaveBeenCalledWith(
      'https://gateway.test/v1/tokens/cards',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer pub_test',
        },
        body: JSON.stringify({
          number: '4242424242424242',
          cvc: '123',
          exp_month: '12',
          exp_year: '29',
          card_holder: 'Ana Gomez',
        }),
      },
    );
  });

  it('throws CardTokenizationError when the provider rejects the card', async () => {
    fetchFn.mockResolvedValue(new Response('{}', { status: 422 }));

    await expect(tokenizer.tokenize(card)).rejects.toBeInstanceOf(
      CardTokenizationError,
    );
  });

  it('uses the global fetch by default', async () => {
    const globalFetch = jest.fn(() =>
      Promise.resolve(new Response('{}', { status: 422 })),
    );
    Object.defineProperty(globalThis, 'fetch', {
      value: globalFetch,
      configurable: true,
    });

    await expect(
      createCardTokenizer('https://g.test', 'pub').tokenize(card),
    ).rejects.toThrow(
      'La pasarela de pagos no aceptó los datos de la tarjeta.',
    );
    expect(globalFetch).toHaveBeenCalledTimes(1);
  });
});
