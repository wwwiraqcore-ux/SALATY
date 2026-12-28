import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { Order, OrderStatus, Product, StoreNote } from '../types/commerce';
import type { User } from 'firebase/auth';

const PRODUCTS_COLLECTION = 'products';
const ORDERS_COLLECTION = 'orders';
const NOTES_COLLECTION = 'notes';

export function buildDocId(prefix: string): string {
  const randomPart = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now()}-${randomPart}`;
}

export async function fetchProductsFromFirestore(): Promise<Product[]> {
  try {
    const q = query(collection(db, PRODUCTS_COLLECTION), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      ...(d.data() as Omit<Product, 'id'>),
      id: d.id,
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, PRODUCTS_COLLECTION);
  }
}

export async function createProductInFirestore(
  product: Omit<Product, 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const ref = doc(db, PRODUCTS_COLLECTION, product.id);
  try {
    const payload: Record<string, unknown> = {
      title: product.title.trim().slice(0, 120),
      brand: product.brand.trim().slice(0, 60),
      category: product.category,
      price: Number(product.price),
      stock: Math.max(0, Math.round(Number(product.stock))),
      imageUrl: product.imageUrl.trim().slice(0, 500),
      description: product.description.trim().slice(0, 1500),
      specs: product.specs.slice(0, 12),
      variants: product.variants.slice(0, 10),
      rating: Math.min(5, Math.max(0, Number(product.rating || 4.8))),
      reviewCount: Math.max(0, Math.round(Number(product.reviewCount || 1))),
      featured: Boolean(product.featured),
      sellerUid: product.sellerUid,
      sellerName: product.sellerName.trim().slice(0, 80),
      sku: product.sku.trim().slice(0, 40),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (typeof product.compareAtPrice === 'number' && product.compareAtPrice > 0) {
      payload.compareAtPrice = product.compareAtPrice;
    }
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${PRODUCTS_COLLECTION}/${product.id}`);
  }
}

export async function updateProductInFirestore(
  productId: string,
  updates: Partial<Pick<Product, 'title' | 'brand' | 'category' | 'price' | 'compareAtPrice' | 'stock' | 'imageUrl' | 'description' | 'specs' | 'variants' | 'featured' | 'sku'>>,
): Promise<void> {
  const ref = doc(db, PRODUCTS_COLLECTION, productId);
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.title !== undefined) payload.title = updates.title.trim().slice(0, 120);
    if (updates.brand !== undefined) payload.brand = updates.brand.trim().slice(0, 60);
    if (updates.category !== undefined) payload.category = updates.category;
    if (updates.price !== undefined) payload.price = Number(updates.price);
    if (updates.compareAtPrice !== undefined) payload.compareAtPrice = Number(updates.compareAtPrice);
    if (updates.stock !== undefined) payload.stock = Math.max(0, Math.round(Number(updates.stock)));
    if (updates.imageUrl !== undefined) payload.imageUrl = updates.imageUrl.trim().slice(0, 500);
    if (updates.description !== undefined) payload.description = updates.description.trim().slice(0, 1500);
    if (updates.specs !== undefined) payload.specs = updates.specs.slice(0, 12);
    if (updates.variants !== undefined) payload.variants = updates.variants.slice(0, 10);
    if (updates.featured !== undefined) payload.featured = Boolean(updates.featured);
    if (updates.sku !== undefined) payload.sku = updates.sku.trim().slice(0, 40);
    await updateDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${PRODUCTS_COLLECTION}/${productId}`);
  }
}

export async function deleteProductFromFirestore(productId: string): Promise<void> {
  const ref = doc(db, PRODUCTS_COLLECTION, productId);
  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${PRODUCTS_COLLECTION}/${productId}`);
  }
}

export async function fetchOrdersFromFirestore(
  user: User,
  isAdminFlag = false,
): Promise<Order[]> {
  try {
    const q = isAdminFlag
      ? query(collection(db, ORDERS_COLLECTION), orderBy('createdAtMs', 'desc'), limit(50))
      : query(
          collection(db, ORDERS_COLLECTION),
          where('buyerUid', '==', user.uid),
          limit(50),
        );
    const snap = await getDocs(q);
    const orders = snap.docs.map((d) => ({
      ...(d.data() as Omit<Order, 'id'>),
      id: d.id,
    }));
    return orders.sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, ORDERS_COLLECTION);
  }
}

export async function createOrderInFirestore(
  order: Omit<Order, 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const ref = doc(db, ORDERS_COLLECTION, order.id);
  try {
    const payload: Record<string, unknown> = {
      orderNumber: order.orderNumber,
      buyerUid: order.buyerUid,
      buyerEmail: order.buyerEmail,
      items: order.items.slice(0, 30),
      subtotal: order.subtotal,
      discount: order.discount,
      promoCode: order.promoCode,
      shippingFee: order.shippingFee,
      total: order.total,
      paymentMethod: order.paymentMethod,
      shipping: {
        fullName: order.shipping.fullName.trim().slice(0, 100),
        phone: order.shipping.phone.trim().slice(0, 24),
        city: order.shipping.city.trim().slice(0, 60),
        address: order.shipping.address.trim().slice(0, 250),
        ...(order.shipping.notes?.trim()
          ? { notes: order.shipping.notes.trim().slice(0, 300) }
          : {}),
      },
      status: 'pending',
      createdAtMs: order.createdAtMs,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (order.cardLast4) {
      payload.cardLast4 = order.cardLast4.slice(0, 4);
    }
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${ORDERS_COLLECTION}/${order.id}`);
  }
}

export async function updateOrderStatusInFirestore(
  orderId: string,
  status: OrderStatus,
): Promise<void> {
  const ref = doc(db, ORDERS_COLLECTION, orderId);
  try {
    await updateDoc(ref, {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${ORDERS_COLLECTION}/${orderId}`);
  }
}

export async function fetchNotesFromFirestore(user: User): Promise<StoreNote[]> {
  try {
    const q = query(
      collection(db, NOTES_COLLECTION),
      where('ownerUid', '==', user.uid),
      limit(50),
    );
    const snap = await getDocs(q);
    const notes = snap.docs.map((d) => ({
      ...(d.data() as Omit<StoreNote, 'id'>),
      id: d.id,
    }));
    return notes.sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.updatedAtMs - a.updatedAtMs;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, NOTES_COLLECTION);
  }
}

export async function createNoteInFirestore(
  note: Omit<StoreNote, 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const ref = doc(db, NOTES_COLLECTION, note.id);
  try {
    await setDoc(ref, {
      ownerUid: note.ownerUid,
      title: note.title.trim().slice(0, 120),
      body: note.body.trim().slice(0, 2000),
      checklist: note.checklist.slice(0, 40),
      category: note.category,
      pinned: Boolean(note.pinned),
      updatedAtMs: note.updatedAtMs,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${NOTES_COLLECTION}/${note.id}`);
  }
}

export async function updateNoteInFirestore(
  noteId: string,
  updates: Partial<Pick<StoreNote, 'title' | 'body' | 'checklist' | 'category' | 'pinned' | 'updatedAtMs'>>,
): Promise<void> {
  const ref = doc(db, NOTES_COLLECTION, noteId);
  try {
    await updateDoc(ref, {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${NOTES_COLLECTION}/${noteId}`);
  }
}

export async function deleteNoteFromFirestore(noteId: string): Promise<void> {
  const ref = doc(db, NOTES_COLLECTION, noteId);
  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${NOTES_COLLECTION}/${noteId}`);
  }
}
