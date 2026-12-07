import type { CardBrand } from '../card';

type Props = { brand: CardBrand; active?: boolean };

const LABELS: Record<CardBrand, string> = {
  VISA: 'Visa',
  MASTERCARD: 'Mastercard',
};

export function CardBrandLogo({ brand, active = true }: Props) {
  return (
    <svg
      className={`card-logo${active ? '' : ' card-logo--muted'}`}
      viewBox="0 0 48 30"
      width="48"
      height="30"
      role="img"
      aria-label={LABELS[brand]}
    >
      <rect width="48" height="30" rx="4" fill="#fff" stroke="#c9d1da" />
      {brand === 'VISA' ? (
        <text
          x="24"
          y="20"
          textAnchor="middle"
          fontSize="13"
          fontWeight="800"
          fontStyle="italic"
          fontFamily="Arial, sans-serif"
          fill="#1a1f71"
        >
          VISA
        </text>
      ) : (
        <>
          <circle cx="19.5" cy="15" r="8" fill="#eb001b" />
          <circle cx="28.5" cy="15" r="8" fill="#f79e1b" />
          <path d="M24 8.4a8 8 0 0 1 0 13.2a8 8 0 0 1 0-13.2z" fill="#ff5f00" />
        </>
      )}
    </svg>
  );
}
