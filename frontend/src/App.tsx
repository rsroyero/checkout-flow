import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from './app/hooks';
import { CatalogPage } from './features/catalog/CatalogPage';
import { loadCatalog } from './features/catalog/catalog.slice';
import {
  checkoutReset,
  checkoutStarted,
  resumeCheckout,
  selectCheckout,
} from './features/checkout/checkout.slice';
import { PaymentModal } from './features/checkout/PaymentModal';
import { PaymentResult } from './features/checkout/PaymentResult';
import { SummarySheet } from './features/checkout/SummarySheet';
import './features/checkout/checkout.css';

export default function App() {
  const dispatch = useAppDispatch();
  const { step } = useAppSelector(selectCheckout);

  useEffect(() => {
    void dispatch(loadCatalog());
    void dispatch(resumeCheckout());
  }, [dispatch]);

  const backToStore = () => {
    dispatch(checkoutReset());
    void dispatch(loadCatalog());
  };

  return (
    <>
      <header className="masthead">
        <p className="masthead__brand">Raul&apos;s Technology Shop</p>
        <p className="masthead__tagline">
          Equipo para tu escritorio, con envío a todo el país.
        </p>
      </header>
      <main className="page">
        {step === 'result' ? (
          <PaymentResult onBackToStore={backToStore} />
        ) : (
          <CatalogPage
            onBuy={(productId, quantity) =>
              dispatch(checkoutStarted({ productId, quantity }))
            }
          />
        )}
      </main>
      {step === 'details' && <PaymentModal />}
      {(step === 'summary' || step === 'processing') && <SummarySheet />}
    </>
  );
}
