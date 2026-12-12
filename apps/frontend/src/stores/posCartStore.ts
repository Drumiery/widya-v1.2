import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Product, Variant } from '@/lib/api';

interface CartItem {
  id: string;
  productId: string;
  variantId?: string;
  productName: string;
  variantName?: string;
  sku: string;
  barcode?: string;
  unit: string;
  quantity: number;
  price: number;
  originalPrice: number;
  discount: number;
  discountType: 'NONE' | 'PERCENT' | 'AMOUNT' | 'BUY_X_GET_Y';
  taxRate: number;
  taxAmount: number;
  total: number;
  notes?: string;
}

interface POSCartState {
  items: CartItem[];
  customerId?: string;
  customerName?: string;
  discountAmount: number;
  discountReason?: string;
  notes?: string;
  paymentMethod: 'CASH' | 'QRIS' | 'CARD' | 'TRANSFER' | 'EWALLET' | 'CREDIT' | 'OTHER';
  paidAmount: number;
  changeAmount: number;
  taxEnabled: boolean;
  taxRate: number;
  taxInclusive: boolean;
  serviceAmount: number;
  serviceRate: number;
  roundingAmount: number;
  
  // Actions
  addItem: (item: Omit<CartItem, 'id' | 'total'>) => void;
  removeItem: (id: string) => void;
  updateQuantity: (id: string, quantity: number) => void;
  updateDiscount: (id: string, discount: number, discountType?: 'NONE' | 'PERCENT' | 'AMOUNT' | 'BUY_X_GET_Y') => void;
  updatePrice: (id: string, price: number) => void;
  removeItemDiscount: (id: string) => void;
  clearCart: () => void;
  setCustomer: (customerId?: string, customerName?: string) => void;
  setDiscount: (amount: number, reason?: string) => void;
  setNotes: (notes: string) => void;
  setPaymentMethod: (method: 'CASH' | 'QRIS' | 'CARD' | 'TRANSFER' | 'EWALLET' | 'CREDIT' | 'OTHER') => void;
  setPaidAmount: (amount: number) => void;
  setTaxSettings: (enabled: boolean, rate: number, inclusive: boolean) => void;
  setServiceCharge: (amount: number, rate: number) => void;
  setRounding: (amount: number) => void;
  
  // Computed
  getSubtotal: () => number;
  getDiscountTotal: () => number;
  getTaxAmount: () => number;
  getServiceAmount: () => number;
  getTotal: () => number;
  getChangeAmount: () => number;
  getItemCount: () => number;
  canCheckout: () => boolean;
}

const calculateItemTotal = (item: CartItem, taxEnabled: boolean, taxRate: number, taxInclusive: boolean): number => {
  const subtotal = item.price * item.quantity;
  const discount = item.discountType === 'PERCENT' ? (subtotal * item.discount) / 100 : item.discount;
  const afterDiscount = subtotal - discount;
  
  let taxAmount = 0;
  if (item.taxRate > 0) {
    if (taxInclusive) {
      taxAmount = Math.round((afterDiscount * item.taxRate) / (100 + item.taxRate));
    } else {
      taxAmount = Math.round((afterDiscount * item.taxRate) / 100);
    }
  }
  
  return afterDiscount + taxAmount;
}

