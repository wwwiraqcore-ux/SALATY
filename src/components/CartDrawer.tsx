import { useEffect, useState } from 'react';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { CartItem } from '../types/commerce';
import {
  calculateCartTotals,
  formatCurrency,
  FREE_SHIPPING_THRESHOLD,
} from '../utils/commerce';
import { COPY, Language } from '../i18n/translations';
import { SafeImage } from './SafeImage';

interface CartDrawerProps {
  isOpen: boolean;
  lang: Language;
  items: CartItem[];
  promoCodeInput: string;
  onPromoChange: (code: string) => void;
  onClose: () => void;
  onUpdateQuantity: (productId: string, variant: string, delta: number) => void;
  onRemoveItem: (productId: string, variant: string) => void;
  onCheckout: () => void;
}

export function CartDrawer({
  isOpen,
  lang,
  items,
  promoCodeInput,
  onPromoChange,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onCheckout,
}: CartDrawerProps) {
  const t = COPY[lang];
  const [draftPromo, setDraftPromo] = useState(promoCodeInput);

  useEffect(() => {
    setDraftPromo(promoCodeInput);
  }, [promoCodeInput]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const totals = calculateCartTotals(items, promoCodeInput, lang);
  const shippingProgress = Math.min(
    100,
    Math.round(((totals.subtotal - totals.discount) / FREE_SHIPPING_THRESHOLD) * 100),
  );

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#06071b]/40 dark:bg-[#050d10]/60 backdrop-blur-md animate-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t.cartTitle}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full max-w-md h-full glass-modal ${
          lang === 'ar' ? 'rounded-r-3xl border-r' : 'rounded-l-3xl border-l'
        } flex flex-col overflow-hidden animate-drawer`}
      >
        <div className="px-6 py-5 border-b border-[#dcdef2]/60 dark:border-[#96c8e0]/14 flex items-center justify-between">
          <div className="flex items-baseline gap-2">
            <h2 className="font-display text-lg font-bold text-[#06071b] dark:text-[#e8f2f8]">
              {t.cartTitle}
            </h2>
            <span className="text-xs text-[#3e405e] dark:text-[#9bb5c4] tabular-nums">
              ({totals.itemCount})
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#3e405e] dark:text-[#9bb5c4] hover:bg-[#eef0fb] dark:hover:bg-[#0c181e] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {items.length > 0 ? (
          <div className="px-6 py-3.5 bg-white/35 dark:bg-[#0c181e]/45 border-b border-[#dcdef2]/60 dark:border-[#96c8e0]/12 space-y-2">
            <p className="text-xs text-[#282a45] dark:text-[#e8f2f8]">
              {totals.remainingForFreeShipping === 0
                ? t.freeShippingUnlocked
                : t.freeShippingRemaining(formatCurrency(totals.remainingForFreeShipping, lang))}
            </p>
            <div className="w-full h-1.5 rounded-full bg-[#dcdef2]/70 dark:bg-[#1d313b] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#333bd5] via-[#e788dd] to-[#dd5b9f] dark:from-[#96c8e0] dark:via-[#9950cb] dark:to-[#462888] transition-all duration-300"
                style={{ width: `${Math.max(4, shippingProgress)}%` }}
              />
            </div>
          </div>
        ) : null}

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16 gap-3">
              <ShoppingBag className="w-10 h-10 text-[#5c5f80] dark:text-[#9bb5c4] stroke-[1.5]" />
              <p className="font-display text-base font-semibold text-[#06071b] dark:text-[#e8f2f8]">
                {t.cartEmptyTitle}
              </p>
              <p className="text-xs text-[#3e405e] dark:text-[#9bb5c4] max-w-[240px] leading-relaxed">
                {t.cartEmptyDesc}
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-2 px-5 py-2.5 rounded-full btn-gradient text-xs font-semibold hover:opacity-95 transition-opacity cursor-pointer"
              >
                {t.continueShopping}
              </button>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={`${item.productId}-${item.variant}`}
                className="flex gap-3.5 pb-4 border-b border-[#dcdef2] dark:border-[#1d313b] last:border-0"
              >
                <div className="w-20 h-20 rounded-2xl overflow-hidden bg-[#eef0fb] dark:bg-[#0c181e] shrink-0">
                  <SafeImage
                    src={item.imageUrl}
                    alt={item.title}
                    fallbackLabel={item.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-[#06071b] dark:text-[#e8f2f8] truncate">
                        {item.title}
                      </h3>
                      <p className="text-xs text-[#3e405e] dark:text-[#9bb5c4] truncate">
                        {item.variant}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.productId, item.variant)}
                      aria-label={`Remove ${item.title}`}
                      className="p-1 text-[#5c5f80] dark:text-[#9bb5c4] hover:text-[#DC2626] dark:hover:text-[#F87171] transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <div className="inline-flex items-center border border-[#dcdef2] dark:border-[#1d313b] rounded-full bg-[#FFFFFF] dark:bg-[#0c181e] h-8">
                      <button
                        type="button"
                        aria-label="Decrease"
                        onClick={() => onUpdateQuantity(item.productId, item.variant, -1)}
                        className="px-2 h-full hover:bg-[#eef0fb] dark:hover:bg-[#050d10] cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-7 text-center font-mono tabular-nums text-xs font-semibold">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase"
                        disabled={item.quantity >= item.stock}
                        onClick={() => onUpdateQuantity(item.productId, item.variant, 1)}
                        className="px-2 h-full hover:bg-[#eef0fb] dark:hover:bg-[#050d10] disabled:opacity-40 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    <span dir={lang === 'ar' ? 'rtl' : 'ltr'} className="font-mono tabular-nums text-xs sm:text-sm font-semibold text-[#06071b] dark:text-[#e8f2f8] whitespace-nowrap">
                      {formatCurrency(item.price * item.quantity, lang)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 ? (
          <div className="px-6 py-5 bg-white/45 dark:bg-[#0c181e]/55 border-t border-[#dcdef2]/60 dark:border-[#96c8e0]/14 space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onPromoChange(draftPromo);
              }}
              className="flex gap-2"
            >
              <label htmlFor="promo-code-input" className="sr-only">
                Promo code
              </label>
              <input
                id="promo-code-input"
                type="text"
                value={draftPromo}
                onChange={(e) => setDraftPromo(e.target.value)}
                placeholder={t.promoPlaceholder}
                className="flex-1 h-10 px-4 rounded-full glass-control text-xs font-mono uppercase text-[#06071b] dark:text-[#e8f2f8] placeholder:font-sans placeholder:normal-case placeholder:text-[#5c5f80] dark:placeholder:text-[#9bb5c4] focus:border-[#333bd5] dark:focus:border-[#96c8e0] outline-none"
              />
              <button
                type="submit"
                className="px-5 h-10 rounded-full border border-[#06071b] dark:border-[#96c8e0] text-xs font-semibold text-[#06071b] dark:text-[#96c8e0] hover:bg-[#06071b] hover:text-white dark:hover:bg-[#96c8e0] dark:hover:text-[#050d10] transition-colors cursor-pointer whitespace-nowrap"
              >
                {t.apply}
              </button>
            </form>

            {totals.promoMessage ? (
              <p
                className={`text-xs ${
                  totals.promoValid
                    ? 'text-[#333bd5] dark:text-[#96c8e0]'
                    : 'text-[#DC2626] dark:text-[#F87171]'
                }`}
              >
                {totals.promoMessage}
              </p>
            ) : null}

            <div className="space-y-1.5 text-sm">
              <div className="flex items-center justify-between text-[#3e405e] dark:text-[#9bb5c4]">
                <span>{t.subtotal}</span>
                <span dir={lang === 'ar' ? 'rtl' : 'ltr'} className="font-mono tabular-nums">
                  {formatCurrency(totals.subtotal, lang)}
                </span>
              </div>
              {totals.discount > 0 ? (
                <div className="flex items-center justify-between text-[#b5387b] dark:text-[#c894ec] font-medium">
                  <span>
                    {t.discount} (<bdi className="font-mono">{totals.promoCode}</bdi>)
                  </span>
                  <span dir="ltr" className="font-mono tabular-nums">
                    -{formatCurrency(totals.discount, lang)}
                  </span>
                </div>
              ) : null}
              <div className="flex items-center justify-between text-[#3e405e] dark:text-[#9bb5c4]">
                <span>{t.shipping}</span>
                {totals.shippingFee === 0 ? (
                  <span className="font-medium text-[#333bd5] dark:text-[#96c8e0]">{t.free}</span>
                ) : (
                  <span dir={lang === 'ar' ? 'rtl' : 'ltr'} className="font-mono tabular-nums">
                    {formatCurrency(totals.shippingFee, lang)}
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between pt-2.5 border-t border-[#dcdef2]/60 dark:border-[#96c8e0]/14 font-bold text-[#06071b] dark:text-[#e8f2f8] text-base">
                <span>{t.total}</span>
                <span dir={lang === 'ar' ? 'rtl' : 'ltr'} data-testid="cart-total" className="font-mono tabular-nums">
                  {formatCurrency(totals.total, lang)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onCheckout}
              className="w-full h-12 rounded-full btn-gradient text-sm font-semibold active:scale-[0.99] transition-all cursor-pointer"
            >
              {t.checkoutBtn}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
