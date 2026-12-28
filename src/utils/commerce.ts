import {
  CardFormInput,
  CartItem,
  OrderStatus,
  Product,
  ProductCategory,
  ShippingDetails,
  StoreNote,
} from '../types/commerce';
import type { Language } from '../i18n/translations';

export const FREE_SHIPPING_THRESHOLD = 200_000;
export const STANDARD_SHIPPING_FEE = 10_000;

export const CATEGORY_LABELS: Record<ProductCategory | 'all', string> = {
  all: 'الكل',
  electronics: 'صوتيات وإلكترونيات',
  coffee: 'القهوة المختصة',
  watches: 'الساعات',
  leather: 'الجلديات',
  lighting: 'الإضاءة',
  home: 'المنزل',
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'قيد المراجعة',
  processing: 'جاري التجهيز',
  shipped: 'تم الشحن',
  completed: 'مكتمل',
  cancelled: 'ملغي',
};

export const ORDER_STATUS_STYLES: Record<OrderStatus, string> = {
  pending: 'text-[#b5387b] bg-[#fce7f6]',
  processing: 'text-[#262db0] bg-[#e6e8fc]',
  shipped: 'text-[#333bd5] bg-[#e6e8fc]',
  completed: 'text-[#262db0] bg-[#c5c9f5]',
  cancelled: 'text-[#B91C1C] bg-[#FEE2E2]',
};

const PROMO_RATES: Record<
  string,
  { type: 'percent' | 'fixed'; value: number; minSubtotal: number; labelAr: string; labelEn: string }
> = {
  SALATY10: {
    type: 'percent',
    value: 10,
    minSubtotal: 75_000,
    labelAr: 'خصم 10%',
    labelEn: '10% off',
  },
  VIP20: {
    type: 'percent',
    value: 20,
    minSubtotal: 250_000,
    labelAr: 'خصم 20% لكبار العملاء',
    labelEn: '20% VIP discount',
  },
  WELCOME15: {
    type: 'fixed',
    value: 15_000,
    minSubtotal: 100_000,
    labelAr: 'خصم ترحيبي 15,000 د.ع',
    labelEn: '15,000 IQD welcome discount',
  },
};

export function formatCurrency(amount: number, lang: Language = 'ar'): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const formatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
  }).format(safe);
  return lang === 'en' ? `${formatted} IQD` : `${formatted} د.ع`;
}

export function calculateSubtotal(items: Pick<CartItem, 'price' | 'quantity'>[]): number {
  const total = items.reduce(
    (sum, item) => sum + Math.max(0, item.price) * Math.max(0, item.quantity),
    0,
  );
  return Math.round(total);
}

export function evaluatePromoCode(
  rawCode: string,
  subtotal: number,
  lang: Language = 'ar',
): { valid: boolean; code: string; discount: number; message: string } {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return { valid: false, code: '', discount: 0, message: '' };
  }
  const rule = PROMO_RATES[code];
  if (!rule) {
    return {
      valid: false,
      code: '',
      discount: 0,
      message:
        lang === 'en'
          ? 'Invalid promo code. Try SALATY10 or VIP20.'
          : 'كود الخصم غير صالح. جرّب SALATY10 أو VIP20.',
    };
  }
  if (subtotal < rule.minSubtotal) {
    return {
      valid: false,
      code: '',
      discount: 0,
      message:
        lang === 'en'
          ? `This code requires a minimum order of ${formatCurrency(rule.minSubtotal, 'en')}.`
          : `هذا الكود يتطلب حداً أدنى للطلب بقيمة ${formatCurrency(rule.minSubtotal, 'ar')}.`,
    };
  }
  const discount =
    rule.type === 'percent'
      ? Math.round(subtotal * (rule.value / 100))
      : Math.min(rule.value, subtotal);

  return {
    valid: true,
    code,
    discount,
    message:
      lang === 'en'
        ? `Applied ${rule.labelEn} (${formatCurrency(discount, 'en')})`
        : `تم تطبيق ${rule.labelAr} (${formatCurrency(discount, 'ar')})`,
  };
}

export function calculateCartTotals(
  items: Pick<CartItem, 'price' | 'quantity'>[],
  rawPromoCode = '',
  lang: Language = 'ar',
): {
  itemCount: number;
  subtotal: number;
  discount: number;
  promoCode: string;
  promoMessage: string;
  promoValid: boolean;
  shippingFee: number;
  remainingForFreeShipping: number;
  total: number;
} {
  const itemCount = items.reduce((sum, item) => sum + Math.max(0, item.quantity), 0);
  const subtotal = calculateSubtotal(items);
  const promo = evaluatePromoCode(rawPromoCode, subtotal, lang);
  const discountedSubtotal = Math.max(0, Math.round(subtotal - promo.discount));
  const shippingFee =
    subtotal === 0 || discountedSubtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE;
  const remainingForFreeShipping =
    subtotal === 0
      ? FREE_SHIPPING_THRESHOLD
      : Math.max(0, Math.round(FREE_SHIPPING_THRESHOLD - discountedSubtotal));
  const total = Math.round(discountedSubtotal + shippingFee);

  return {
    itemCount,
    subtotal,
    discount: promo.discount,
    promoCode: promo.code,
    promoMessage: promo.message,
    promoValid: promo.valid,
    shippingFee,
    remainingForFreeShipping,
    total,
  };
}

