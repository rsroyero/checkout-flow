import type { CardBrand } from '../shared/card';

export type CardInput = {
  number: string;
  cvc: string;
  expMonth: string;
  expYear: string;
  cardHolder: string;
};

export type TokenizedCard = {
  token: string;
  brand: CardBrand;
  lastFour: string;
};

export type CardTokenizer = {
  tokenize(card: CardInput): Promise<TokenizedCard>;
};

export class CardTokenizationError extends Error {
  constructor() {
    super('La pasarela de pagos no aceptó los datos de la tarjeta.');
    this.name = 'CardTokenizationError';
  }
}

type TokenResponse = {
  data: { id: string; brand: CardBrand; last_four: string };
};

/** Sends the card data straight from the browser to the payment provider; the backend only receives the token. */
export const createCardTokenizer = (
  gatewayUrl: string,
  publicKey: string,
  fetchFn: typeof fetch = (input, init) => fetch(input, init),
): CardTokenizer => ({
  async tokenize(card) {
    const response = await fetchFn(`${gatewayUrl}/tokens/cards`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${publicKey}`,
      },
      body: JSON.stringify({
        number: card.number,
        cvc: card.cvc,
        exp_month: card.expMonth,
        exp_year: card.expYear,
        card_holder: card.cardHolder,
      }),
    });
    if (!response.ok) {
      throw new CardTokenizationError();
    }
    const { data } = (await response.json()) as TokenResponse;
    return { token: data.id, brand: data.brand, lastFour: data.last_four };
  },
});
