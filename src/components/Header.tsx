import { Globe, Moon, ShoppingBag, Sun, X } from 'lucide-react';
import { AppView } from '../types/commerce';
import { COPY, Language, Theme } from '../i18n/translations';

interface HeaderProps {
  activeView: AppView;
  lang: Language;
  theme: Theme;
  cartCount: number;
  showPromoBanner: boolean;
  canManageStore: boolean;
  onNavigate: (view: AppView) => void;
  onToggleTheme: () => void;
  onToggleLang: () => void;
  onOpenRoulette: () => void;
  onOpenCart: () => void;
  onDismissBanner: () => void;
  onScrollToCatalog: () => void;
}

function MiniRouletteIcon({ isDark }: { isDark: boolean }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="roulette-icon-spin block"
    >
      <circle cx="12" cy="12" r="10.5" fill={isDark ? '#0c181e' : '#f9fafe'} stroke={isDark ? '#96c8e0' : '#333bd5'} strokeWidth="1.2" />
      <path d="M12 12 L12 2.2 A9.8 9.8 0 0 1 21.8 12 Z" fill={isDark ? '#462888' : '#333bd5'} />
      <path d="M12 12 L21.8 12 A9.8 9.8 0 0 1 12 21.8 Z" fill={isDark ? '#96c8e0' : '#e788dd'} />
      <path d="M12 12 L12 21.8 A9.8 9.8 0 0 1 2.2 12 Z" fill={isDark ? '#9950cb' : '#dd5b9f'} />
      <path d="M12 12 L2.2 12 A9.8 9.8 0 0 1 12 2.2 Z" fill={isDark ? '#1a3340' : '#dfe3fa'} />
      <circle cx="12" cy="12" r="3" fill={isDark ? '#e8f2f8' : '#f9fafe'} stroke={isDark ? '#050d10' : '#06071b'} strokeWidth="1" />
    </svg>
  );
}

export function Header({
  activeView,
  lang,
  theme,
  cartCount,
  showPromoBanner,
  canManageStore,
  onNavigate,
  onToggleTheme,
  onToggleLang,
  onOpenRoulette,
  onOpenCart,
  onDismissBanner,
  onScrollToCatalog,
}: HeaderProps) {
  const t = COPY[lang];

  const navItems: { id: AppView | 'catalog'; label: string }[] = [
    { id: 'store', label: t.nav.store },
    { id: 'catalog', label: t.nav.catalog },
    { id: 'manage', label: canManageStore ? t.nav.manage : t.nav.login },
    { id: 'orders', label: t.nav.orders },
    { id: 'workspace', label: t.nav.workspace },
  ];

  const handleNavClick = (id: AppView | 'catalog') => {
    if (id === 'catalog') {
      onNavigate('store');
      requestAnimationFrame(() => onScrollToCatalog());
    } else {
      onNavigate(id);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="sticky top-0 z-40">
      {showPromoBanner ? (
        <div className="promo-bar-gradient text-[#f9fafe] h-7 px-4 flex items-center justify-center relative text-[11px] sm:text-xs border-b border-white/15">
          <p className="truncate px-8">
            {t.promoPrefix}{' '}
            <bdi className="font-mono font-semibold text-[#f2b6eb] dark:text-[#96c8e0] underline decoration-current/40 underline-offset-2">
              SALATY10
            </bdi>
          </p>
          <button
            type="button"
            onClick={onDismissBanner}
            aria-label={t.closePromo}
            className={`absolute ${lang === 'ar' ? 'left-2.5' : 'right-2.5'} p-1 text-[#f9fafe]/75 hover:text-white transition-colors cursor-pointer`}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : null}

      <header className="glass-header border-b transition-colors">
        <div className="max-w-[1200px] mx-auto px-3 sm:px-4 md:px-6 h-14 md:h-16 flex items-center justify-between gap-4 md:gap-8">
          {/* Zone 1: Single-line brand wordmark */}
          <button
            type="button"
            onClick={() => handleNavClick('store')}
            className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#06071b] dark:text-[#e8f2f8] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.brand}
          </button>

          {/* Zone 2: 5 clean single-line navigation links */}
          <nav
            aria-label={lang === 'ar' ? 'التنقل الرئيسي' : 'Primary navigation'}
            className="hidden md:flex items-center gap-6 lg:gap-7 text-sm font-medium text-[#3e405e] dark:text-[#9bb5c4]"
          >
            {navItems.map((item) => {
              const isActive = item.id !== 'catalog' && activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'text-[#06071b] dark:text-[#e8f2f8] font-semibold'
                      : 'hover:text-[#06071b] dark:hover:text-[#e8f2f8]'
                  }`}
                >
                  {item.label}
                  {isActive ? (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 inset-x-0 h-[2.5px] rounded-full accent-line-gradient"
                    />
                  ) : null}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Roulette + Language + Theme + Cart */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenRoulette}
              aria-label={t.openRouletteAria}
              title={t.openRouletteAria}
              data-testid="roulette-trigger"
              className="group relative inline-flex items-center justify-center w-9 h-9 rounded-full glass-control hover:border-[#333bd5] dark:hover:border-[#96c8e0] active:scale-95 transition-all shrink-0 cursor-pointer"
            >
              <MiniRouletteIcon isDark={theme === 'dark'} />
            </button>

            <button
              type="button"
              onClick={onToggleLang}
              aria-label={t.switchLangAria}
              className="inline-flex items-center justify-center gap-1 h-9 px-3 rounded-full glass-control text-[#06071b] dark:text-[#e8f2f8] text-xs font-semibold hover:brightness-95 dark:hover:brightness-110 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 shrink-0" />
              <span>{lang === 'ar' ? 'EN' : 'ع'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? t.toggleThemeLight : t.toggleThemeDark}
              className="inline-flex items-center justify-center w-9 h-9 rounded-full glass-control text-[#06071b] dark:text-[#e8f2f8] hover:brightness-95 dark:hover:brightness-110 transition-all shrink-0 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-[#FCD34D]" />
              ) : (
                <Moon className="w-4 h-4 text-[#3e405e]" />
              )}
            </button>

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={t.openCartAria(cartCount)}
              className="inline-flex items-center gap-1.5 sm:gap-2 h-9 px-3.5 sm:px-4 rounded-full btn-gradient text-xs sm:text-sm font-semibold active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{t.cartBtn}</span>
              <span
                data-testid="cart-count"
                className="font-mono tabular-nums text-[11px] bg-black/15 dark:bg-[#050d10]/25 px-1.5 py-0.5 rounded-full"
              >
                {cartCount}
              </span>
            </button>
          </div>
        </div>

        {/* Compact mobile navigation row */}
        <nav
          aria-label={lang === 'ar' ? 'التنقل للهاتف' : 'Mobile navigation'}
          className="md:hidden flex items-center gap-1 px-3 py-1.5 overflow-x-auto border-t border-white/40 dark:border-[#96c8e0]/12"
        >
          {navItems.map((item) => {
            const isActive = item.id !== 'catalog' && activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'btn-gradient'
                    : 'text-[#3e405e] dark:text-[#9bb5c4] hover:bg-white/40 dark:hover:bg-white/5'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>
    </div>
  );
}