export function filterAndSortProducts(
  products: Product[],
  options: {
    category: ProductCategory | 'all';
    searchQuery: string;
    sortBy: 'featured' | 'price-asc' | 'price-desc' | 'rating';
  },
): Product[] {
  const q = options.searchQuery.trim().toLowerCase();
  const filtered = products.filter((product) => {
    const matchesCategory = options.category === 'all' || product.category === options.category;
    if (!matchesCategory) return false;
    if (!q) return true;
    return (
      product.title.toLowerCase().includes(q) ||
      product.brand.toLowerCase().includes(q) ||
      product.description.toLowerCase().includes(q) ||
      product.sku.toLowerCase().includes(q) ||
      CATEGORY_LABELS[product.category].toLowerCase().includes(q)
    );
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    if (options.sortBy === 'price-asc') return a.price - b.price;
    if (options.sortBy === 'price-desc') return b.price - a.price;
    if (options.sortBy === 'rating') return b.rating - a.rating;
    if (a.featured !== b.featured) return a.featured ? -1 : 1;
    return b.reviewCount - a.reviewCount;
  });

  return sorted;
}

export function sanitizeCardDigits(value: string): string {
  return value.replace(/\D/g, '').slice(0, 19);
}

export function formatCardNumber(value: string): string {
  const digits = sanitizeCardDigits(value).slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

export function formatCardExpiry(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export function isValidLuhn(rawNumber: string): boolean {
  const digits = sanitizeCardDigits(rawNumber);
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

export function validateCardForm(
  card: CardFormInput,
  now: Date = new Date(),
): { valid: boolean; errors: Partial<Record<keyof CardFormInput, string>>; last4: string } {
  const errors: Partial<Record<keyof CardFormInput, string>> = {};
  const digits = sanitizeCardDigits(card.number);

  if (card.cardholder.trim().length < 3) {
    errors.cardholder = 'أدخل اسم حامل البطاقة كاملاً.';
  }
  if (!isValidLuhn(digits)) {
    errors.number = 'رقم البطاقة غير صحيح. تحقق من الأرقام.';
  }

  const expiryMatch = /^(\d{2})\/(\d{2})$/.exec(card.expiry.trim());
  if (!expiryMatch) {
    errors.expiry = 'استخدم الصيغة MM/YY.';
  } else {
    const month = Number(expiryMatch[1]);
    const year = 2000 + Number(expiryMatch[2]);
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    if (
      month < 1 ||
      month > 12 ||
      year < currentYear ||
      (year === currentYear && month < currentMonth)
    ) {
      errors.expiry = 'البطاقة منتهية الصلاحية أو التاريخ غير صحيح.';
    }
  }

  if (!/^\d{3,4}$/.test(card.cvv.trim())) {
    errors.cvv = 'رمز الأمان يتكون من 3 أو 4 أرقام.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    last4: digits.slice(-4),
  };
}

export function validateShippingDetails(
  shipping: ShippingDetails,
): { valid: boolean; errors: Partial<Record<keyof ShippingDetails, string>> } {
  const errors: Partial<Record<keyof ShippingDetails, string>> = {};
  if (shipping.fullName.trim().length < 3) {
    errors.fullName = 'أدخل الاسم الكامل للمستلم.';
  }
  const phoneDigits = shipping.phone.replace(/\D/g, '');
  if (phoneDigits.length < 8 || phoneDigits.length > 15) {
    errors.phone = 'أدخل رقم هاتف صحيح.';
  }
  if (shipping.city.trim().length < 2) {
    errors.city = 'اختر أو أدخل المحافظة أو المدينة.';
  }
  if (shipping.address.trim().length < 8) {
    errors.address = 'أدخل عنوان التوصيل التفصيلي (المنطقة، الشارع، أقرب نقطة دالة).';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function generateOrderNumber(seed = Date.now()): string {
  const tail = String(Math.abs(seed) % 1000000).padStart(6, '0');
  return `IQ-${tail}`;
}

export function formatNoteForGoogleKeep(
  note: Pick<StoreNote, 'title' | 'body' | 'checklist'>,
): string {
  const lines: string[] = [];
  if (note.title.trim()) {
    lines.push(note.title.trim());
    lines.push('');
  }
  if (note.body.trim()) {
    lines.push(note.body.trim());
    lines.push('');
  }
  if (note.checklist.length > 0) {
    for (const item of note.checklist) {
      lines.push(`${item.checked ? '[x]' : '[ ]'} ${item.text}`);
    }
  }
  return lines.join('\n').trim();
}
