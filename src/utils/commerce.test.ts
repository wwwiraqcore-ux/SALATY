import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCartTotals,
  evaluatePromoCode,
  filterAndSortProducts,
  formatCardExpiry,
  formatCardNumber,
  formatCurrency,
  formatNoteForGoogleKeep,
  FREE_SHIPPING_THRESHOLD,
  isValidLuhn,
  STANDARD_SHIPPING_FEE,
  validateCardForm,
  validateShippingDetails,
} from './commerce';
import {
  canSpinRouletteToday,
  computeTryAgainSpinAngle,
  getRouletteDayKey,
  getSegmentAtPointer,
  getTimeUntilNextRouletteSpin,
  ROULETTE_SEGMENTS,
} from './roulette';
import type { Product } from '../types/commerce';

const sampleProducts: Product[] = [
  {
    id: 'p1',
    title: 'سماعة أثير اللاسلكية',
    brand: 'أثير',
    category: 'electronics',
    price: 375_000,
    stock: 10,
    imageUrl: '',
    description: 'عزل ضوضاء احترافي',
    specs: [],
    variants: ['أسود'],
    rating: 4.9,
    reviewCount: 40,
    featured: true,
    sellerUid: 'u1',
    sellerName: 'IQ Core',
    sku: 'IQ-101',
  },
  {
    id: 'p2',
    title: 'آلة إسبريسو نورد',
    brand: 'نورد',
    category: 'coffee',
    price: 180_000,
    stock: 5,
    imageUrl: '',
    description: 'تحضير القهوة المختصة',
    specs: [],
    variants: ['أسود مطفي'],
    rating: 4.6,
    reviewCount: 18,
    featured: false,
    sellerUid: 'u1',
    sellerName: 'IQ Core',
    sku: 'IQ-202',
  },
];

test('formatCurrency displays clean Iraqi Dinar amounts in Arabic and English', () => {
  assert.equal(formatCurrency(375_000, 'ar'), '375,000 د.ع');
  assert.equal(formatCurrency(375_000, 'en'), '375,000 IQD');
  assert.equal(formatCurrency(12_499.7, 'ar'), '12,500 د.ع');
});

test('cart totals apply free shipping above IQD threshold and add fee below', () => {
  const smallCart = calculateCartTotals([{ price: 120_000, quantity: 1 }]);
  assert.equal(smallCart.subtotal, 120_000);
  assert.equal(smallCart.shippingFee, STANDARD_SHIPPING_FEE);
  assert.equal(smallCart.remainingForFreeShipping, FREE_SHIPPING_THRESHOLD - 120_000);
  assert.equal(smallCart.total, 130_000);

  const largeCart = calculateCartTotals([{ price: 250_000, quantity: 1 }]);
  assert.equal(largeCart.shippingFee, 0);
  assert.equal(largeCart.remainingForFreeShipping, 0);
  assert.equal(largeCart.total, 250_000);
});

test('promo codes evaluate IQD thresholds and discounts accurately', () => {
  const validTen = evaluatePromoCode('salaty10', 100_000);
  assert.equal(validTen.valid, true);
  assert.equal(validTen.discount, 10_000);

  const tooLowVip = evaluatePromoCode('VIP20', 150_000);
  assert.equal(tooLowVip.valid, false);
  assert.equal(tooLowVip.discount, 0);

  const cartWithPromo = calculateCartTotals([{ price: 300_000, quantity: 1 }], 'VIP20');
  assert.equal(cartWithPromo.discount, 60_000);
  assert.equal(cartWithPromo.total, 240_000);
});

test('Luhn and card form validation catch invalid numbers and expired dates', () => {
  assert.equal(isValidLuhn('4242 4242 4242 4242'), true);
  assert.equal(isValidLuhn('4242 4242 4242 4241'), false);
  assert.equal(formatCardNumber('4242424242424242'), '4242 4242 4242 4242');
  assert.equal(formatCardExpiry('0928'), '09/28');

  const invalid = validateCardForm(
    { cardholder: 'علي', number: '4242 4242 4242 4241', expiry: '01/20', cvv: '12' },
    new Date(2026, 11, 27),
  );
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.number);
  assert.ok(invalid.errors.expiry);
  assert.ok(invalid.errors.cvv);

  const valid = validateCardForm(
    { cardholder: 'علي حسن', number: '4242 4242 4242 4242', expiry: '09/29', cvv: '456' },
    new Date(2026, 11, 27),
  );
  assert.equal(valid.valid, true);
  assert.equal(valid.last4, '4242');
});

