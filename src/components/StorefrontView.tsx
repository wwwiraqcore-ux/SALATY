import { useEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight, ChevronDown, Search } from 'lucide-react';
import { CUSTOMER_STORIES_I18N, HERO_IMAGE_URL } from '../data/seedProducts';
import { Product, ProductCategory } from '../types/commerce';
import { filterAndSortProducts } from '../utils/commerce';
import { CATEGORY_LABELS_I18N, COPY, Language } from '../i18n/translations';
import { ProductCard } from './ProductCard';
import { SafeImage } from './SafeImage';

interface StorefrontViewProps {
  products: Product[];
  lang: Language;
  wishlist: string[];
  selectedCategory: ProductCategory | 'all';
  searchQuery: string;
  sortBy: 'featured' | 'price-asc' | 'price-desc' | 'rating';
  catalogRef: React.RefObject<HTMLElement | null>;
  onCategoryChange: (category: ProductCategory | 'all') => void;
  onSearchChange: (q: string) => void;
  onSortChange: (sort: 'featured' | 'price-asc' | 'price-desc' | 'rating') => void;
  onToggleWishlist: (productId: string) => void;
  onOpenDetail: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onOpenManage: () => void;
}

const CATEGORIES: (ProductCategory | 'all')[] = [
  'all',
  'electronics',
  'coffee',
  'watches',
  'leather',
  'lighting',
  'home',
];

