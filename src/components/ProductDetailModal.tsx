import { useEffect, useState } from 'react';
import { BookmarkPlus, Check, Heart, Minus, Plus, Star, X } from 'lucide-react';
import { Product } from '../types/commerce';
import { formatCurrency } from '../utils/commerce';
import { CATEGORY_LABELS_I18N, COPY, Language } from '../i18n/translations';
import { SafeImage } from './SafeImage';

interface ProductDetailModalProps {
  product: Product | null;
  lang: Language;
  isWishlisted: boolean;
  onClose: () => void;
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (product: Product, variant: string, quantity: number) => void;
  onSaveToNotes: (product: Product) => void;
}

export function ProductDetailModal({
  product,
  lang,
  isWishlisted,
  onClose,
  onToggleWishlist,
  onAddToCart,
  onSaveToNotes,
}: ProductDetailModalProps) {
  const t = COPY[lang];
  const [selectedVariant, setSelectedVariant] = useState('');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (product) {
      setSelectedVariant(product.variants[0] || (lang === 'ar' ? 'النسخة القياسية' : 'Standard Edition'));
      setQuantity(1);
    }
  }, [product, lang]);

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, onClose]);

  if (!product) return null;

  const outOfStock = product.stock <= 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#06071b]/45 dark:bg-[#050d10]/65 backdrop-blur-md animate-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto glass-modal rounded-3xl animate-modal grid grid-cols-1 md:grid-cols-12">
        <button
          type="button"
          onClick={onClose}
          aria-label={t.close}
          className={`absolute top-4 ${lang === 'ar' ? 'left-4' : 'right-4'} z-10 w-9 h-9 rounded-full glass-control flex items-center justify-center text-[#06071b] dark:text-[#e8f2f8] hover:brightness-95 transition-all cursor-pointer`}
        >
          <X className="w-4 h-4" />
        </button>

        {/* Gallery */}
        <div className="md:col-span-6 bg-[#eef0fb] dark:bg-[#050d10] flex items-stretch min-h-[260px] md:min-h-[480px]">
          <SafeImage
            src={product.imageUrl}
            alt={product.title}
            fallbackLabel={product.title}
            className="w-full h-full object-cover"
          />
        </div>

        {/* Purchase module */}
        <div className="md:col-span-6 p-6 md:p-8 flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 text-xs text-[#3e405e] dark:text-[#9bb5c4]">
              <span>{product.brand}</span>
              <span aria-hidden="true">·</span>
              <span>{CATEGORY_LABELS_I18N[lang][product.category]}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{product.sku}</span>
            </div>

            <h2 id="pdp-title" className="font-display text-2xl font-bold text-[#06071b] dark:text-[#e8f2f8] leading-snug">
              {product.title}
            </h2>

            <div className="flex flex-wrap items-center gap-2 text-xs text-[#3e405e] dark:text-[#9bb5c4]">
              <span className="inline-flex items-center gap-1 text-[#b5387b] dark:text-[#c894ec] font-semibold tabular-nums">
                <Star className="w-3.5 h-3.5 fill-current" />
                {product.rating.toFixed(1)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {product.reviewCount} {lang === 'ar' ? 'تقييم' : 'reviews'}
              </span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  outOfStock
                    ? 'text-[#DC2626] dark:text-[#F87171] font-medium'
                    : 'text-[#333bd5] dark:text-[#96c8e0] font-medium'
                }
              >
                {outOfStock ? t.outOfStock : t.inStock(product.stock)}
              </span>
            </div>
          </div>

          <div className="flex items-baseline gap-3 pb-4 border-b border-[#dcdef2]/60 dark:border-[#96c8e0]/12">
            <span dir={lang === 'ar' ? 'rtl' : 'ltr'} className="font-mono tabular-nums text-2xl font-bold text-[#06071b] dark:text-[#e8f2f8]">
              {formatCurrency(product.price, lang)}
            </span>
            {product.compareAtPrice && product.compareAtPrice > product.price ? (
              <span dir={lang === 'ar' ? 'rtl' : 'ltr'} className="font-mono tabular-nums text-sm text-[#5c5f80] dark:text-[#9bb5c4] line-through">
                {formatCurrency(product.compareAtPrice, lang)}
              </span>
            ) : null}
          </div>

          <p className="text-sm text-[#282a45] dark:text-[#e8f2f8] leading-relaxed">
            {product.description}
          </p>

          {product.variants.length > 0 ? (
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-[#06071b] dark:text-[#e8f2f8]">
                {t.chooseVariant}
              </span>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((variant) => {
                  const active = selectedVariant === variant;
                  return (
                    <button
                      key={variant}
                      type="button"
                      onClick={() => setSelectedVariant(variant)}
                      className={`px-3.5 py-2 rounded-2xl text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#06071b] text-white border-[#06071b] dark:bg-[#96c8e0] dark:text-[#050d10] dark:border-[#96c8e0]'
                          : 'bg-[#FFFFFF] dark:bg-[#050d10] text-[#06071b] dark:text-[#e8f2f8] border-[#dcdef2] dark:border-[#1d313b] hover:border-[#06071b] dark:hover:border-[#9bb5c4]'
                      }`}
                    >
                      {variant}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="flex items-center gap-3 pt-1">
            <div className="inline-flex items-center border border-[#dcdef2] dark:border-[#1d313b] rounded-2xl bg-[#FFFFFF] dark:bg-[#050d10] h-11">
              <button
                type="button"
                aria-label={lang === 'ar' ? 'تقليل الكمية' : 'Decrease quantity'}
                disabled={quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="px-3 h-full text-[#06071b] dark:text-[#e8f2f8] hover:bg-[#eef0fb] dark:hover:bg-[#0c181e] disabled:opacity-40 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-10 text-center font-mono tabular-nums text-sm font-semibold">
                {quantity}
              </span>
              <button
                type="button"
                aria-label={lang === 'ar' ? 'زيادة الكمية' : 'Increase quantity'}
                disabled={outOfStock || quantity >= product.stock}
                onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                className="px-3 h-full text-[#06071b] dark:text-[#e8f2f8] hover:bg-[#eef0fb] dark:hover:bg-[#0c181e] disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              disabled={outOfStock}
              onClick={() => {
                onAddToCart(product, selectedVariant || product.variants[0] || 'Standard', quantity);
                onClose();
              }}
              className="flex-1 h-11 px-6 rounded-full btn-gradient text-sm font-semibold active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed transition-all cursor-pointer whitespace-nowrap"
            >
              {outOfStock ? t.unavailableNow : t.addToCartFull}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
            <button
              type="button"
              onClick={() => onToggleWishlist(product.id)}
              className="inline-flex items-center gap-1.5 text-[#3e405e] dark:text-[#9bb5c4] hover:text-[#06071b] dark:hover:text-[#e8f2f8] font-medium cursor-pointer"
            >
              <Heart className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-[#dd5b9f] text-[#dd5b9f] dark:fill-[#9950cb] dark:text-[#c894ec]' : ''}`} />
              <span>{isWishlisted ? t.wishlisted : t.addWishlist}</span>
            </button>
            <span aria-hidden="true" className="text-[#c5c9e8] dark:text-[#29414d]">|</span>
            <button
              type="button"
              onClick={() => onSaveToNotes(product)}
              className="inline-flex items-center gap-1.5 text-[#3e405e] dark:text-[#9bb5c4] hover:text-[#333bd5] dark:hover:text-[#96c8e0] font-medium cursor-pointer"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              <span>{t.saveToNotes}</span>
            </button>
          </div>

          {product.specs.length > 0 ? (
            <div className="pt-4 border-t border-[#dcdef2] dark:border-[#1d313b] space-y-2">
              <h3 className="text-xs font-semibold text-[#06071b] dark:text-[#e8f2f8]">
                {t.specsTitle}
              </h3>
              <ul className="space-y-1.5">
                {product.specs.map((spec) => (
                  <li key={spec} className="flex items-start gap-2 text-xs text-[#3e405e] dark:text-[#9bb5c4]">
                    <Check className="w-3.5 h-3.5 text-[#333bd5] dark:text-[#96c8e0] shrink-0 mt-0.5" />
                    <span>{spec}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <p className="mt-auto text-xs text-[#3e405e] dark:text-[#9bb5c4]">
            {t.sellerLabel}:{' '}
            <span className="text-[#06071b] dark:text-[#e8f2f8] font-medium">
              {product.sellerName}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
