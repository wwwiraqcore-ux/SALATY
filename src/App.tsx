import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { AuthGateView } from './components/AuthGateView';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { ManageProductsView } from './components/ManageProductsView';
import { OrdersView } from './components/OrdersView';
import { ProductDetailModal } from './components/ProductDetailModal';
import { RouletteModal } from './components/RouletteModal';
import { StorefrontView } from './components/StorefrontView';
import { WorkspaceView } from './components/WorkspaceView';
import { checkIsAdmin, type AuthenticatedMember } from './services/authService';
import {
  DEFAULT_LOCAL_NOTES,
  getLocalizedProduct,
  SEED_IQD_PRICE_MAP,
  SEED_PRODUCTS,
} from './data/seedProducts';
import { Language, Theme } from './i18n/translations';
import {
  clearWorkspaceAccessToken,
  signInWithGooglePopup,
  signOutUser,
  subscribeToAuth,
  testFirestoreConnection,
} from './lib/firebase';
import {
  buildDocId,
  createNoteInFirestore,
  createOrderInFirestore,
  createProductInFirestore,
  deleteNoteFromFirestore,
  deleteProductFromFirestore,
  fetchNotesFromFirestore,
  fetchOrdersFromFirestore,
  fetchProductsFromFirestore,
  updateNoteInFirestore,
  updateOrderStatusInFirestore,
  updateProductInFirestore,
} from './services/storeService';
import {
  AppView,
  CartItem,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
  ProductCategory,
  ShippingDetails,
  StoreNote,
} from './types/commerce';
import { calculateCartTotals, formatCurrency, generateOrderNumber } from './utils/commerce';

const STORAGE_KEYS = {
  cart: 'salaty_cart_iqd_v2',
  wishlist: 'salaty_wishlist_v1',
  localProducts: 'salaty_products_iqd_v2',
  localOrders: 'salaty_orders_v1',
  localNotes: 'salaty_notes_v1',
  lang: 'salaty_lang_v1',
  theme: 'salaty_theme_v1',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted sandboxes
  }
}

