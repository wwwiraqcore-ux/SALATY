export type ProductCategory =
  | 'electronics'
  | 'coffee'
  | 'watches'
  | 'leather'
  | 'lighting'
  | 'home';

export type OrderStatus =
  | 'pending'
  | 'processing'
  | 'shipped'
  | 'completed'
  | 'cancelled';

export type PaymentMethod = 'card' | 'cod';

export type AppView = 'store' | 'manage' | 'orders' | 'workspace';

export interface Product {
  id: string;
  title: string;
  brand: string;
  category: ProductCategory;
  price: number;
  compareAtPrice?: number;
  stock: number;
  imageUrl: string;
  description: string;
  specs: string[];
  variants: string[];
  rating: number;
  reviewCount: number;
  featured: boolean;
  sellerUid: string;
  sellerName: string;
  sku: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  productId: string;
  title: string;
  brand: string;
  price: number;
  quantity: number;
  variant: string;
  imageUrl: string;
  stock: number;
}

export interface ShippingDetails {
  fullName: string;
  phone: string;
  city: string;
  address: string;
  notes?: string;
}

export interface OrderItem {
  productId: string;
  title: string;
  price: number;
  quantity: number;
  variant: string;
  imageUrl: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  buyerUid: string;
  buyerEmail: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  promoCode: string;
  shippingFee: number;
  total: number;
  paymentMethod: PaymentMethod;
  cardLast4?: string;
  shipping: ShippingDetails;
  status: OrderStatus;
  createdAtMs: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NoteChecklistItem {
  id: string;
  text: string;
  checked: boolean;
}

export interface StoreNote {
  id: string;
  ownerUid: string;
  title: string;
  body: string;
  checklist: NoteChecklistItem[];
  category: 'shopping' | 'orders' | 'suppliers' | 'general';
  pinned: boolean;
  updatedAtMs: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CardFormInput {
  cardholder: string;
  number: string;
  expiry: string;
  cvv: string;
}
