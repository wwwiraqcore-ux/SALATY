import { useState, type FormEvent } from 'react';
import { ChevronDown, Pencil, Plus, Trash2, X } from 'lucide-react';
import { Order, OrderStatus, Product, ProductCategory } from '../types/commerce';
import {
  CATEGORY_LABELS_I18N,
  COPY,
  Language,
  ORDER_STATUS_BADGE_CLASSES,
  ORDER_STATUS_I18N,
} from '../i18n/translations';
import { getLocalizedProduct } from '../data/seedProducts';
import { formatCurrency } from '../utils/commerce';
import { AdminApprovalsPanel } from './AdminApprovalsPanel';
import { ConfirmDialog } from './ConfirmDialog';
import { GoogleSignInButton } from './GoogleSignInButton';
import { SafeImage } from './SafeImage';
import type { AuthenticatedMember } from '../services/authService';
import type { User } from 'firebase/auth';

interface ManageProductsViewProps {
  products: Product[];
  orders: Order[];
  user: User | null;
  approvedMember: AuthenticatedMember | null;
  workspaceToken: string | null;
  lang: Language;
  isAdmin: boolean;
  onSignIn: () => void;
  onNotify: (msg: string) => void;
  onCreateProduct: (
    product: Omit<Product, 'id' | 'createdAt' | 'updatedAt' | 'rating' | 'reviewCount'>,
  ) => Promise<void>;
  onUpdateProduct: (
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
  ) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
}

const IMAGE_PRESETS = [
  { ar: 'سماعة', en: 'Headphones', url: '/src/assets/images/prod_headphones_1798397370007.jpg' },
  { ar: 'قهوة', en: 'Espresso', url: '/src/assets/images/prod_espresso_maker_1798397369728.jpg' },
  { ar: 'ساعة', en: 'Watch', url: '/src/assets/images/prod_mechanical_watch_1798397371498.jpg' },
  { ar: 'حقيبة', en: 'Bag', url: '/src/assets/images/prod_leather_bag_1798397370891.jpg' },
  { ar: 'مصباح', en: 'Lamp', url: '/src/assets/images/prod_ceramic_lamp_1798397371536.jpg' },
  { ar: 'مكتب', en: 'Desk Set', url: '/src/assets/images/hero_luxury_showcase_1798397369749.jpg' },
];