function readInitialTheme(): Theme {
  const saved = readStorage<string>(STORAGE_KEYS.theme, '');
  if (saved === 'dark' || saved === 'light') return saved;
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

function readInitialLang(): Language {
  const saved = readStorage<string>(STORAGE_KEYS.lang, 'ar');
  return saved === 'en' ? 'en' : 'ar';
}

function SalatyApp() {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  // In-memory ONLY: never persisted in localStorage/sessionStorage
  const [workspaceToken, setWorkspaceToken] = useState<string | null>(null);
  const [_memberToken, setMemberToken] = useState<string | null>(null);
  const [approvedMember, setApprovedMember] = useState<AuthenticatedMember | null>(null);
  const [activeView, setActiveView] = useState<AppView>('store');
  const [showPromoBanner, setShowPromoBanner] = useState(true);
  const [lang, setLang] = useState<Language>(readInitialLang);
  const [theme, setTheme] = useState<Theme>(readInitialTheme);

  const [products, setProducts] = useState<Product[]>(() =>
    readStorage<Product[]>(STORAGE_KEYS.localProducts, SEED_PRODUCTS),
  );
  const [orders, setOrders] = useState<Order[]>(() =>
    readStorage<Order[]>(STORAGE_KEYS.localOrders, []),
  );
  const [notes, setNotes] = useState<StoreNote[]>(() =>
    readStorage<StoreNote[]>(STORAGE_KEYS.localNotes, DEFAULT_LOCAL_NOTES),
  );
  const [cart, setCart] = useState<CartItem[]>(() =>
    readStorage<CartItem[]>(STORAGE_KEYS.cart, []),
  );
  const [wishlist, setWishlist] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.wishlist, []),
  );

  const [selectedCategory, setSelectedCategory] = useState<ProductCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'rating'>('featured');

  const [activeProductId, setActiveProductId] = useState<string | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isRouletteOpen, setIsRouletteOpen] = useState(false);
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const catalogRef = useRef<HTMLElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  // Sync document language, reading direction, and dark class
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    writeStorage(STORAGE_KEYS.lang, lang);
  }, [lang]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    writeStorage(STORAGE_KEYS.theme, theme);
  }, [theme]);

  // Persist lightweight client state cleanly
  useEffect(() => writeStorage(STORAGE_KEYS.cart, cart), [cart]);
  useEffect(() => writeStorage(STORAGE_KEYS.wishlist, wishlist), [wishlist]);
  useEffect(() => {
    if (!user) writeStorage(STORAGE_KEYS.localProducts, products);
  }, [products, user]);
  useEffect(() => {
    if (!user) writeStorage(STORAGE_KEYS.localOrders, orders);
  }, [orders, user]);
  useEffect(() => {
    if (!user) writeStorage(STORAGE_KEYS.localNotes, notes);
  }, [notes, user]);

  // Boot connectivity check + load public Firestore catalog
  useEffect(() => {
    let active = true;
    testFirestoreConnection().then(async (online) => {
      if (!online || !active) return;
      try {
        const cloudProducts = await fetchProductsFromFirestore();
        if (!active || cloudProducts.length === 0) return;
        const merged = cloudProducts.map((cp) => {
          const iqdOverride = SEED_IQD_PRICE_MAP[cp.id];
          if (iqdOverride && cp.price < 2_000) {
            return {
              ...cp,
              price: iqdOverride.price,
              compareAtPrice: iqdOverride.compareAtPrice,
            };
          }
          return cp;
        });
        for (const seed of SEED_PRODUCTS) {
          if (!merged.some((p) => p.id === seed.id)) merged.push(seed);
        }
        setProducts(merged);
      } catch {
        // Keep fast local catalog available
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Auth listener + private Firestore sync for orders & notes + server-side admin verification
  useEffect(() => {
    return subscribeToAuth(async (signedInUser, token) => {
      setUser(signedInUser);
      setWorkspaceToken(token);
      if (!signedInUser) {
        setIsAdmin(false);
        return;
      }
      try {
        const idToken = await signedInUser.getIdToken();
        const adminStatus = await checkIsAdmin(idToken);
        setIsAdmin(adminStatus);
        const [cloudOrders, cloudNotes] = await Promise.all([
          fetchOrdersFromFirestore(signedInUser, adminStatus),
          fetchNotesFromFirestore(signedInUser),
        ]);
        setOrders(cloudOrders);
        setNotes(cloudNotes);
      } catch {
        notify(
          lang === 'ar'
            ? 'تم تسجيل الدخول، تعذرت مزامنة بعض السجلات السحابية مؤقتاً.'
            : 'Signed in, though some cloud records could not sync right now.',
        );
      }
    });
  }, [notify, lang]);

  const localizedProducts = useMemo(
    () => products.map((p) => getLocalizedProduct(p, lang)),
    [products, lang],
  );

  const activeProduct = useMemo(
    () =>
      activeProductId
        ? localizedProducts.find((p) => p.id === activeProductId) || null
        : null,
    [activeProductId, localizedProducts],
  );

  const handleClearWorkspaceToken = useCallback(() => {
    clearWorkspaceAccessToken();
    setWorkspaceToken(null);
  }, []);

  const handleSignIn = async () => {
    try {
      const result = await signInWithGooglePopup();
      setUser(result.user);
      setWorkspaceToken(result.accessToken);
      notify(
        lang === 'ar'
          ? 'مرحباً بك في سلتي! تم تسجيل الدخول بنجاح.'
          : 'Welcome to Salaty! Signed in successfully.',
      );
    } catch {
      notify(
        lang === 'ar'
          ? 'تم إلغاء تسجيل الدخول أو حُظرت النافذة المنبثقة.'
          : 'Sign-in was cancelled or blocked by the browser.',
      );
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setUser(null);
    setIsAdmin(false);
    setWorkspaceToken(null);
    setMemberToken(null);
    setApprovedMember(null);
    setOrders(readStorage<Order[]>(STORAGE_KEYS.localOrders, []));
    setNotes(readStorage<StoreNote[]>(STORAGE_KEYS.localNotes, DEFAULT_LOCAL_NOTES));
    notify(lang === 'ar' ? 'تم تسجيل الخروج.' : 'Signed out.');
  };

  const handleMemberAuthenticated = useCallback(
    (token: string, member: AuthenticatedMember) => {
      setMemberToken(token);
      setApprovedMember(member);
      setActiveView('manage');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      notify(
        lang === 'ar'
          ? `مرحباً ${member.name}! تم فتح إدارة المتجر بنجاح.`
          : `Welcome ${member.name}! Store Management unlocked.`,
      );
    },
    [lang, notify],
  );

  const handleAddToCart = (product: Product, variant?: string, quantity = 1) => {
    if (product.stock <= 0) {
      notify(
        lang === 'ar'
          ? 'هذا المنتج غير متوفر في المخزون حالياً.'
          : 'This product is currently out of stock.',
      );
      return;
    }
    const chosenVariant =
      variant || product.variants[0] || (lang === 'ar' ? 'النسخة القياسية' : 'Standard');
    setCart((prev) => {
      const idx = prev.findIndex(
        (item) => item.productId === product.id && item.variant === chosenVariant,
      );
      if (idx >= 0) {
        const next = [...prev];
        const nextQty = Math.min(product.stock, next[idx].quantity + quantity);
        next[idx] = { ...next[idx], quantity: nextQty };
        return next;
      }
      return [
        ...prev,
        {
          productId: product.id,
          title: product.title,
          brand: product.brand,
          price: product.price,
          quantity: Math.min(product.stock, quantity),
          variant: chosenVariant,
          imageUrl: product.imageUrl,
          stock: product.stock,
        },
      ];
    });
    notify(
      lang === 'ar'
        ? `تمت إضافة "${product.title}" إلى السلة.`
        : `Added "${product.title}" to cart.`,
    );
  };

  const handleUpdateCartQuantity = (productId: string, variant: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId || item.variant !== variant) return item;
          const nextQty = item.quantity + delta;
          if (nextQty <= 0) return null;
          return { ...item, quantity: Math.min(item.stock, nextQty) };
        })
        .filter((x): x is CartItem => x !== null),
    );
  };

  const handleRemoveCartItem = (productId: string, variant: string) => {
    setCart((prev) =>
      prev.filter((item) => !(item.productId === productId && item.variant === variant)),
    );
  };

  const handleToggleWishlist = (productId: string) => {
    setWishlist((prev) => {
      const exists = prev.includes(productId);
      notify(
        exists
          ? lang === 'ar'
            ? 'تمت الإزالة من المفضلة.'
            : 'Removed from wishlist.'
          : lang === 'ar'
            ? 'تم الحفظ في المفضلة.'
            : 'Saved to wishlist.',
      );
      return exists ? prev.filter((id) => id !== productId) : [...prev, productId];
    });
  };

  const handleSubmitOrder = async (payload: {
    shipping: ShippingDetails;
    paymentMethod: PaymentMethod;
    cardLast4?: string;
  }) => {
    if (cart.length === 0) return;
    setIsSubmittingOrder(true);
    try {
      const totals = calculateCartTotals(cart, promoCodeInput);
      const order: Order = {
        id: buildDocId('ord'),
        orderNumber: generateOrderNumber(),
        buyerUid: user?.uid || 'guest-local',
        buyerEmail: user?.email || 'guest@salaty.local',
        items: cart.map((item) => ({
          productId: item.productId,
          title: item.title,
          price: item.price,
          quantity: item.quantity,
          variant: item.variant,
          imageUrl: item.imageUrl,
        })),
        subtotal: totals.subtotal,
        discount: totals.discount,
        promoCode: totals.promoCode,
        shippingFee: totals.shippingFee,
        total: totals.total,
        paymentMethod: payload.paymentMethod,
        ...(payload.cardLast4 ? { cardLast4: payload.cardLast4 } : {}),
        shipping: payload.shipping,
        status: 'pending',
        createdAtMs: Date.now(),
      };

      if (user) {
        await createOrderInFirestore(order);
      }

      setOrders((prev) => [order, ...prev]);
      setProducts((prev) =>
        prev.map((prod) => {
          const ordered = cart
            .filter((i) => i.productId === prod.id)
            .reduce((sum, i) => sum + i.quantity, 0);
          if (ordered <= 0) return prod;
          return { ...prod, stock: Math.max(0, prod.stock - ordered) };
        }),
      );
      setCart([]);
      setPromoCodeInput('');
      setConfirmedOrder(order);
      notify(
        lang === 'ar'
          ? `تم تأكيد طلبك ${order.orderNumber} بنجاح.`
          : `Order ${order.orderNumber} confirmed.`,
      );
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  const handleCreateProduct = async (
    productData: Omit<Product, 'id' | 'createdAt' | 'updatedAt' | 'rating' | 'reviewCount'>,
  ) => {
    const newProduct: Product = {
      ...productData,
      id: buildDocId('prod'),
      rating: 4.9,
      reviewCount: 1,
    };
    if (user) {
      await createProductInFirestore(newProduct);
    }
    setProducts((prev) => [newProduct, ...prev]);
    notify(
      lang === 'ar'
        ? `تم نشر المنتج "${newProduct.title}" بنجاح.`
        : `Published "${newProduct.title}".`,
    );
  };

  const handleUpdateProduct = async (
    productId: string,
    updates: Partial<
      Pick<
        Product,
        | 'title'
        | 'brand'
        | 'category'
        | 'price'
        | 'compareAtPrice'
        | 'stock'
        | 'imageUrl'
        | 'description'
        | 'specs'
        | 'variants'
        | 'featured'
        | 'sku'
      >
    >,
  ) => {
    if (user) {
      await updateProductInFirestore(productId, updates);
    }
    setProducts((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, ...updates } : p)),
    );
    notify(lang === 'ar' ? 'تم تحديث بيانات المنتج.' : 'Product updated.');
  };

  const handleDeleteProduct = async (productId: string) => {
    if (user) {
      await deleteProductFromFirestore(productId);
    }
    setProducts((prev) => prev.filter((p) => p.id !== productId));
    setCart((prev) => prev.filter((item) => item.productId !== productId));
    notify(lang === 'ar' ? 'تم حذف المنتج من المتجر.' : 'Product deleted.');
  };

  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    if (user) {
      await updateOrderStatusInFirestore(orderId, status);
    }
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
    notify(lang === 'ar' ? 'تم تحديث حالة الطلب.' : 'Order status updated.');
  };

  const handleCreateNote = async (
    noteData: Omit<StoreNote, 'id' | 'ownerUid' | 'updatedAtMs' | 'createdAt' | 'updatedAt'>,
  ) => {
    const newNote: StoreNote = {
      ...noteData,
      id: buildDocId('note'),
      ownerUid: user?.uid || 'local',
      updatedAtMs: Date.now(),
    };
    if (user) {
      await createNoteInFirestore(newNote);
    }
    setNotes((prev) => [newNote, ...prev]);
  };

  const handleUpdateNote = async (
    noteId: string,
    updates: Partial<Pick<StoreNote, 'title' | 'body' | 'checklist' | 'category' | 'pinned'>>,
  ) => {
    const updatedAtMs = Date.now();
    if (user) {
      await updateNoteInFirestore(noteId, { ...updates, updatedAtMs });
    }
    setNotes((prev) =>
      prev
        .map((n) => (n.id === noteId ? { ...n, ...updates, updatedAtMs } : n))
        .sort((a, b) => {
          if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
          return b.updatedAtMs - a.updatedAtMs;
        }),
    );
  };

  const handleDeleteNote = async (noteId: string) => {
    if (user) {
      await deleteNoteFromFirestore(noteId);
    }
    setNotes((prev) => prev.filter((n) => n.id !== noteId));
    notify(lang === 'ar' ? 'تم حذف الملاحظة.' : 'Note deleted.');
  };

  const handleSaveProductToNotes = async (product: Product) => {
    await handleCreateNote({
      title: lang === 'ar' ? `متابعة: ${product.title}` : `Track: ${product.title}`,
      body:
        lang === 'ar'
          ? `${product.brand} — السعر الحالي ${formatCurrency(product.price, 'ar')} (${product.sku})`
          : `${product.brand} — Current price ${formatCurrency(product.price, 'en')} (${product.sku})`,
      checklist: [
        {
          id: `chk-${Date.now()}-1`,
          text: lang === 'ar' ? 'مقارنة الخيارات المتوفرة' : 'Compare available variants',
          checked: false,
        },
        {
          id: `chk-${Date.now()}-2`,
          text:
            lang === 'ar'
              ? 'إضافة إلى السلة قبل نفاد الكمية'
              : 'Add to cart before stock runs low',
          checked: false,
        },
      ],
      category: 'shopping',
      pinned: false,
    });
    notify(
      lang === 'ar'
        ? `تم حفظ "${product.title}" في ملاحظات التسوق.`
        : `Saved "${product.title}" to shopping notes.`,
    );
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const canManageStore = Boolean(isAdmin || approvedMember);

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="min-h-screen flex flex-col bg-canvas-gradient text-[#06071b] dark:text-[#e8f2f8] transition-colors"
    >
      <Header
        activeView={activeView}
        lang={lang}
        theme={theme}
        cartCount={cartCount}
        showPromoBanner={showPromoBanner}
        canManageStore={canManageStore}
        onNavigate={setActiveView}
        onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
        onToggleLang={() => setLang((prev) => (prev === 'ar' ? 'en' : 'ar'))}
        onOpenRoulette={() => setIsRouletteOpen(true)}
        onOpenCart={() => setIsCartOpen(true)}
        onDismissBanner={() => setShowPromoBanner(false)}
        onScrollToCatalog={() =>
          catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }
      />

      <div className="flex-1">
        {activeView === 'store' ? (
          <StorefrontView
            products={localizedProducts}
            wishlist={wishlist}
            selectedCategory={selectedCategory}
            searchQuery={searchQuery}
            sortBy={sortBy}
            lang={lang}
            catalogRef={catalogRef}
            onCategoryChange={setSelectedCategory}
            onSearchChange={setSearchQuery}
            onSortChange={setSortBy}
            onToggleWishlist={handleToggleWishlist}
            onOpenDetail={(p) => setActiveProductId(p.id)}
            onQuickAdd={(product) => handleAddToCart(product)}
            onOpenManage={() => {
              setActiveView('manage');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        ) : null}

        {activeView === 'manage' ? (
          canManageStore ? (
            <ManageProductsView
              products={products}
              orders={orders}
              user={user}
              approvedMember={approvedMember}
              workspaceToken={workspaceToken}
              lang={lang}
              isAdmin={isAdmin}
              onSignIn={handleSignIn}
              onNotify={notify}
              onCreateProduct={handleCreateProduct}
              onUpdateProduct={handleUpdateProduct}
              onDeleteProduct={handleDeleteProduct}
              onUpdateOrderStatus={handleUpdateOrderStatus}
            />
          ) : (
            <AuthGateView
              lang={lang}
              onGoogleSignIn={handleSignIn}
              onMemberAuthenticated={handleMemberAuthenticated}
              onNotify={notify}
            />
          )
        ) : null}

        {activeView === 'orders' ? (
          <OrdersView
            orders={orders}
            lang={lang}
            onBrowseStore={() => setActiveView('store')}
            onCancelOrder={(orderId) => handleUpdateOrderStatus(orderId, 'cancelled')}
          />
        ) : null}

        {activeView === 'workspace' ? (
          <WorkspaceView
            user={user}
            workspaceToken={workspaceToken}
            lang={lang}
            products={localizedProducts}
            orders={orders}
            notes={notes}
            onSignIn={handleSignIn}
            onClearWorkspaceToken={handleClearWorkspaceToken}
            onCreateNote={handleCreateNote}
            onUpdateNote={handleUpdateNote}
            onDeleteNote={handleDeleteNote}
            onNotify={notify}
          />
        ) : null}
      </div>

      <Footer
        user={user}
        approvedMember={approvedMember}
        canManageStore={canManageStore}
        lang={lang}
        onNavigate={(view) => {
          setActiveView(view);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

      <ProductDetailModal
        product={activeProduct}
        lang={lang}
        isWishlisted={activeProduct ? wishlist.includes(activeProduct.id) : false}
        onClose={() => setActiveProductId(null)}
        onToggleWishlist={handleToggleWishlist}
        onAddToCart={handleAddToCart}
        onSaveToNotes={handleSaveProductToNotes}
      />

      <CartDrawer
        isOpen={isCartOpen}
        lang={lang}
        items={cart}
        promoCodeInput={promoCodeInput}
        onPromoChange={setPromoCodeInput}
        onClose={() => setIsCartOpen(false)}
        onUpdateQuantity={handleUpdateCartQuantity}
        onRemoveItem={handleRemoveCartItem}
        onCheckout={() => {
          setIsCartOpen(false);
          setConfirmedOrder(null);
          setIsCheckoutOpen(true);
        }}
      />

      <CheckoutModal
        isOpen={isCheckoutOpen}
        lang={lang}
        items={cart}
        promoCode={promoCodeInput}
        defaultEmail={user?.email || ''}
        defaultName={user?.displayName || ''}
        isSubmitting={isSubmittingOrder}
        confirmedOrder={confirmedOrder}
        onClose={() => {
          setIsCheckoutOpen(false);
          setConfirmedOrder(null);
        }}
        onSubmitOrder={handleSubmitOrder}
        onViewOrders={() => {
          setIsCheckoutOpen(false);
          setConfirmedOrder(null);
          setActiveView('orders');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      <RouletteModal
        isOpen={isRouletteOpen}
        lang={lang}
        theme={theme}
        onClose={() => setIsRouletteOpen(false)}
      />

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 ${lang === 'ar' ? 'right-5' : 'left-5'} z-[70] bg-[#06071b]/82 text-[#f9fafe] dark:bg-[#e8f2f8]/88 dark:text-[#050d10] backdrop-blur-xl px-4 py-3 rounded-3xl text-xs font-medium shadow-lg animate-toast max-w-xs border border-white/20 dark:border-white/40`}
        >
          {toast}
        </div>
      ) : null}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SalatyApp />
    </ErrorBoundary>
  );
}
