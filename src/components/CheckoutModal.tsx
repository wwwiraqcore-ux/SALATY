import { useState, type FormEvent } from 'react';
import { Banknote, CheckCircle2, CreditCard, Lock, ShieldCheck, X } from 'lucide-react';
import { CardFormInput, CartItem, Order, PaymentMethod, ShippingDetails } from '../types/commerce';
import {
  calculateCartTotals,
  formatCardExpiry,
  formatCardNumber,
  formatCurrency,
  validateCardForm,
  validateShippingDetails,
} from '../utils/commerce';
import { COPY, Language } from '../i18n/translations';

interface CheckoutModalProps {
  isOpen: boolean;
  lang: Language;
  items: CartItem[];
  promoCode: string;
  defaultEmail: string;
  defaultName: string;
  isSubmitting: boolean;
  confirmedOrder: Order | null;
  onClose: () => void;
  onSubmitOrder: (payload: {
    shipping: ShippingDetails;
    paymentMethod: PaymentMethod;
    cardLast4?: string;
  }) => Promise<void>;
  onViewOrders: () => void;
}

export function CheckoutModal({
  isOpen,
  lang,
  items,
  promoCode,
  defaultEmail,
  defaultName,
  isSubmitting,
  confirmedOrder,
  onClose,
  onSubmitOrder,
  onViewOrders,
}: CheckoutModalProps) {
  const t = COPY[lang];
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card');
  const [shipping, setShipping] = useState<ShippingDetails>({
    fullName: defaultName || '',
    phone: '',
    city: '',
    address: '',
    notes: '',
  });
  const [card, setCard] = useState<CardFormInput>({
    cardholder: defaultName || '',
    number: '',
    expiry: '',
    cvv: '',
  });
  const [shippingErrors, setShippingErrors] = useState<Partial<Record<keyof ShippingDetails, string>>>({});
  const [cardErrors, setCardErrors] = useState<Partial<Record<keyof CardFormInput, string>>>({});
  const [submitError, setSubmitError] = useState('');

  if (!isOpen) return null;

  const totals = calculateCartTotals(items, promoCode, lang);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    const shippingCheck = validateShippingDetails(shipping);
    setShippingErrors(shippingCheck.errors);

    let cardLast4: string | undefined;
    let cardValid = true;
    if (paymentMethod === 'card') {
      const cardCheck = validateCardForm(card);
      setCardErrors(cardCheck.errors);
      cardValid = cardCheck.valid;
      cardLast4 = cardCheck.last4;
    } else {
      setCardErrors({});
    }

    if (!shippingCheck.valid || !cardValid) return;

    try {
      await onSubmitOrder({ shipping, paymentMethod, cardLast4 });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to place order.');
    }
  };

  const inputClass =
    'w-full h-10 px-3 rounded-2xl glass-control text-sm text-[#06071b] dark:text-[#e8f2f8] placeholder:text-[#5c5f80] dark:placeholder:text-[#9bb5c4] focus:border-[#333bd5] dark:focus:border-[#96c8e0] outline-none';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#06071b]/45 dark:bg-[#050d10]/65 backdrop-blur-md animate-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t.checkoutTitle}
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div className="relative w-full max-w-3xl max-h-[92vh] overflow-y-auto glass-modal rounded-3xl animate-modal">
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          aria-label={t.close}
          className={`absolute top-4 ${lang === 'ar' ? 'left-4' : 'right-4'} w-9 h-9 rounded-full glass-control flex items-center justify-center text-[#06071b] dark:text-[#e8f2f8] hover:brightness-95 cursor-pointer`}
        >
          <X className="w-4 h-4" />
        </button>

        {confirmedOrder ? (
          <div className="p-8 md:p-12 text-center space-y-6">
            <div className="w-14 h-14 mx-auto rounded-full bg-[#e6e8fc] dark:bg-[#462888]/70 text-[#333bd5] dark:text-[#96c8e0] flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#333bd5] dark:text-[#96c8e0]">
                {t.orderConfirmedTag}
              </p>
              <h2 className="font-display text-2xl font-bold text-[#06071b] dark:text-[#e8f2f8]">
                {t.orderConfirmedTitle(confirmedOrder.orderNumber)}
              </h2>
              <p className="text-sm text-[#3e405e] dark:text-[#9bb5c4] max-w-md mx-auto">
                {t.orderConfirmedDesc(confirmedOrder.shipping.city)}
              </p>
            </div>

            <div className="max-w-md mx-auto bg-[#FFFFFF] dark:bg-[#050d10] border border-[#dcdef2] dark:border-[#1d313b] rounded-3xl p-5 space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-[#3e405e] dark:text-[#9bb5c4]">{t.paymentMethodLabel}</span>
                <span className="font-medium text-[#06071b] dark:text-[#e8f2f8]">
                  {confirmedOrder.paymentMethod === 'cod'
                    ? t.payCod
                    : `•••• ${confirmedOrder.cardLast4 || '0000'}`}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#3e405e] dark:text-[#9bb5c4]">{t.itemsCountLabel}</span>
                <span className="font-mono tabular-nums font-medium">
                  {confirmedOrder.items.reduce((sum, i) => sum + i.quantity, 0)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#dcdef2] dark:border-[#1d313b] font-bold">
                <span>{t.totalAmountLabel}</span>
                <span dir={lang === 'ar' ? 'rtl' : 'ltr'} className="font-mono tabular-nums text-[#333bd5] dark:text-[#96c8e0]">
                  {formatCurrency(confirmedOrder.total, lang)}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={onViewOrders}
                className="px-6 py-2.5 rounded-full btn-gradient text-sm font-semibold hover:bg-[#262db0] dark:hover:bg-[#b7daeb] transition-colors cursor-pointer"
              >
                {t.viewMyOrders}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2.5 rounded-2xl border border-[#dcdef2] dark:border-[#1d313b] bg-[#FFFFFF] dark:bg-[#050d10] text-sm font-semibold text-[#06071b] dark:text-[#e8f2f8] hover:bg-[#eef0fb] dark:hover:bg-[#13232b] transition-colors cursor-pointer"
              >
                {t.backToStore}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 md:p-8 space-y-6">
            <div className={`space-y-1 ${lang === 'ar' ? 'pl-10' : 'pr-10'}`}>
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#333bd5] dark:text-[#96c8e0]">
                <Lock className="w-3.5 h-3.5" />
                <span>{t.checkoutSecureTag}</span>
              </div>
              <h2 className="font-display text-2xl font-bold text-[#06071b] dark:text-[#e8f2f8]">
                {t.checkoutTitle}
              </h2>
              {defaultEmail ? (
                <p className="text-xs text-[#3e405e] dark:text-[#9bb5c4]">{defaultEmail}</p>
              ) : null}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              <div className="md:col-span-7 space-y-6">
                <fieldset className="space-y-4">
                  <legend className="text-sm font-semibold text-[#06071b] dark:text-[#e8f2f8] pb-2 border-b border-[#dcdef2] dark:border-[#1d313b] w-full">
                    {t.stepShipping}
                  </legend>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="ship-name" className="block text-xs font-medium text-[#282a45] dark:text-[#e8f2f8] mb-1">
                        {t.fullName}
                      </label>
                      <input
                        id="ship-name"
                        type="text"
                        value={shipping.fullName}
                        onChange={(e) => setShipping({ ...shipping, fullName: e.target.value })}
                        className={inputClass}
                      />
                      {shippingErrors.fullName ? (
                        <p className="text-xs text-[#DC2626] dark:text-[#F87171] mt-1">{shippingErrors.fullName}</p>
                      ) : null}
                    </div>

                    <div>
                      <label htmlFor="ship-phone" className="block text-xs font-medium text-[#282a45] dark:text-[#e8f2f8] mb-1">
                        {t.phone}
                      </label>
                      <input
                        id="ship-phone"
                        type="tel"
                        dir="ltr"
                        value={shipping.phone}
                        onChange={(e) => setShipping({ ...shipping, phone: e.target.value })}
                        placeholder="+964 770 000 0000"
                        className={`${inputClass} font-mono ${lang === 'ar' ? 'text-right' : 'text-left'}`}
                      />
                      {shippingErrors.phone ? (
                        <p className="text-xs text-[#DC2626] dark:text-[#F87171] mt-1">{shippingErrors.phone}</p>
                      ) : null}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="ship-city" className="block text-xs font-medium text-[#282a45] dark:text-[#e8f2f8] mb-1">
                      {t.city}
                    </label>
                    <input
                      id="ship-city"
                      type="text"
                      value={shipping.city}
                      placeholder={
                        lang === 'ar' ? 'بغداد، أربيل، البصرة، النجف...' : 'Baghdad, Erbil, Basra...'
                      }
                      onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                      className={inputClass}
                    />
                    {shippingErrors.city ? (
                      <p className="text-xs text-[#DC2626] dark:text-[#F87171] mt-1">{shippingErrors.city}</p>
                    ) : null}
                  </div>

                  <div>
                    <label htmlFor="ship-address" className="block text-xs font-medium text-[#282a45] dark:text-[#e8f2f8] mb-1">
                      {t.address}
                    </label>
                    <input
                      id="ship-address"
                      type="text"
                      value={shipping.address}
                      onChange={(e) => setShipping({ ...shipping, address: e.target.value })}
                      className={inputClass}
                    />
                    {shippingErrors.address ? (
                      <p className="text-xs text-[#DC2626] dark:text-[#F87171] mt-1">{shippingErrors.address}</p>
                    ) : null}
                  </div>
                </fieldset>

                <fieldset className="space-y-4">
                  <legend className="text-sm font-semibold text-[#06071b] dark:text-[#e8f2f8] pb-2 border-b border-[#dcdef2] dark:border-[#1d313b] w-full">
                    {t.stepPayment}
                  </legend>

                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('card')}
                      className={`flex items-center justify-center gap-2 h-11 rounded-2xl border text-xs font-semibold transition-colors cursor-pointer ${
                        paymentMethod === 'card'
                          ? 'bg-[#06071b] text-white border-[#06071b] dark:bg-[#96c8e0] dark:text-[#050d10] dark:border-[#96c8e0]'
                          : 'bg-[#FFFFFF] dark:bg-[#050d10] text-[#282a45] dark:text-[#e8f2f8] border-[#dcdef2] dark:border-[#1d313b]'
                      }`}
                    >
                      <CreditCard className="w-4 h-4" />
                      <span>{t.payCard}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('cod')}
                      className={`flex items-center justify-center gap-2 h-11 rounded-2xl border text-xs font-semibold transition-colors cursor-pointer ${
                        paymentMethod === 'cod'
                          ? 'bg-[#06071b] text-white border-[#06071b] dark:bg-[#96c8e0] dark:text-[#050d10] dark:border-[#96c8e0]'
                          : 'bg-[#FFFFFF] dark:bg-[#050d10] text-[#282a45] dark:text-[#e8f2f8] border-[#dcdef2] dark:border-[#1d313b]'
                      }`}
                    >
                      <Banknote className="w-4 h-4" />
                      <span>{t.payCod}</span>
                    </button>
                  </div>

                  {paymentMethod === 'card' ? (
                    <div className="space-y-3 bg-[#FFFFFF] dark:bg-[#050d10] border border-[#dcdef2] dark:border-[#1d313b] rounded-3xl p-4">
                      <p className="text-[11px] text-[#3e405e] dark:text-[#9bb5c4] leading-relaxed">
                        {t.sandboxNote}
                      </p>

                      <div>
                        <label htmlFor="card-holder" className="block text-xs font-medium text-[#282a45] dark:text-[#e8f2f8] mb-1">
                          {t.cardHolder}
                        </label>
                        <input
                          id="card-holder"
                          type="text"
                          value={card.cardholder}
                          onChange={(e) => setCard({ ...card, cardholder: e.target.value })}
                          className={inputClass}
                        />
                        {cardErrors.cardholder ? (
                          <p className="text-xs text-[#DC2626] dark:text-[#F87171] mt-1">{cardErrors.cardholder}</p>
                        ) : null}
                      </div>

                      <div>
                        <label htmlFor="card-number" className="block text-xs font-medium text-[#282a45] dark:text-[#e8f2f8] mb-1">
                          {t.cardNumber}
                        </label>
                        <input
                          id="card-number"
                          type="text"
                          dir="ltr"
                          inputMode="numeric"
                          value={card.number}
                          onChange={(e) => setCard({ ...card, number: formatCardNumber(e.target.value) })}
                          placeholder="4242 4242 4242 4242"
                          className={`${inputClass} font-mono ${lang === 'ar' ? 'text-right' : 'text-left'}`}
                        />
                        {cardErrors.number ? (
                          <p className="text-xs text-[#DC2626] dark:text-[#F87171] mt-1">{cardErrors.number}</p>
                        ) : null}
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="card-expiry" className="block text-xs font-medium text-[#282a45] dark:text-[#e8f2f8] mb-1">
                            {t.cardExpiry}
                          </label>
                          <input
                            id="card-expiry"
                            type="text"
                            dir="ltr"
                            inputMode="numeric"
                            value={card.expiry}
                            onChange={(e) => setCard({ ...card, expiry: formatCardExpiry(e.target.value) })}
                            placeholder="MM/YY"
                            className={`${inputClass} font-mono ${lang === 'ar' ? 'text-right' : 'text-left'}`}
                          />
                          {cardErrors.expiry ? (
                            <p className="text-xs text-[#DC2626] dark:text-[#F87171] mt-1">{cardErrors.expiry}</p>
                          ) : null}
                        </div>

                        <div>
                          <label htmlFor="card-cvv" className="block text-xs font-medium text-[#282a45] dark:text-[#e8f2f8] mb-1">
                            {t.cardCvv}
                          </label>
                          <input
                            id="card-cvv"
                            type="password"
                            dir="ltr"
                            inputMode="numeric"
                            maxLength={4}
                            value={card.cvv}
                            onChange={(e) =>
                              setCard({ ...card, cvv: e.target.value.replace(/\D/g, '').slice(0, 4) })
                            }
                            placeholder="123"
                            className={`${inputClass} font-mono ${lang === 'ar' ? 'text-right' : 'text-left'}`}
                          />
                          {cardErrors.cvv ? (
                            <p className="text-xs text-[#DC2626] dark:text-[#F87171] mt-1">{cardErrors.cvv}</p>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-[#FFFFFF] dark:bg-[#050d10] border border-[#dcdef2] dark:border-[#1d313b] rounded-3xl p-4 text-xs text-[#282a45] dark:text-[#e8f2f8] leading-relaxed">
                      {t.codNote}
                    </div>
                  )}
                </fieldset>
              </div>

              <div className="md:col-span-5">
                <div className="bg-[#FFFFFF] dark:bg-[#050d10] border border-[#dcdef2] dark:border-[#1d313b] rounded-3xl p-5 space-y-4 sticky top-4">
                  <h3 className="text-sm font-semibold text-[#06071b] dark:text-[#e8f2f8] pb-2 border-b border-[#dcdef2] dark:border-[#1d313b]">
                    {t.orderSummary}
                  </h3>

                  <ul className="space-y-3 max-h-56 overflow-y-auto">
                    {items.map((item) => (
                      <li
                        key={`${item.productId}-${item.variant}`}
                        className="flex items-start justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-[#06071b] dark:text-[#e8f2f8] truncate">{item.title}</p>
                          <p className="text-[#3e405e] dark:text-[#9bb5c4] tabular-nums">
                            {item.variant} · {t.qty} {item.quantity}
                          </p>
                        </div>
                        <span dir={lang === 'ar' ? 'rtl' : 'ltr'} className="font-mono tabular-nums font-medium shrink-0">
                          {formatCurrency(item.price * item.quantity, lang)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="space-y-1.5 text-xs pt-3 border-t border-[#dcdef2]/60 dark:border-[#96c8e0]/12">
                    <div className="flex justify-between text-[#3e405e] dark:text-[#9bb5c4]">
                      <span>{t.subtotal}</span>
                      <span dir={lang === 'ar' ? 'rtl' : 'ltr'} className="font-mono tabular-nums">
                        {formatCurrency(totals.subtotal, lang)}
                      </span>
                    </div>
                    {totals.discount > 0 ? (
                      <div className="flex justify-between text-[#333bd5] dark:text-[#96c8e0]">
                        <span>
                          {t.discount} (<bdi className="font-mono">{totals.promoCode}</bdi>)
                        </span>
                        <span dir="ltr" className="font-mono tabular-nums">
                          -{formatCurrency(totals.discount, lang)}
                        </span>
                      </div>
                    ) : null}
                    <div className="flex justify-between text-[#3e405e] dark:text-[#9bb5c4]">
                      <span>{t.shipping}</span>
                      {totals.shippingFee === 0 ? (
                        <span className="font-medium text-[#333bd5] dark:text-[#96c8e0]">{t.free}</span>
                      ) : (
                        <span dir={lang === 'ar' ? 'rtl' : 'ltr'} className="font-mono tabular-nums">
                          {formatCurrency(totals.shippingFee, lang)}
                        </span>
                      )}
                    </div>
                    <div className="flex justify-between pt-2 border-t border-[#dcdef2]/60 dark:border-[#96c8e0]/12 text-base font-bold text-[#06071b] dark:text-[#e8f2f8]">
                      <span>{t.total}</span>
                      <span dir={lang === 'ar' ? 'rtl' : 'ltr'} className="font-mono tabular-nums">
                        {formatCurrency(totals.total, lang)}
                      </span>
                    </div>
                  </div>

                  {submitError ? (
                    <p className="text-xs text-[#DC2626] dark:text-[#F87171] bg-[#FEE2E2] dark:bg-[#7F1D1D]/40 p-2.5 rounded-2xl">
                      {submitError}
                    </p>
                  ) : null}

                  <button
                    type="submit"
                    disabled={isSubmitting || items.length === 0}
                    className="w-full h-11 rounded-full btn-gradient text-sm font-semibold disabled:opacity-55 transition-colors cursor-pointer"
                  >
                    {isSubmitting ? t.confirming : t.confirmOrderBtn(formatCurrency(totals.total, lang))}
                  </button>

                  <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#3e405e] dark:text-[#9bb5c4]">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#333bd5] dark:text-[#96c8e0]" />
                    <span>{t.returnPolicy}</span>
                  </div>
                </div>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