test('shipping validation enforces required contact and address fields', () => {
  const bad = validateShippingDetails({ fullName: 'أ', phone: '123', city: '', address: 'قصير' });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.fullName && bad.errors.phone && bad.errors.city && bad.errors.address);

  const good = validateShippingDetails({
    fullName: 'سارة محمد',
    phone: '+9647701234567',
    city: 'بغداد',
    address: 'المنصور، شارع الأميرات، بناية 12',
  });
  assert.equal(good.valid, true);
});

test('product filtering and sorting order items deterministically', () => {
  const coffeeOnly = filterAndSortProducts(sampleProducts, {
    category: 'coffee',
    searchQuery: '',
    sortBy: 'featured',
  });
  assert.equal(coffeeOnly.length, 1);
  assert.equal(coffeeOnly[0].id, 'p2');

  const byPriceAsc = filterAndSortProducts(sampleProducts, {
    category: 'all',
    searchQuery: '',
    sortBy: 'price-asc',
  });
  assert.deepEqual(
    byPriceAsc.map((p) => p.id),
    ['p2', 'p1'],
  );
});

test('formatNoteForGoogleKeep renders clean text and checklist items', () => {
  const formatted = formatNoteForGoogleKeep({
    title: 'قائمة طلبات الأسبوع',
    body: 'مراجعة المخزون قبل الشحن',
    checklist: [
      { id: '1', text: 'تأكيد طلب الساعة', checked: true },
      { id: '2', text: 'تجهيز علب التغليف', checked: false },
    ],
  });
  assert.equal(
    formatted,
    'قائمة طلبات الأسبوع\n\nمراجعة المخزون قبل الشحن\n\n[x] تأكيد طلب الساعة\n[ ] تجهيز علب التغليف',
  );
});

test('roulette wheel contains all requested prizes and always lands on Try Again', () => {
  const titles = ROULETTE_SEGMENTS.map((s) => s.labelAr);
  assert.ok(titles.includes('بلايستيشن 5'));
  assert.ok(titles.includes('لابتوب ألعاب'));
  assert.ok(titles.includes('ستيم ديك'));
  assert.ok(titles.includes('لينوفو ليجن'));
  assert.ok(ROULETTE_SEGMENTS.filter((s) => s.kind === 'tryAgain').length >= 4);

  let angle = 0;
  // Deterministic sweep across 200 simulated consecutive spins
  for (let i = 0; i < 200; i += 1) {
    const seed = ((i * 73 + 17) % 1000) / 1000;
    const res = computeTryAgainSpinAngle(angle, () => seed);
    assert.ok(res.targetRotationDeg > angle + 360 * 5, 'must spin at least 5 full turns forward');
    const landed = getSegmentAtPointer(res.targetRotationDeg);
    assert.equal(landed.kind, 'tryAgain', `spin ${i} must land on Try Again, got ${landed.labelEn}`);
    assert.equal(landed.id, res.targetSegment.id);
    angle = res.targetRotationDeg;
  }
});

test('roulette daily limit locks after one spin per day and unlocks the next day', () => {
  const dayOneMorning = new Date(2026, 11, 28, 9, 30, 0).getTime();
  const dayOneNight = new Date(2026, 11, 28, 23, 55, 10).getTime();
  const dayTwoMorning = new Date(2026, 11, 29, 0, 5, 0).getTime();

  const keyOne = getRouletteDayKey(dayOneMorning);
  assert.equal(keyOne, '2026-12-28');
  assert.equal(canSpinRouletteToday(null, dayOneMorning), true);
  assert.equal(canSpinRouletteToday(keyOne, dayOneMorning), false);
  assert.equal(canSpinRouletteToday(keyOne, dayOneNight), false);
  assert.equal(canSpinRouletteToday(keyOne, dayTwoMorning), true);

  const remaining = getTimeUntilNextRouletteSpin(dayOneNight);
  assert.equal(remaining.hours, 0);
  assert.equal(remaining.minutes, 4);
  assert.equal(remaining.seconds, 50);
  assert.equal(remaining.formatted, '00:04:50');
});