export function ManageProductsView({
  products,
  orders,
  user,
  approvedMember,
  workspaceToken,
  lang,
  isAdmin,
  onSignIn,
  onNotify,
  onCreateProduct,
  onUpdateProduct,
  onDeleteProduct,
  onUpdateOrderStatus,
}: ManageProductsViewProps) {
  const t = COPY[lang];
  const categoryLabels = CATEGORY_LABELS_I18N[lang];
  const statusLabels = ORDER_STATUS_I18N[lang];
  const defaultVariant = lang === 'ar' ? 'النسخة القياسية' : 'Standard Edition';

  const makeInitialForm = () => ({
    title: '',
    brand: '',
    category: 'electronics' as ProductCategory,
    price: '',
    compareAtPrice: '',
    stock: '10',
    sku: '',
    imageUrl: IMAGE_PRESETS[0].url,
    description: '',
    variantsText: defaultVariant,
    specsText: '',
    featured: false,
  });

  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState(makeInitialForm);
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  const lowStockCount = products.filter((p) => p.stock <= 5).length;
  const totalRevenue = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.total, 0);

  const openCreate = () => {
    setEditingProduct(null);
    setForm({
      ...makeInitialForm(),
      sku: `SL-${Math.floor(100 + Math.random() * 900)}`,
    });
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (product: Product) => {
    setEditingProduct(product);
    setForm({
      title: product.title,
      brand: product.brand,
      category: product.category,
      price: String(product.price),
      compareAtPrice: product.compareAtPrice ? String(product.compareAtPrice) : '',
      stock: String(product.stock),
      sku: product.sku,
      imageUrl: product.imageUrl,
      description: product.description,
      variantsText: product.variants.join(lang === 'ar' ? '، ' : ', '),
      specsText: product.specs.join('\n'),
      featured: product.featured,
    });
    setFormError('');
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    const price = Number(form.price);
    const compareAtPrice = form.compareAtPrice.trim() ? Number(form.compareAtPrice) : undefined;
    const stock = Number(form.stock);

    if (form.title.trim().length < 2) {
      setFormError(
        lang === 'ar'
          ? 'أدخل اسم المنتج (حرفين على الأقل).'
          : 'Enter a product title (at least 2 characters).',
      );
      return;
    }
    if (form.brand.trim().length < 1) {
      setFormError(lang === 'ar' ? 'أدخل اسم العلامة التجارية.' : 'Enter a brand name.');
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setFormError(
        lang === 'ar'
          ? 'أدخل سعراً صحيحاً أكبر من الصفر.'
          : 'Enter a valid price greater than zero.',
      );
      return;
    }
    if (!Number.isFinite(stock) || stock < 0) {
      setFormError(
        lang === 'ar'
          ? 'أدخل كمية مخزون صحيحة (0 أو أكثر).'
          : 'Enter a valid stock quantity (0 or more).',
      );
      return;
    }
    if (form.description.trim().length < 5) {
      setFormError(
        lang === 'ar'
          ? 'أدخل وصفاً مختصراً للمنتج.'
          : 'Enter a brief product description.',
      );
      return;
    }

    const variants = form.variantsText
      .split(/[،,]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const specs = form.specsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    setIsSaving(true);
    try {
      if (editingProduct) {
        await onUpdateProduct(editingProduct.id, {
          title: form.title.trim(),
          brand: form.brand.trim(),
          category: form.category,
          price,
          ...(compareAtPrice && compareAtPrice > 0 ? { compareAtPrice } : {}),
          stock: Math.round(stock),
          sku: form.sku.trim() || editingProduct.sku,
          imageUrl: form.imageUrl.trim(),
          description: form.description.trim(),
          variants: variants.length > 0 ? variants : [defaultVariant],
          specs,
          featured: form.featured,
        });
      } else {
        await onCreateProduct({
          title: form.title.trim(),
          brand: form.brand.trim(),
          category: form.category,
          price,
          ...(compareAtPrice && compareAtPrice > 0 ? { compareAtPrice } : {}),
          stock: Math.round(stock),
          sku: form.sku.trim() || `SL-${Math.floor(100 + Math.random() * 900)}`,
          imageUrl: form.imageUrl.trim(),
          description: form.description.trim(),
          variants: variants.length > 0 ? variants : [defaultVariant],
          specs,
          featured: form.featured,
          sellerUid: user?.uid || 'local-seller',
          sellerName: user?.displayName || (lang === 'ar' ? 'بائع سلتي' : 'Salaty Seller'),
        });
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : lang === 'ar'
            ? 'تعذر حفظ المنتج.'
            : 'Could not save product.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const inputCls =
    'w-full h-10 px-3 rounded-2xl glass-control text-sm text-[#06071b] dark:text-[#e8f2f8] placeholder:text-[#5c5f80] dark:placeholder:text-[#6e8c9d] focus:border-[#333bd5] dark:focus:border-[#96c8e0] outline-none transition-colors';

  const labelCls = 'block text-xs font-medium text-[#3e405e] dark:text-[#9bb5c4] mb-1';
  const alignStart = lang === 'ar' ? 'text-right' : 'text-left';
  const alignEnd = lang === 'ar' ? 'text-left' : 'text-right';

  return (
    <main className="max-w-[1200px] mx-auto px-4 md:px-6 py-8 md:py-10 space-y-8 md:space-y-10 animate-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#dcdef2] dark:border-[#1d313b]">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#06071b] dark:text-[#e8f2f8]">
            {t.manageTitle}
          </h1>
          <p className="text-sm text-[#3e405e] dark:text-[#9bb5c4]">
            {user
              ? t.manageSignedIn(user.email || '')
              : approvedMember
                ? lang === 'ar'
                  ? `مرحباً ${approvedMember.name} · ID: ${approvedMember.id} · IP: ${approvedMember.ip}`
                  : `Welcome ${approvedMember.name} · ID: ${approvedMember.id} · IP: ${approvedMember.ip}`
                : t.manageGuest}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!user && !approvedMember ? (
            <GoogleSignInButton onClick={onSignIn} label={t.sellerSignIn} />
          ) : null}
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-5 h-11 rounded-full btn-gradient text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{t.addNewProduct}</span>
          </button>
        </div>
      </div>

      {/* Admin registration approval panel */}
      {isAdmin && user ? (
        <AdminApprovalsPanel
          adminUser={user}
          workspaceToken={workspaceToken}
          lang={lang}
          onNotify={onNotify}
        />
      ) : null}

      {/* KPI Summary Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
        <div className="surface-card-gradient border border-[#dcdef2] dark:border-[#1d313b] rounded-3xl p-5 space-y-1">
          <p className="text-xs text-[#3e405e] dark:text-[#9bb5c4]">{t.kpiProducts}</p>
          <p
            data-testid="kpi-products-count"
            dir="ltr"
            className={`font-mono tabular-nums text-2xl font-bold text-[#06071b] dark:text-[#e8f2f8] ${alignStart}`}
          >
            {products.length}
          </p>
        </div>
        <div className="surface-card-gradient border border-[#dcdef2] dark:border-[#1d313b] rounded-3xl p-5 space-y-1">
          <p className="text-xs text-[#3e405e] dark:text-[#9bb5c4]">{t.kpiLowStock}</p>
          <p
            dir="ltr"
            className={`font-mono tabular-nums text-2xl font-bold text-[#b5387b] dark:text-[#c894ec] ${alignStart}`}
          >
            {lowStockCount}
          </p>
        </div>
        <div className="surface-card-gradient border border-[#dcdef2] dark:border-[#1d313b] rounded-3xl p-5 space-y-1">
          <p className="text-xs text-[#3e405e] dark:text-[#9bb5c4]">{t.kpiOrders}</p>
          <p
            dir="ltr"
            className={`font-mono tabular-nums text-2xl font-bold text-[#06071b] dark:text-[#e8f2f8] ${alignStart}`}
          >
            {orders.length}
          </p>
        </div>
        <div className="surface-card-gradient border border-[#dcdef2] dark:border-[#1d313b] rounded-3xl p-5 space-y-1">
          <p className="text-xs text-[#3e405e] dark:text-[#9bb5c4]">{t.kpiRevenue}</p>
          <p
            dir={lang === 'ar' ? 'rtl' : 'ltr'}
            className={`font-mono tabular-nums text-xl sm:text-2xl font-bold text-[#333bd5] dark:text-[#96c8e0] ${alignStart}`}
          >
            {formatCurrency(totalRevenue, lang)}
          </p>
        </div>
      </section>

      {/* Product Management Table */}
      <section className="surface-card-gradient border border-[#dcdef2] dark:border-[#1d313b] rounded-3xl overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-[#dcdef2] dark:border-[#1d313b] flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-[#06071b] dark:text-[#e8f2f8]">
            {t.productsListTitle}
          </h2>
          <span className="text-xs text-[#3e405e] dark:text-[#9bb5c4]">
            {t.records(products.length)}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className={`w-full text-sm ${alignStart}`}>
            <thead>
              <tr className="border-b border-[#dcdef2] dark:border-[#1d313b] bg-[#eef0fb] dark:bg-[#050d10]/60 text-xs text-[#3e405e] dark:text-[#9bb5c4]">
                <th className="py-3 px-5 font-medium">{t.tableProduct}</th>
                <th className="py-3 px-4 font-medium">{t.tableCategory}</th>
                <th className="py-3 px-4 font-medium">{t.tablePrice}</th>
                <th className="py-3 px-4 font-medium">{t.tableStock}</th>
                <th className={`py-3 px-5 font-medium ${alignEnd}`}>{t.tableActions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#dcdef2]/80 dark:divide-[#1d313b]/80">
              {products.map((product) => {
                const displayProduct = getLocalizedProduct(product, lang);
                const canModify =
                  !user ||
                  isAdmin ||
                  product.sellerUid === user.uid ||
                  product.sellerUid === 'salaty-official' ||
                  product.sellerUid === 'local-seller';
                return (
                  <tr
                    key={product.id}
                    className="hover:bg-[#eef0fb]/60 dark:hover:bg-[#050d10]/40 transition-colors"
                  >
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-10 rounded-2xl overflow-hidden bg-[#eef0fb] dark:bg-[#050d10] shrink-0">
                          <SafeImage
                            src={product.imageUrl}
                            alt={displayProduct.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <p
                            dir="auto"
                            className="font-semibold text-[#06071b] dark:text-[#e8f2f8] truncate max-w-[260px]"
                          >
                            {displayProduct.title}
                          </p>
                          <p className="text-xs text-[#3e405e] dark:text-[#9bb5c4] truncate">
                            {displayProduct.brand} ·{' '}
                            <span dir="ltr" className="font-mono">
                              {product.sku}
                            </span>
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#3e405e] dark:text-[#9bb5c4] whitespace-nowrap">
                      {categoryLabels[product.category]}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        dir={lang === 'ar' ? 'rtl' : 'ltr'}
                        className="font-mono tabular-nums font-semibold text-[#06071b] dark:text-[#e8f2f8]"
                      >
                        {formatCurrency(product.price, lang)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`text-xs font-medium ${
                          product.stock <= 0
                            ? 'text-[#DC2626] dark:text-[#F87171]'
                            : product.stock <= 5
                              ? 'text-[#B45309] dark:text-[#FBBF24]'
                              : 'text-[#333bd5] dark:text-[#96c8e0]'
                        }`}
                      >
                        {product.stock <= 0 ? (
                          lang === 'ar' ? 'نفد (0)' : 'Out (0)'
                        ) : (
                          <>
                            <span dir="ltr" className="font-mono tabular-nums font-semibold">
                              {product.stock}
                            </span>{' '}
                            {lang === 'ar' ? 'قطعة' : 'left'}
                          </>
                        )}
                      </span>
                    </td>
                    <td className={`py-3.5 px-5 ${alignEnd} whitespace-nowrap`}>
                      {canModify ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(product)}
                            aria-label={
                              lang === 'ar'
                                ? `تعديل ${displayProduct.title}`
                                : `Edit ${displayProduct.title}`
                            }
                            className="p-2 rounded-2xl text-[#3e405e] dark:text-[#9bb5c4] hover:bg-[#eef0fb] dark:hover:bg-[#050d10] hover:text-[#06071b] dark:hover:text-[#e8f2f8] transition-colors cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(product)}
                            aria-label={
                              lang === 'ar'
                                ? `حذف ${displayProduct.title}`
                                : `Delete ${displayProduct.title}`
                            }
                            className="p-2 rounded-2xl text-[#5c5f80] dark:text-[#9bb5c4] hover:bg-[#FEE2E2] dark:hover:bg-[#7F1D1D]/40 hover:text-[#DC2626] dark:hover:text-[#FCA5A5] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-[#5c5f80] dark:text-[#9bb5c4]">
                          {lang === 'ar' ? 'للبائع فقط' : 'Seller only'}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Order Management Table */}
      {orders.length > 0 ? (
        <section className="surface-card-gradient border border-[#dcdef2] dark:border-[#1d313b] rounded-3xl overflow-hidden">
          <div className="px-5 sm:px-6 py-4 border-b border-[#dcdef2] dark:border-[#1d313b] flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#06071b] dark:text-[#e8f2f8]">
              {t.incomingOrdersTitle}
            </h2>
            <span className="text-xs text-[#3e405e] dark:text-[#9bb5c4]">
              {t.orderRecords(orders.length)}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className={`w-full text-sm ${alignStart}`}>
              <thead>
                <tr className="border-b border-[#dcdef2] dark:border-[#1d313b] bg-[#eef0fb] dark:bg-[#050d10]/60 text-xs text-[#3e405e] dark:text-[#9bb5c4]">
                  <th className="py-3 px-5 font-medium">{t.tableOrderNum}</th>
                  <th className="py-3 px-4 font-medium">{t.tableCustomer}</th>
                  <th className="py-3 px-4 font-medium">{t.tableTotal}</th>
                  <th className="py-3 px-5 font-medium">{t.tableStatus}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dcdef2]/80 dark:divide-[#1d313b]/80">
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td className="py-3.5 px-5">
                      <span
                        dir="ltr"
                        className="font-mono font-semibold text-[#06071b] dark:text-[#e8f2f8]"
                      >
                        {order.orderNumber}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#3e405e] dark:text-[#9bb5c4]">
                      {order.shipping.fullName} · {order.shipping.city}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        dir={lang === 'ar' ? 'rtl' : 'ltr'}
                        className="font-mono tabular-nums font-semibold text-[#06071b] dark:text-[#e8f2f8]"
                      >
                        {formatCurrency(order.total, lang)}
                      </span>
                    </td>
                    <td className="py-3.5 px-5">
                      {!user || isAdmin ? (
                        <div className="relative inline-block">
                          <select
                            aria-label={
                              lang === 'ar'
                                ? `تحديث حالة الطلب ${order.orderNumber}`
                                : `Update status for order ${order.orderNumber}`
                            }
                            value={order.status}
                            onChange={(e) =>
                              onUpdateOrderStatus(order.id, e.target.value as OrderStatus)
                            }
                            className={`appearance-none h-8 rounded-full border border-[#dcdef2] dark:border-[#1d313b] bg-[#eef0fb] dark:bg-[#050d10] text-xs font-medium text-[#06071b] dark:text-[#e8f2f8] cursor-pointer outline-none focus:border-[#333bd5] dark:focus:border-[#96c8e0] ${
                              lang === 'ar' ? 'pr-3 pl-8' : 'pl-3 pr-8'
                            }`}
                          >
                            {(Object.keys(statusLabels) as OrderStatus[]).map((status) => (
                              <option key={status} value={status}>
                                {statusLabels[status]}
                              </option>
                            ))}
                          </select>
                          <ChevronDown
                            aria-hidden="true"
                            className={`w-3.5 h-3.5 text-[#3e405e] dark:text-[#9bb5c4] absolute top-1/2 -translate-y-1/2 pointer-events-none ${
                              lang === 'ar' ? 'left-2' : 'right-2'
                            }`}
                          />
                        </div>
                      ) : (
                        <span
                          className={`inline-block px-2.5 py-1 rounded-full text-xs font-medium ${ORDER_STATUS_BADGE_CLASSES[order.status]}`}
                        >
                          {statusLabels[order.status]}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {/* Create/Edit Product Modal */}
      {formOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#06071b]/60 backdrop-blur-xs animate-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={
            editingProduct
              ? lang === 'ar'
                ? 'تعديل منتج'
                : 'Edit product'
              : t.addNewProduct
          }
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSaving) setFormOpen(false);
          }}
        >
          <form
            onSubmit={handleSubmit}
            className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto glass-modal rounded-3xl p-6 md:p-8 space-y-5 animate-modal"
          >
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label={t.close}
              className={`absolute top-4 ${lang === 'ar' ? 'left-4' : 'right-4'} w-9 h-9 rounded-full glass-control text-[#06071b] dark:text-[#e8f2f8] flex items-center justify-center hover:brightness-95 cursor-pointer`}
            >
              <X className="w-4 h-4" />
            </button>

            <h2
              className={`font-display text-xl font-bold text-[#06071b] dark:text-[#e8f2f8] ${
                lang === 'ar' ? 'pl-10' : 'pr-10'
              }`}
            >
              {editingProduct
                ? lang === 'ar'
                  ? 'تعديل بيانات المنتج'
                  : 'Edit Product Details'
                : lang === 'ar'
                  ? 'إضافة منتج جديد للبيع'
                  : 'List a New Product'}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label htmlFor="prod-title" className={labelCls}>
                  {lang === 'ar' ? 'اسم المنتج' : 'Product Title'}
                </label>
                <input
                  id="prod-title"
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder={
                    lang === 'ar'
                      ? 'مثال: مكبر صوت منزلي لاسلكي'
                      : 'e.g. Wireless Studio Speaker'
                  }
                  className={inputCls}
                />
              </div>

              <div>
                <label htmlFor="prod-brand" className={labelCls}>
                  {lang === 'ar' ? 'العلامة التجارية' : 'Brand'}
                </label>
                <input
                  id="prod-brand"
                  type="text"
                  value={form.brand}
                  onChange={(e) => setForm({ ...form, brand: e.target.value })}
                  placeholder={lang === 'ar' ? 'مثال: أثير صوتيات' : 'e.g. Aether Audio'}
                  className={inputCls}
                />
              </div>

              <div>
                <label htmlFor="prod-category" className={labelCls}>
                  {t.tableCategory}
                </label>
                <div className="relative">
                  <select
                    id="prod-category"
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value as ProductCategory })
                    }
                    className={`appearance-none ${inputCls} ${
                      lang === 'ar' ? 'pr-3 pl-9' : 'pl-3 pr-9'
                    } cursor-pointer`}
                  >
                    {(Object.keys(categoryLabels) as (ProductCategory | 'all')[])
                      .filter((c): c is ProductCategory => c !== 'all')
                      .map((cat) => (
                        <option key={cat} value={cat}>
                          {categoryLabels[cat]}
                        </option>
                      ))}
                  </select>
                  <ChevronDown
                    aria-hidden="true"
                    className={`w-4 h-4 text-[#3e405e] dark:text-[#9bb5c4] absolute top-1/2 -translate-y-1/2 pointer-events-none ${
                      lang === 'ar' ? 'left-3' : 'right-3'
                    }`}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="prod-price" className={labelCls}>
                  {lang === 'ar' ? 'السعر (دينار عراقي)' : 'Price (IQD)'}
                </label>
                <input
                  id="prod-price"
                  dir="ltr"
                  type="number"
                  step="1000"
                  min="1000"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  placeholder="150000"
                  className={`${inputCls} font-mono`}
                />
              </div>

              <div>
                <label htmlFor="prod-stock" className={labelCls}>
                  {lang === 'ar' ? 'الكمية المتوفرة بالمخزون' : 'Stock Quantity'}
                </label>
                <input
                  id="prod-stock"
                  dir="ltr"
                  type="number"
                  min="0"
                  value={form.stock}
                  onChange={(e) => setForm({ ...form, stock: e.target.value })}
                  className={`${inputCls} font-mono`}
                />
              </div>

              <div>
                <label htmlFor="prod-sku" className={labelCls}>
                  {lang === 'ar' ? 'رمز المنتج SKU' : 'SKU Code'}
                </label>
                <input
                  id="prod-sku"
                  dir="ltr"
                  type="text"
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  placeholder="SL-NEW-001"
                  className={`${inputCls} font-mono`}
                />
              </div>

              <div>
                <label htmlFor="prod-compare" className={labelCls}>
                  {lang === 'ar'
                    ? 'السعر قبل الخصم بالدينار (اختياري)'
                    : 'Compare-at Price in IQD (optional)'}
                </label>
                <input
                  id="prod-compare"
                  dir="ltr"
                  type="number"
                  step="1000"
                  min="0"
                  value={form.compareAtPrice}
                  onChange={(e) => setForm({ ...form, compareAtPrice: e.target.value })}
                  placeholder="195000"
                  className={`${inputCls} font-mono`}
                />
              </div>

              <div className="sm:col-span-2 space-y-2">
                <span className={labelCls}>
                  {lang === 'ar' ? 'اختر صورة سريعة للمنتج' : 'Quick studio image'}
                </span>
                <div className="flex flex-wrap gap-2">
                  {IMAGE_PRESETS.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => setForm({ ...form, imageUrl: preset.url })}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium border cursor-pointer transition-colors ${
                        form.imageUrl === preset.url
                          ? 'bg-[#06071b] text-white border-[#06071b] dark:bg-[#96c8e0] dark:text-[#050d10] dark:border-[#96c8e0]'
                          : 'bg-[#FFFFFF] dark:bg-[#050d10] text-[#3e405e] dark:text-[#e8f2f8] border-[#dcdef2] dark:border-[#1d313b] hover:border-[#06071b] dark:hover:border-[#9bb5c4]'
                      }`}
                    >
                      {lang === 'ar' ? preset.ar : preset.en}
                    </button>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="prod-desc" className={labelCls}>
                  {lang === 'ar' ? 'وصف المنتج' : 'Description'}
                </label>
                <textarea
                  id="prod-desc"
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder={
                    lang === 'ar'
                      ? 'اكتب وصفاً واضحاً يبرز جودة الخامات والمزايا العملية...'
                      : 'Write a clear description highlighting materials and practical features...'
                  }
                  className="w-full p-3 rounded-2xl border border-[#dcdef2] dark:border-[#1d313b] bg-[#FFFFFF] dark:bg-[#050d10] text-sm text-[#06071b] dark:text-[#e8f2f8] placeholder:text-[#5c5f80] focus:border-[#333bd5] dark:focus:border-[#96c8e0] outline-none"
                />
              </div>

              <div>
                <label htmlFor="prod-variants" className={labelCls}>
                  {lang === 'ar'
                    ? 'الخيارات / الألوان (مفصولة بفاصلة)'
                    : 'Variants (comma-separated)'}
                </label>
                <input
                  id="prod-variants"
                  type="text"
                  value={form.variantsText}
                  onChange={(e) => setForm({ ...form, variantsText: e.target.value })}
                  placeholder={
                    lang === 'ar' ? 'أسود، أبيض، رمادي' : 'Black, White, Slate'
                  }
                  className={inputCls}
                />
              </div>

              <div>
                <label htmlFor="prod-specs" className={labelCls}>
                  {lang === 'ar'
                    ? 'المواصفات (مواصفة في كل سطر)'
                    : 'Specs (one per line)'}
                </label>
                <textarea
                  id="prod-specs"
                  rows={2}
                  value={form.specsText}
                  onChange={(e) => setForm({ ...form, specsText: e.target.value })}
                  placeholder={
                    lang === 'ar'
                      ? 'ضمان سنتين\nشحن سريع خلال 24 ساعة'
                      : '2-year warranty\nFast 24h dispatch'
                  }
                  className="w-full p-2.5 rounded-2xl border border-[#dcdef2] dark:border-[#1d313b] bg-[#FFFFFF] dark:bg-[#050d10] text-xs text-[#06071b] dark:text-[#e8f2f8] placeholder:text-[#5c5f80] focus:border-[#333bd5] dark:focus:border-[#96c8e0] outline-none"
                />
              </div>
            </div>

            {formError ? (
              <p className="text-xs text-[#991B1B] dark:text-[#FCA5A5] bg-[#FEE2E2] dark:bg-[#7F1D1D]/40 p-3 rounded-2xl">
                {formError}
              </p>
            ) : null}

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#dcdef2] dark:border-[#1d313b]">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-5 py-2.5 rounded-2xl border border-[#dcdef2] dark:border-[#1d313b] bg-[#FFFFFF] dark:bg-[#050d10] text-xs font-semibold text-[#06071b] dark:text-[#e8f2f8] hover:bg-[#eef0fb] dark:hover:bg-[#13232b] cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-6 py-2.5 rounded-full btn-gradient text-xs font-semibold disabled:opacity-55 cursor-pointer"
              >
                {isSaving
                  ? lang === 'ar'
                    ? 'جاري الحفظ...'
                    : 'Saving...'
                  : editingProduct
                    ? lang === 'ar'
                      ? 'حفظ التعديلات'
                      : 'Save Changes'
                    : lang === 'ar'
                      ? 'نشر المنتج'
                      : 'Publish Product'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        lang={lang}
        title={
          lang === 'ar'
            ? `حذف المنتج "${deleteTarget?.title || ''}"؟`
            : `Delete "${deleteTarget?.title || ''}"?`
        }
        description={
          lang === 'ar'
            ? 'سيُزال هذا المنتج من المتجر بشكل نهائي ولن يتمكن العملاء من طلبه مجدداً.'
            : 'This product will be permanently removed from your storefront.'
        }
        confirmLabel={lang === 'ar' ? 'حذف المنتج' : 'Delete Product'}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await onDeleteProduct(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
      />
    </main>
  );
}
