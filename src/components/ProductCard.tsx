import { Heart, Plus } from 'lucide-react';
import { Product } from '../types/commerce';
import { formatCurrency } from '../utils/commerce';
import { CATEGORY_LABELS_I18N, COPY, Language } from '../i18n/translations';
import { SafeImage } from './SafeImage';

interface ProductCardProps {
  product: Product;
  lang: Language;
  isWishlisted: boolean;
  onToggleWishlist: (productId: string) => void;
  onOpenDetail: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

export function ProductCard({
  product,
  lang,
  isWishlisted,
  onToggleWishlist,
  onOpenDetail,
  onQuickAdd,
}: ProductCardProps) {
  const t = COPY[lang];
  const outOfStock = product.stock <= 0;

  return (
    <article className="group product-card-lift flex flex-col h-full glass-surface border rounded-3xl overflow-hidden hover:border-[#333bd5]/45 dark:hover:border-[#96c8e0]/40">
      <div className="relative aspect-[4/3] bg-[#eef0fb]/55 dark:bg-[#0a151a]/60 overflow-hidden">
        <button
          type="button"
          onClick={() => onOpenDetail(product)}
          aria-label={product.title}
          className="block w-full h-full cursor-pointer"
        >
          <SafeImage
            src={product.imageUrl}
            alt={product.title}
            fallbackLabel={product.title}
            className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
          />
        </button>

        <button
          type="button"
          onClick={() => onToggleWishlist(product.id)}
          aria-label={`${isWishlisted ? t.wishlisted : t.addWishlist} - ${product.title}`}
          aria-pressed={isWishlisted}
          className={`absolute top-3 ${lang === 'ar' ? 'left-3' : 'right-3'} w-9 h-9 rounded-full flex items-center justify-center bg-white/65 dark:bg-[#050d10]/65 backdrop-blur-md border border-white/80 dark:border-[#96c8e0]/25 transition-all cursor-pointer ${
            isWishlisted
              ? 'text-[#dd5b9f] dark:text-[#c894ec]'
              : 'text-[#3e405e] dark:text-[#9bb5c4] hover:text-[#dd5b9f] dark:hover:text-[#c894ec]'
          }`}
        >
          <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
        </button>

        {outOfStock ? (
          <span className={`absolute bottom-3 ${lang === 'ar' ? 'right-3' : 'left-3'} px-2.5 py-1 rounded-full bg-[#06071b]/85 text-[#eef0fb] text-xs font-medium`}>
            {t.outOfStock}
          </span>
        ) : null}
      </div>

      <div className="flex flex-col flex-1 p-5 gap-3">
        <div className="flex items-center gap-2 text-xs text-[#3e405e] dark:text-[#9bb5c4] min-w-0">
          <span className="truncate">{product.brand}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{CATEGORY_LABELS_I18N[lang][product.category]}</span>
        </div>

        <button
          type="button"
          onClick={() => onOpenDetail(product)}
          className={`${lang === 'ar' ? 'text-right' : 'text-left'} font-display text-base font-semibold text-[#06071b] dark:text-[#e8f2f8] leading-snug hover:text-[#333bd5] dark:hover:text-[#96c8e0] transition-colors cursor-pointer line-clamp-1`}
        >
          {product.title}
        </button>

        <div className="mt-auto pt-3 border-t border-[#dcdef2]/60 dark:border-[#96c8e0]/12 flex items-center justify-between gap-2">
          <div className="flex flex-col min-w-0">
            <span dir={lang === 'ar' ? 'rtl' : 'ltr'} className="font-mono tabular-nums text-[14px] font-semibold text-[#06071b] dark:text-[#e8f2f8] whitespace-nowrap">
              {formatCurrency(product.price, lang)}
            </span>
            {product.compareAtPrice && product.compareAtPrice > product.price ? (
              <span dir={lang === 'ar' ? 'rtl' : 'ltr'} className="font-mono tabular-nums text-[11px] text-[#5c5f80] dark:text-[#9bb5c4] line-through whitespace-nowrap">
                {formatCurrency(product.compareAtPrice, lang)}
              </span>
            ) : null}
          </div>

          <button
            type="button"
            disabled={outOfStock}
            onClick={() => onQuickAdd(product)}
            aria-label={`${t.addToCart} - ${product.title}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full glass-control text-[#06071b] dark:text-[#e8f2f8] text-xs font-semibold hover:bg-gradient-to-r hover:from-[#333bd5] hover:via-[#5b32c4] hover:to-[#b23c86] hover:border-transparent hover:text-[#f9fafe] dark:hover:from-[#462888] dark:hover:via-[#6d36a8] dark:hover:to-[#8a43b8] dark:hover:border-transparent dark:hover:text-[#e8f2f8] active:scale-[0.97] disabled:opacity-45 disabled:cursor-not-allowed transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t.addToCart}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