export const usePOSCartStore = create<POSCartState>()(
  persist(
    (set, get) => ({
      items: [],
      customerId: undefined,
      customerName: undefined,
      discountAmount: 0,
      discountReason: undefined,
      notes: undefined,
      paymentMethod: 'CASH',
      paidAmount: 0,
      changeAmount: 0,
      taxEnabled: false,
      taxRate: 11,
      taxInclusive: false,
      serviceAmount: 0,
      serviceRate: 0,
      roundingAmount: 0,
      
      addItem: (item) => {
        const id = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
        const newItem: CartItem = {
          ...item,
          id,
          total: calculateItemTotal(
            { ...item, id } as CartItem,
            get().taxEnabled,
            get().taxRate,
            get().taxInclusive
          ),
        };
        set((state) => ({ items: [...state.items, newItem] }));
      },
      
      removeItem: (id) => set((state) => ({
        items: state.items.filter((item) => item.id !== id)
      })),
      
      updateQuantity: (id, quantity) => {
        if (quantity <= 0) {
          get().removeItem(id);
          return;
        }
        set((state) => ({
          items: state.items.map((item) =>
            item.id === id
              ? { ...item, quantity, total: calculateItemTotal({ ...item, quantity }, get().taxEnabled, get().taxRate, get().taxInclusive) }
              : item
          )
        }));
      },
      
      updateDiscount: (id, discount, discountType = 'NONE') => {
        set((state) => ({
          items: state.items.map((item) =>
            item.id === id
              ? { ...item, discount, discountType, total: calculateItemTotal({ ...item, discount, discountType }, get().taxEnabled, get().taxRate, get().taxInclusive) }
              : item
          )
        }));
      },
      
      updatePrice: (id, price) => {
        set((state) => ({
          items: state.items.map((item) =>
            item.id === id
              ? { ...item, price, originalPrice: price, total: calculateItemTotal({ ...item, price, originalPrice: price }, get().taxEnabled, get().taxRate, get().taxInclusive) }
              : item
          )
        }));
      },
      
      removeItemDiscount: (id) => {
        set((state) => ({
          items: state.items.map((item) =>
            item.id === id
              ? { ...item, discount: 0, discountType: 'NONE', total: calculateItemTotal({ ...item, discount: 0, discountType: 'NONE' }, get().taxEnabled, get().taxRate, get().taxInclusive) }
              : item
          )
        }));
      },
      
      clearCart: () => set({
        items: [],
        customerId: undefined,
        customerName: undefined,
        discountAmount: 0,
        discountReason: undefined,
        notes: undefined,
        paymentMethod: 'CASH',
        paidAmount: 0,
        changeAmount: 0,
        serviceAmount: 0,
        serviceRate: 0,
        roundingAmount: 0,
      }),
      
      setCustomer: (customerId, customerName) => set({ customerId, customerName }),
      setDiscount: (amount, reason) => set({ discountAmount: amount, discountReason: reason }),
      setNotes: (notes) => set({ notes }),
      setPaymentMethod: (method) => set({ paymentMethod: method }),
      setPaidAmount: (amount) => set({ paidAmount: amount }),
      setTaxSettings: (enabled, rate, inclusive) => set({ taxEnabled: enabled, taxRate: rate, taxInclusive: inclusive }),
      setServiceCharge: (amount, rate) => set({ serviceAmount: amount, serviceRate: rate }),
      setRounding: (amount) => set({ roundingAmount: amount }),
      
      // Computed
      getSubtotal: () => {
        const { items } = get();
        return items.reduce((sum, item) => sum + item.price * item.quantity, 0);
      },
      
      getDiscountTotal: () => {
        const { items, discountAmount } = get();
        const itemDiscounts = items.reduce((sum, item) => {
          const subtotal = item.price * item.quantity;
          if (item.discountType === 'PERCENT') {
            return sum + (subtotal * item.discount) / 100;
          }
          return sum + item.discount;
        }, 0);
        return itemDiscounts + discountAmount;
      },
      
      getTaxAmount: () => {
        const { items, taxEnabled, taxRate, taxInclusive } = get();
        if (!taxEnabled) return 0;
        
        const subtotal = get().getSubtotal();
        const discountTotal = get().getDiscountTotal();
        const afterDiscount = subtotal - discountTotal;
        
        if (taxInclusive) {
          return Math.round((afterDiscount * taxRate) / (100 + taxRate));
        }
        return Math.round((afterDiscount * taxRate) / 100);
      },
      
      getServiceAmount: () => {
        const { serviceAmount, serviceRate, items } = get();
        if (serviceAmount > 0) return serviceAmount;
        if (serviceRate > 0) {
          const subtotal = get().getSubtotal();
          const discountTotal = get().getDiscountTotal();
          return Math.round((subtotal - discountTotal) * serviceRate / 100);
        }
        return 0;
      },
      
      getTotal: () => {
        const subtotal = get().getSubtotal();
        const discountTotal = get().getDiscountTotal();
        const taxAmount = get().getTaxAmount();
        const serviceAmount = get().getServiceAmount();
        const roundingAmount = get().roundingAmount;
        
        return subtotal - discountTotal + taxAmount + serviceAmount + roundingAmount;
      },
      
      getChangeAmount: () => {
        const { paidAmount } = get();
        const total = get().getTotal();
        return Math.max(0, paidAmount - total);
      },
      
      getItemCount: () => {
        const { items } = get();
        return items.reduce((sum, item) => sum + item.quantity, 0);
      },
      
      canCheckout: () => {
        const { items, paidAmount } = get();
        if (items.length === 0) return false;
        const total = get().getTotal();
        return paidAmount >= total;
      },
    }),
    {
      name: 'widya-pos-cart',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        items: state.items,
        customerId: state.customerId,
        customerName: state.customerName,
        discountAmount: state.discountAmount,
        discountReason: state.discountReason,
        notes: state.notes,
        paymentMethod: state.paymentMethod,
        paidAmount: state.paidAmount,
        taxEnabled: state.taxEnabled,
        taxRate: state.taxRate,
        taxInclusive: state.taxInclusive,
        serviceAmount: state.serviceAmount,
        serviceRate: state.serviceRate,
        roundingAmount: state.roundingAmount,
      }),
    }
  )
);