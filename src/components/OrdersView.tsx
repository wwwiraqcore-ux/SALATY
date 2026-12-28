import { useState } from 'react';
import { Package } from 'lucide-react';
import { Order } from '../types/commerce';
import {
  COPY,
  Language,
  ORDER_STATUS_BADGE_CLASSES,
  ORDER_STATUS_I18N,
} from '../i18n/translations';
import { formatCurrency } from '../utils/commerce';
import { ConfirmDialog } from './ConfirmDialog';
import { SafeImage } from './SafeImage';

interface OrdersViewProps {
  orders: Order[];
  lang: Language;
  onBrowseStore: () => void;
  onCancelOrder: (orderId: string) => Promise<void>;
}

export function OrdersView({
  orders,
  lang,
  onBrowseStore,
  onCancelOrder,
}: OrdersViewProps) {
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);
  const t = COPY[lang];
  const statusLabels = ORDER_STATUS_I18N[lang];

  return (
    <main className="max-w-[1000px] mx-auto px-4 md:px-6 py-8 md:py-10 space-y-8 animate-enter">
      <div className="space-y-1 pb-6 border-b border-[#dcdef2] dark:border-[#1d313b]">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#06071b] dark:text-[#e8f2f8]">
          {t.ordersTitle}
        </h1>
        <p className="text-sm text-[#3e405e] dark:text-[#9bb5c4]">{t.ordersSubtitle}</p>
      </div>

      {orders.length === 0 ? (
        <div className="surface-card-gradient border border-[#dcdef2] dark:border-[#1d313b] rounded-3xl p-10 sm:p-12 text-center space-y-4">
          <Package className="w-10 h-10 mx-auto text-[#5c5f80] dark:text-[#6e8c9d] stroke-[1.5]" />
          <h2 className="font-display text-lg font-semibold text-[#06071b] dark:text-[#e8f2f8]">
            {t.ordersEmptyTitle}
          </h2>
          <p className="text-sm text-[#3e405e] dark:text-[#9bb5c4] max-w-sm mx-auto">
            {t.ordersEmptyDesc}
          </p>
          <button
            type="button"
            onClick={onBrowseStore}
            className="px-6 py-2.5 rounded-full btn-gradient text-sm font-semibold transition-colors cursor-pointer"
          >
            {t.browseProducts}
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((order) => (
            <article
              key={order.id}
              className="surface-card-gradient border border-[#dcdef2] dark:border-[#1d313b] rounded-3xl overflow-hidden"
            >
              <div className="px-5 sm:px-6 py-4 bg-white/35 dark:bg-[#050d10]/45 border-b border-[#dcdef2]/60 dark:border-[#96c8e0]/12 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 text-xs text-[#3e405e] dark:text-[#9bb5c4]">
                  <span
                    dir="ltr"
                    className="font-mono font-bold text-sm text-[#06071b] dark:text-[#e8f2f8]"
                  >
                    {order.orderNumber}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {new Date(order.createdAtMs).toLocaleDateString(
                      lang === 'ar' ? 'ar-IQ' : 'en-US',
                      { year: 'numeric', month: 'short', day: 'numeric' },
                    )}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {order.paymentMethod === 'cod'
                      ? t.payCod
                      : lang === 'ar'
                        ? `بطاقة تنتهي بـ ${order.cardLast4 || '0000'}`
                        : `Card ending in ${order.cardLast4 || '0000'}`}
                  </span>
                </div>

                <span
                  className={`px-3 py-1 rounded-full text-xs font-semibold ${ORDER_STATUS_BADGE_CLASSES[order.status]}`}
                >
                  {statusLabels[order.status]}
                </span>
              </div>

              <div className="p-5 sm:p-6 space-y-4">
                <ul className="divide-y divide-[#dcdef2]/70 dark:divide-[#1d313b]/70">
                  {order.items.map((item) => (
                    <li
                      key={`${order.id}-${item.productId}-${item.variant}`}
                      className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-14 h-12 rounded-2xl overflow-hidden bg-[#eef0fb] dark:bg-[#050d10] shrink-0">
                          <SafeImage
                            src={item.imageUrl}
                            alt={item.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#06071b] dark:text-[#e8f2f8] truncate">
                            {item.title}
                          </p>
                          <p className="text-xs text-[#3e405e] dark:text-[#9bb5c4]">
                            {item.variant} · {t.qty}{' '}
                            <span dir="ltr" className="font-mono tabular-nums">
                              {item.quantity}
                            </span>
                          </p>
                        </div>
                      </div>
                      <span
                        dir={lang === 'ar' ? 'rtl' : 'ltr'}
                        className="font-mono tabular-nums text-sm font-medium text-[#06071b] dark:text-[#e8f2f8] shrink-0"
                      >
                        {formatCurrency(item.price * item.quantity, lang)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="pt-4 border-t border-[#dcdef2] dark:border-[#1d313b] flex flex-wrap items-center justify-between gap-4">
                  <div className="text-xs text-[#3e405e] dark:text-[#9bb5c4]">
                    {t.deliverTo}:{' '}
                    <span className="text-[#06071b] dark:text-[#e8f2f8] font-medium">
                      {order.shipping.fullName} — {order.shipping.city}
                      {lang === 'ar' ? '، ' : ', '}
                      {order.shipping.address}
                    </span>
                  </div>

                  <div className="flex items-center gap-4">
                    {order.status === 'pending' ? (
                      <button
                        type="button"
                        onClick={() => setCancelTarget(order)}
                        className="text-xs font-semibold text-[#DC2626] dark:text-[#F87171] hover:underline cursor-pointer"
                      >
                        {t.cancelOrder}
                      </button>
                    ) : null}
                    <span
                      dir={lang === 'ar' ? 'rtl' : 'ltr'}
                      className="font-mono tabular-nums text-base font-bold text-[#06071b] dark:text-[#e8f2f8]"
                    >
                      {formatCurrency(order.total, lang)}
                    </span>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(cancelTarget)}
        lang={lang}
        title={
          lang === 'ar'
            ? `إلغاء الطلب ${cancelTarget?.orderNumber || ''}؟`
            : `Cancel order ${cancelTarget?.orderNumber || ''}?`
        }
        description={
          lang === 'ar'
            ? 'هل تريد بالفعل إلغاء هذا الطلب؟ لن يتم شحن المنتجات بعد تأكيد الإلغاء.'
            : 'Are you sure you want to cancel this order? Items will not be shipped after cancellation.'
        }
        confirmLabel={lang === 'ar' ? 'تأكيد الإلغاء' : 'Confirm Cancel'}
        onCancel={() => setCancelTarget(null)}
        onConfirm={async () => {
          if (cancelTarget) {
            await onCancelOrder(cancelTarget.id);
            setCancelTarget(null);
          }
        }}
      />
    </main>
  );
}