export function StorefrontView({
  products,
  lang,
  wishlist,
  selectedCategory,
  searchQuery,
  sortBy,
  catalogRef,
  onCategoryChange,
  onSearchChange,
  onSortChange,
  onToggleWishlist,
  onOpenDetail,
  onQuickAdd,
  onOpenManage,
}: StorefrontViewProps) {
  const t = COPY[lang];
  const stories = CUSTOMER_STORIES_I18N[lang];
  const storiesRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = storiesRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      el?.querySelectorAll('.reveal-card').forEach((n) => n.classList.add('is-visible'));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 },
    );
    el.querySelectorAll('.reveal-card').forEach((n) => observer.observe(n));
    return () => observer.disconnect();
  }, [lang]);

  const filteredProducts = filterAndSortProducts(products, {
    category: selectedCategory,
    searchQuery,
    sortBy,
  });

  const scrollToCatalog = () => {
    catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <main className="max-w-[1200px] mx-auto px-4 md:px-6 pb-20 space-y-16 md:space-y-20">
      {/* Section 1: Hero Split */}
      <section className="pt-8 md:pt-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center gap-5 md:gap-6 py-2">
            <p className="text-xs font-bold text-accent-gradient w-fit animate-enter">
              {t.heroKicker}
            </p>

            <h1 className="font-display text-[clamp(2rem,4vw,3.35rem)] font-bold text-[#06071b] dark:text-[#e8f2f8] leading-[1.15] tracking-tight animate-enter-delay-1">
              {t.heroTitle}
            </h1>

            <p className="text-[15px] text-[#3e405e] dark:text-[#9bb5c4] leading-relaxed max-w-[46ch] animate-enter-delay-2">
              {t.heroSubtitle}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2 animate-enter-delay-2">
              <button
                type="button"
                onClick={scrollToCatalog}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full btn-gradient text-sm font-semibold active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
              >
                <span>{t.heroCtaPrimary}</span>
                {lang === 'ar' ? (
                  <ArrowLeft className="w-4 h-4" />
                ) : (
                  <ArrowRight className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={onOpenManage}
                className="text-sm font-semibold text-[#06071b] dark:text-[#e8f2f8] underline underline-offset-4 decoration-[#c5c9e8] dark:decoration-[#375361] hover:decoration-[#dd5b9f] dark:hover:decoration-[#c894ec] hover:text-[#b5387b] dark:hover:text-[#c894ec] transition-colors cursor-pointer whitespace-nowrap py-2"
              >
                {t.heroCtaSecondary}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-2 border-t border-[#dcdef2]/60 dark:border-[#96c8e0]/12 text-xs text-[#3e405e] dark:text-[#9bb5c4] animate-enter-delay-2">
              <span>{lang === 'ar' ? 'توصيل لجميع المحافظات' : 'Iraq-wide delivery'}</span>
              <span aria-hidden="true">·</span>
              <span>{lang === 'ar' ? 'معاينة عند الاستلام' : 'Inspect on arrival'}</span>
              <span aria-hidden="true">·</span>
              <span>{lang === 'ar' ? 'ضمان استرجاع 14 يوم' : '14-day returns'}</span>
            </div>
          </div>

          <div className="lg:col-span-7 relative rounded-3xl overflow-hidden p-2 glass-surface border aspect-[16/10] lg:aspect-auto lg:min-h-[430px]">
            <div className="w-full h-full rounded-[20px] overflow-hidden bg-[#eef0fb]/50 dark:bg-[#0c181e]/60">
              <SafeImage
                src={HERO_IMAGE_URL}
                alt={t.brand}
                loading="eager"
                fallbackLabel={t.brand}
                className="w-full h-full object-cover animate-hero-media"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Featured Collection Grid */}
      <section ref={catalogRef} id="catalog" className="scroll-mt-24 space-y-7 md:space-y-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#dcdef2] dark:border-[#1d313b]">
          <div className="space-y-1">
            <h2 className="font-display text-2xl md:text-3xl font-bold text-[#06071b] dark:text-[#e8f2f8]">
              {t.catalogTitle}
            </h2>
            <p className="text-sm text-[#3e405e] dark:text-[#9bb5c4] tabular-nums">
              {t.catalogCount(filteredProducts.length)}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative">
              <Search
                className={`w-4 h-4 text-[#5c5f80] dark:text-[#9bb5c4] absolute ${
                  lang === 'ar' ? 'right-3' : 'left-3'
                } top-1/2 -translate-y-1/2 pointer-events-none`}
              />
              <label htmlFor="catalog-search" className="sr-only">
                {t.searchAria}
              </label>
              <input
                id="catalog-search"
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={t.searchPlaceholder}
                className={`w-full sm:w-64 h-10 ${
                  lang === 'ar' ? 'pr-9 pl-4' : 'pl-9 pr-4'
                } rounded-full glass-control text-sm text-[#06071b] dark:text-[#e8f2f8] placeholder:text-[#5c5f80] dark:placeholder:text-[#9bb5c4] focus:border-[#333bd5] dark:focus:border-[#96c8e0] outline-none`}
              />
            </div>

            <div className="relative">
              <label htmlFor="catalog-sort" className="sr-only">
                {t.sortAria}
              </label>
              <select
                id="catalog-sort"
                value={sortBy}
                onChange={(e) =>
                  onSortChange(e.target.value as 'featured' | 'price-asc' | 'price-desc' | 'rating')
                }
                className={`w-full sm:w-auto appearance-none h-10 ${
                  lang === 'ar' ? 'pr-4 pl-9' : 'pl-4 pr-9'
                } rounded-full glass-control text-sm text-[#06071b] dark:text-[#e8f2f8] focus:border-[#333bd5] dark:focus:border-[#96c8e0] outline-none cursor-pointer`}
              >
                <option value="featured">{t.sortFeatured}</option>
                <option value="price-asc">{t.sortPriceAsc}</option>
                <option value="price-desc">{t.sortPriceDesc}</option>
                <option value="rating">{t.sortRating}</option>
              </select>
              <ChevronDown
                aria-hidden="true"
                className={`w-4 h-4 text-[#3e405e] dark:text-[#9bb5c4] absolute ${
                  lang === 'ar' ? 'left-3' : 'right-3'
                } top-1/2 -translate-y-1/2 pointer-events-none`}
              />
            </div>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div
          role="tablist"
          aria-label={t.tableCategory}
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          {CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => onCategoryChange(category)}
                className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  active
                    ? 'btn-gradient'
                    : 'glass-control text-[#3e405e] hover:brightness-95 dark:text-[#9bb5c4] dark:hover:text-[#e8f2f8]'
                }`}
              >
                {CATEGORY_LABELS_I18N[lang][category]}
              </button>
            );
          })}
        </div>

        {filteredProducts.length === 0 ? (
          <div className="surface-card-gradient border border-[#dcdef2] dark:border-[#1d313b] rounded-3xl p-12 text-center space-y-3">
            <h3 className="font-display text-lg font-semibold text-[#06071b] dark:text-[#e8f2f8]">
              {t.emptySearchTitle}
            </h3>
            <p className="text-sm text-[#3e405e] dark:text-[#9bb5c4]">{t.emptySearchDesc}</p>
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                onCategoryChange('all');
              }}
              className="mt-2 px-5 py-2.5 rounded-full btn-gradient text-xs font-semibold transition-all cursor-pointer"
            >
              {t.showAllProducts}
            </button>
          </div>
        ) : (
          <div
            data-testid="product-grid"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-7"
          >
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                lang={lang}
                isWishlisted={wishlist.includes(product.id)}
                onToggleWishlist={onToggleWishlist}
                onOpenDetail={onOpenDetail}
                onQuickAdd={onQuickAdd}
              />
            ))}
          </div>
        )}
      </section>

      {/* Section 3: Customer Stories */}
      <section
        ref={storiesRef}
        className="pt-10 border-t border-[#dcdef2] dark:border-[#1d313b] space-y-10"
      >
        <div className="max-w-2xl space-y-2 reveal-card">
          <h2 className="font-display text-2xl md:text-3xl font-bold text-[#06071b] dark:text-[#e8f2f8]">
            {t.storiesTitle}
          </h2>
          <p className="text-sm text-[#3e405e] dark:text-[#9bb5c4] leading-relaxed">
            {t.storiesSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {stories.map((story, idx) => (
            <figure
              key={story.author}
              className="reveal-card glass-surface border rounded-3xl flex flex-col gap-4 p-6"
              style={{ transitionDelay: `${idx * 65}ms` }}
            >
              <blockquote className="text-sm text-[#06071b] dark:text-[#e8f2f8] leading-relaxed flex-1">
                “{story.quote}”
              </blockquote>
              <figcaption className="text-xs text-[#3e405e] dark:text-[#9bb5c4]">
                <span className="font-semibold text-[#06071b] dark:text-[#e8f2f8]">
                  {story.author}
                </span>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span>{story.role}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
    </main>
  );
}
