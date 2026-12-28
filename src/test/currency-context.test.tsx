import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ShopProvider, useShop } from '@/lib/shop-context';

const { fetchCurrencyRateMock } = vi.hoisted(() => ({ fetchCurrencyRateMock: vi.fn() }));
vi.mock('@/lib/account-context', () => ({ useAccount: () => ({ account: null, ready: true }) }));
vi.mock('@/lib/currency-api', () => ({ fetchCurrencyRate: fetchCurrencyRateMock }));
vi.mock('@/lib/cart-api', () => ({
  fetchCart: vi.fn(), addToDbCart: vi.fn(), updateDbCartItem: vi.fn(), removeDbCartItem: vi.fn(),
}));

function CurrencyProbe() {
  const { currency, setCurrency, formatPrice } = useShop();
  return <div>
    <output>{currency}</output>
    <output>{formatPrice(20)}</output>
    <button onClick={() => setCurrency(currency === 'USD' ? 'ETB' : 'USD')}>toggle</button>
  </div>;
}

describe('shared currency preference', () => {
  beforeEach(() => {
    localStorage.clear();
    fetchCurrencyRateMock.mockReset().mockResolvedValue({
      baseCurrency: 'USD', targetCurrency: 'ETB', exchangeRate: 150,
      source: 'ExchangeRate-API', lastUpdated: '2026-12-26T00:00:00.000Z', stale: false,
    });
  });
  afterEach(cleanup);

  it('loads ETB rate centrally and persists currency switching across provider mounts', async () => {
    localStorage.setItem('origin_currency', 'ETB');
    const page = render(<ShopProvider><CurrencyProbe /></ShopProvider>);
    await waitFor(() => expect(screen.getByText('ETB')).toBeInTheDocument());
    await waitFor(() => expect(screen.getByText(/3,000\.00/)).toBeInTheDocument());
    expect(fetchCurrencyRateMock).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'toggle' }));
    expect(screen.getByText('USD')).toBeInTheDocument();
    expect(localStorage.getItem('origin_currency')).toBe('USD');
    page.unmount();
    render(<ShopProvider><CurrencyProbe /></ShopProvider>);
    await waitFor(() => expect(screen.getByText('USD')).toBeInTheDocument());
  });
});
