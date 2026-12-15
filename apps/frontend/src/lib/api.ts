import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  setAuth: (data: { user: User; accessToken: string; refreshToken: string }) => void;
  setUser: (user: User) => void;
  setTokens: (accessToken: string, refreshToken: string) => void;
  logout: () => void;
  setLoading: (loading: boolean) => void;
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  avatar?: string;
  role: 'OWNER' | 'MANAGER' | 'CASHIER' | 'ACCOUNTANT' | 'VIEWER';
  isActive: boolean;
  outletId?: string;
  outlet?: Outlet;
  tenantId: string;
  tenant?: Tenant;
}

export interface Outlet {
  id: string;
  name: string;
  code: string;
  address?: string;
  phone?: string;
  email?: string;
  timezone: string;
  currency: string;
  isActive: boolean;
  isMain: boolean;
  settings?: OutletSettings;
}

export interface OutletSettings {
  taxEnabled: boolean;
  taxRate: number;
  taxInclusive: boolean;
  taxNumber?: string;
  receiptHeader?: string;
  receiptFooter?: string;
  autoPrint: boolean;
  printerType: 'THERMAL' | 'A4' | 'NONE';
  printerConfig?: Record<string, unknown>;
  currency: string;
  decimalPlaces: number;
  dateFormat: string;
  enableCredit: boolean;
  enableLoyalty: boolean;
  lowStockAlert: boolean;
}

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  domain?: string;
  logo?: string;
  plan: 'FREE' | 'STARTER' | 'PROFESSIONAL' | 'ENTERPRISE';
  status: 'ACTIVE' | 'SUSPENDED' | 'TRIAL' | 'EXPIRED';
}

export interface Membership {
  id: string;
  userId: string;
  tenantId: string;
  tenant: { id: string; name: string; slug: string };
  roleId: string;
  role: { name: string; permissions: string[] };
  outletId?: string;
  outlet?: { id: string; name: string; code: string };
  isDefault: boolean;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  barcode?: string;
  description?: string;
  baseUnit: string;
  type: 'SIMPLE' | 'VARIANT' | 'BUNDLE' | 'SERVICE' | 'DIGITAL';
  hasVariants: boolean;
  trackStock: boolean;
  isActive: boolean;
  variants?: Variant[];
  category?: Category;
  categoryId?: string;
}

export interface Variant {
  id: string;
  productId: string;
  name: string;
  sku: string;
  barcode?: string;
  price: number;
  compareAtPrice?: number;
  costPrice?: number;
  weight?: number;
  attributes?: Record<string, unknown>;
  isActive: boolean;
}

export interface Category {
  id: string;
  name: string;
  code: string;
  description?: string;
  parentId?: string;
  isActive: boolean;
}

export interface Stock {
  id: string;
  variantId: string;
  outletId: string;
  quantity: number;
  minQuantity: number;
  maxQuantity?: number;
  variant?: Variant;
  outlet?: Outlet;
}

export interface StockMovement {
  id: string;
  stockId: string;
  type: 'PURCHASE' | 'SALE' | 'RETURN_IN' | 'RETURN_OUT' | 'ADJUSTMENT' | 'TRANSFER_IN' | 'TRANSFER_OUT' | 'WASTE' | 'OPENING';
  quantity: number;
  referenceId?: string;
  referenceType?: string;
  notes?: string;
  createdById: string;
  createdAt: string;
  stock?: Stock;
}

export interface Transaction {
  id: string;
  receiptNumber: string;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  taxRate: number;
  taxEnabled: boolean;
  serviceAmount: number;
  serviceRate: number;
  total: number;
  paidAmount: number;
  changeAmount: number;
  status: 'DRAFT' | 'PENDING' | 'COMPLETED' | 'CANCELLED' | 'REFUNDED' | 'PARTIAL_REFUND';
  type: 'SALE' | 'RETURN' | 'EXCHANGE' | 'LAYAWAY';
  items: TransactionItem[];
  payments: Payment[];
  customer?: Customer;
  user: User;
  outlet: Outlet;
  createdAt: string;
}

export interface TransactionItem {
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
  discount: number;
  total: number;
}

export interface Payment {
  id: string;
  method: 'CASH' | 'QRIS' | 'CARD' | 'TRANSFER' | 'EWALLET' | 'CREDIT' | 'OTHER';
  amount: number;
  reference?: string;
  notes?: string;
}

export interface Customer {
  id: string;
  code: string;
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  tier: 'REGULAR' | 'SILVER' | 'GOLD' | 'PLATINUM' | 'VIP';
  points: number;
  totalSpent: number;
  creditLimit: number;
  currentDebt: number;
}

export interface CustomerDebt {
  id: string;
  customerId: string;
  amount: number;
  remainingAmount: number;
  description?: string;
  dueDate?: string;
  status: 'PENDING' | 'PARTIAL' | 'PAID' | 'OVERDUE' | 'CANCELLED';
  createdAt: string;
  updatedAt: string;
}

export interface DebtPayment {
  id: string;
  debtId: string;
  amount: number;
  method: 'CASH' | 'QRIS' | 'CARD' | 'TRANSFER' | 'EWALLET' | 'CREDIT' | 'OTHER';
  reference?: string;
  notes?: string;
  createdAt: string;
}

export interface Session {
  id: string;
  outletId: string;
  userId: string;
  openingAmount: number;
  cashSales: number;
  nonCashSales: number;
  expectedCash: number;
  actualCash?: number;
  discrepancy?: number;
  status: 'OPEN' | 'CLOSED' | 'DISCREPANCY';
  openedAt: string;
  closedAt?: string;
}

export interface ReportDailySales {
  date: string;
  summary: {
    totalTransactions: number;
    totalSales: number;
    totalSubtotal: number;
    totalDiscount: number;
    totalTax: number;
  };
  paymentBreakdown: Record<string, number>;
  topProducts: Array<{ name: string; quantity: number }>;
  transactions: Array<{
    receiptNumber: string;
    total: number;
    payments: Array<{ method: string; amount: number }>;
    customer?: string;
    createdAt: string;
  }>;
}

export interface ReportStock {
  summary: {
    totalProducts: number;
    totalQuantity: number;
    lowStockCount: number;
    outOfStockCount: number;
    totalStockValue: number;
  };
  lowStockItems: Array<{
    variantId: string;
    productName: string;
    variantName: string;
    quantity: number;
    minQuantity: number;
    outlet: { name: string; code: string };
  }>;
  outOfStockItems: Array<{
    variantId: string;
    productName: string;
    variantName: string;
    outlet: { name: string; code: string };
  }>;
  recentMovements: Array<{
    variantId: string;
    type: string;
    quantity: number;
    previousQty: number;
    newQty: number;
    reference?: string;
    createdAt: string;
    outlet: { name: string; code: string };
    user: { fullName: string };
  }>;
}

export interface ReportSales {
  period: { start: Date; end: Date };
  summary: {
    totalTransactions: number;
    totalSales: number;
    totalSubtotal: number;
    totalDiscount: number;
    totalTax: number;
    avgTransaction: number;
  };
  dailySales: Array<{ date: string; total: number; count: number }>;
  paymentBreakdown: Record<string, number>;
}

export interface ReportTax {
  period: { start: Date; end: Date };
  summary: {
    totalTransactions: number;
    totalPPNIn: number;
    totalPPNOut: number;
    netPPN: number;
  };
  byOutlet: Array<{
    outlet: { name: string; code: string };
    ppnIn: number;
    ppnOut: number;
    transactions: number;
  }>;
  transactions: Array<{
    receiptNumber: string;
    date: Date;
    outlet?: { name: string };
    customer?: { name: string };
    taxNumber?: string;
    subtotal: number;
    taxAmount: number;
    total: number;
  }>;
}

export interface ReportCashSession {
  period: { start: Date; end: Date };
  sessions: Array<{
    id: string;
    user: { fullName: string };
    openingAmount: number;
    expectedAmount: number;
    actualAmount?: number;
    discrepancy?: number;
    status: 'OPEN' | 'CLOSED' | 'DISCREPANCY';
    openedAt: string;
    closedAt?: string;
  }>;
  summary: {
    totalSessions: number;
    totalOpening: number;
    totalExpected: number;
    totalActual: number;
    totalDiscrepancy: number;
  };
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface ApiError {
  success: false;
  error: string;
  message: string;
  details?: unknown;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

class ApiClient {
  private baseUrl: string;
  private accessToken: string | null = null;
  private refreshToken: string | null = null;

  constructor(baseUrl: string = API_URL) {
    this.baseUrl = baseUrl;
  }

  setTokens(accessToken: string, refreshToken: string) {
    this.accessToken = accessToken;
    this.refreshToken = refreshToken;
  }

  clearTokens() {
    this.accessToken = null;
    this.refreshToken = null;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    if (this.accessToken) {
      (headers as Record<string, string>)['Authorization'] = `Bearer ${this.accessToken}`;
    }

    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      ...options,
      headers,
      credentials: 'include',
    });

    if (response.status === 401) {
      // Try to refresh token
      const refreshed = await this.tryRefreshToken();
      if (refreshed) {
        // Retry with new token
        return this.request<T>(endpoint, options);
      }
      // Refresh failed, redirect to login
      if (typeof window !== 'undefined') {
        window.location.href = '/login';
      }
      throw new Error('Unauthorized');
    }

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Unknown error' }));
      throw new Error(error.message || `HTTP error ${response.status}`);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return response.json();
  }

  private async tryRefreshToken(): Promise<boolean> {
    if (!this.refreshToken) return false;

    try {
      const response = await fetch(`${this.baseUrl}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: this.refreshToken }),
        credentials: 'include',
      });

      if (response.ok) {
        const data = await response.json();
        this.accessToken = data.accessToken;
        this.refreshToken = data.refreshToken;
        return true;
      }
    } catch {
      // Ignore refresh errors
    }
    return false;
  }

  // Auth
  async login(email: string, password: string) {
    return this.request<{
      user: User;
      accessToken: string;
      refreshToken: string;
    }>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }

  async register(data: { email: string; password: string; fullName: string; tenantSlug: string; ownerName: string; ownerEmail: string; ownerPassword: string; ownerPhone?: string; outletName?: string }) {
    return this.request<{
      user: User;
      accessToken: string;
      refreshToken: string;
    }>('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async refresh() {
    return this.request<{ accessToken: string; refreshToken: string }>('/api/v1/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken: this.refreshToken }),
    });
  }

  async logout() {
    return this.request<void>('/api/v1/auth/logout', { method: 'POST' });
  }

  async me() {
    return this.request<{ user: User; membership: Membership }>('/api/v1/auth/me');
  }

  // Tenants
  async getTenants(params?: { page?: number; limit?: number; search?: string; status?: string }) {
    const paramsStr = new URLSearchParams(params as Record<string, string>).toString();
    return this.request<PaginatedResponse<Tenant>>(`/api/v1/tenants?${paramsStr}`);
  }

  async getTenant(id: string) {
    return this.request<Tenant>(`/api/v1/tenants/${id}`);
  }

  async createTenant(data: { name: string; slug: string; domain?: string; plan?: string }) {
    return this.request<Tenant>('/api/v1/tenants', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateTenant(id: string, data: Partial<Tenant>) {
    return this.request<Tenant>(`/api/v1/tenants/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  // Outlets
  async getOutlets(params?: { page?: number; limit?: number; search?: string }) {
    const paramsStr = new URLSearchParams(params as Record<string, string>).toString();
    return this.request<PaginatedResponse<Outlet>>(`/api/v1/outlets?${paramsStr}`);
  }

  async getOutlet(id: string) {
    return this.request<Outlet>(`/api/v1/outlets/${id}`);
  }

  async createOutlet(data: { name: string; code: string; address?: string; phone?: string; email?: string }) {
    return this.request<Outlet>('/api/v1/outlets', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateOutlet(id: string, data: Partial<Outlet>) {
    return this.request<Outlet>(`/api/v1/outlets/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async deleteOutlet(id: string) {
    return this.request<void>(`/api/v1/outlets/${id}`, { method: 'DELETE' });
  }

  async getOutletSettings(outletId: string) {
    return this.request<OutletSettings>(`/api/v1/outlets/${outletId}/settings`);
  }

  async updateOutletSettings(outletId: string, data: Partial<OutletSettings>) {
    return this.request<OutletSettings>(`/api/v1/outlets/${outletId}/settings`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  // Categories
  async getCategories(params?: { page?: number; limit?: number; search?: string }) {
    const paramsStr = new URLSearchParams(params as Record<string, string>).toString();
    return this.request<PaginatedResponse<Category>>(`/api/v1/categories?${paramsStr}`);
  }

  async createCategory(data: { name: string; code: string; description?: string; parentId?: string }) {
    return this.request<Category>('/api/v1/categories', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateCategory(id: string, data: Partial<Category>) {
    return this.request<Category>(`/api/v1/categories/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async deleteCategory(id: string) {
    return this.request<void>(`/api/v1/categories/${id}`, { method: 'DELETE' });
  }

  // Products
  async getProducts(params?: { page?: number; limit?: number; search?: string; categoryId?: string; outletId?: string }) {
    const paramsStr = new URLSearchParams(params as Record<string, string>).toString();
    return this.request<PaginatedResponse<Product>>(`/api/v1/products?${paramsStr}`);
  }

  async getProduct(id: string, outletId?: string) {
    const params = outletId ? `?outletId=${outletId}` : '';
    return this.request<Product>(`/api/v1/products/${id}${params}`);
  }

  async createProduct(data: Partial<Product>) {
    return this.request<Product>('/api/v1/products', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateProduct(id: string, data: Partial<Product>) {
    return this.request<Product>(`/api/v1/products/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async deleteProduct(id: string) {
    return this.request<void>(`/api/v1/products/${id}`, { method: 'DELETE' });
  }

  // Variants
  async createVariant(productId: string, data: { name: string; sku: string; barcode?: string; price: number; compareAtPrice?: number; costPrice?: number; weight?: number; attributes?: Record<string, unknown> }) {
    return this.request<Variant>(`/api/v1/products/${productId}/variants`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateVariant(id: string, data: Partial<Variant>) {
    return this.request<Variant>(`/api/v1/variants/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async deleteVariant(id: string) {
    return this.request<void>(`/api/v1/variants/${id}`, { method: 'DELETE' });
  }

  // Stock
  async getStock(params?: { page?: number; limit?: number; search?: string; outletId?: string }) {
    const paramsStr = new URLSearchParams(params as Record<string, string>).toString();
    return this.request<PaginatedResponse<Stock>>(`/api/v1/stock?${paramsStr}`);
  }

  async getLowStock(outletId?: string) {
    const params = outletId ? `?outletId=${outletId}` : '';
    return this.request<Stock[]>(`/api/v1/stock/low-stock${params}`);
  }

  async getStockSummary(outletId?: string) {
    const params = outletId ? `?outletId=${outletId}` : '';
    return this.request<{
      totalProducts: number;
      totalQuantity: number;
      lowStockCount: number;
      outOfStockCount: number;
      totalStockValue: number;
      lowStockItems: Stock[];
      outOfStockItems: Stock[];
    }>(`/api/v1/stock/summary${outletId ? `?outletId=${outletId}` : ''}`);
  }

  async adjustStock(data: { variantId: string; outletId: string; quantity: number; type: 'IN' | 'OUT' | 'ADJUSTMENT'; reference?: string; notes?: string }) {
    return this.request<{ stock: Stock; movement: StockMovement }>('/api/v1/stock/adjust', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async bulkAdjustStock(adjustments: Array<{ variantId: string; outletId: string; quantity: number; type: 'IN' | 'OUT' | 'ADJUSTMENT'; reference?: string; notes?: string }>) {
    return this.request<{ success: boolean; data: any[] }>('/api/v1/stock/bulk-adjust', {
      method: 'POST',
      body: JSON.stringify({ adjustments }),
    });
  }

  async getStockMovements(params?: { page?: number; limit?: number; type?: string; outletId?: string }) {
    const paramsStr = new URLSearchParams(params as Record<string, string>).toString();
    return this.request<PaginatedResponse<StockMovement>>(`/api/v1/stock/movements?${paramsStr}`);
  }

  async stockTake(data: { outletId: string; items: Array<{ variantId: string; outletId: string; countedQty: number; notes?: string }> }) {
    return this.request<{ success: boolean; data: Array<{ variantId: string; previousQty: number; newQty: number; diff: number }> }>('/api/v1/stock/stock-take', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async transferStock(data: { fromOutletId: string; toOutletId: string; items: Array<{ variantId: string; quantity: number }>; reference?: string; notes?: string }) {
    return this.request<{ success: boolean; data: Array<{ variantId: string; fromOutlet: string; toOutlet: string; quantity: number }> }>('/api/v1/stock/transfer', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // Transactions
  async getTransactions(params?: { page?: number; limit?: number; search?: string; status?: string; type?: string; startDate?: string; endDate?: string; outletId?: string }) {
    const paramsStr = new URLSearchParams(params as Record<string, string>).toString();
    return this.request<PaginatedResponse<Transaction>>(`/api/v1/transactions?${paramsStr}`);
  }

  async getTransaction(id: string) {
    return this.request<Transaction>(`/api/v1/transactions/${id}`);
  }

  async getTransactionByReceipt(receiptNumber: string) {
    return this.request<Transaction>(`/api/v1/transactions/receipt/${receiptNumber}`);
  }

  async createTransaction(data: {
    items: Array<{ variantId: string; quantity: number; price?: number; discount?: number; discountType?: string; outletId?: string }>;
    payments: Array<{ method: string; amount: number; reference?: string; notes?: string; dueDate?: string }>;
    customerId?: string;
    discountAmount?: number;
    discountReason?: string;
    notes?: string;
    type?: 'SALE' | 'RETURN' | 'EXCHANGE' | 'LAYAWAY';
    serviceAmount?: number;
    serviceRate?: number;
    roundingAmount?: number;
    taxNumber?: string;
  }) {
    return this.request<Transaction>('/api/v1/transactions', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async refundTransaction(id: string, data: { items?: Array<{ id: string; quantity: number }>; refundMethod: string; reason?: string }) {
    return this.request<Transaction>(`/api/v1/transactions/${id}/refund`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async voidTransaction(id: string, reason: string) {
    return this.request<Transaction>(`/api/v1/transactions/${id}/void`, {
      method: 'PATCH',
      body: JSON.stringify({ reason }),
    });
  }

  async printReceipt(id: string) {
    return this.request<Transaction>(`/api/v1/transactions/${id}/print`, {
      method: 'POST',
    });
  }

  // Customers
  async getCustomers(params?: { page?: number; limit?: number; search?: string; tier?: string; isActive?: string; outletId?: string }) {
    const paramsStr = new URLSearchParams(params as Record<string, string>).toString();
    return this.request<PaginatedResponse<Customer>>(`/api/v1/customers?${paramsStr}`);
  }

  async getCustomer(id: string) {
    return this.request<Customer>(`/api/v1/customers/${id}`);
  }

  async createCustomer(data: { name: string; phone?: string; email?: string; address?: string; birthDate?: string; gender?: string; creditLimit?: number; notes?: string; tags?: string[] }) {
    return this.request<Customer>('/api/v1/customers', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateCustomer(id: string, data: Partial<Customer>) {
    return this.request<Customer>(`/api/v1/customers/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async deleteCustomer(id: string) {
    return this.request<void>(`/api/v1/customers/${id}`, { method: 'DELETE' });
  }

  async getCustomerDebts(customerId: string) {
    return this.request<CustomerDebt[]>(`/api/v1/customers/${customerId}/debts`);
  }

  async payDebt(customerId: string, data: { debtId: string; amount: number; method: string; reference?: string; notes?: string }) {
    return this.request<{ debt: CustomerDebt; payment: DebtPayment }>('/api/v1/customers/pay-debt', {
      method: 'POST',
      body: JSON.stringify({ ...data, customerId }),
    });
  }

  async getDebtSummary() {
    return this.request<{
      totalOutstanding: number;
      overdueAmount: number;
      overdueCount: number;
      byStatus: Array<{ status: string; _sum: { remaining: number }; _count: number }>;
    }>('/api/v1/customers/debt-summary');
  }

  async addPoints(customerId: string, points: number, transactionId?: string) {
    return this.request<Customer>(`/api/v1/customers/${customerId}/add-points`, {
      method: 'POST',
      body: JSON.stringify({ points, transactionId }),
    });
  }

  async redeemPoints(customerId: string, points: number) {
    return this.request<Customer>(`/api/v1/customers/${customerId}/redeem-points`, {
      method: 'POST',
      body: JSON.stringify({ points }),
    });
  }

  async getCustomerTier(customerId: string) {
    return this.request<{
      currentTier: string;
      currentDiscount: number;
      totalSpent: number;
      points: number;
      nextTier?: string;
      nextTierDiscount?: number;
      progress: number;
    }>(`/api/v1/customers/${customerId}/tier`);
  }

  // Reports
  async getDailySalesReport(outletId: string, date: string) {
    return this.request<ReportDailySales>(`/api/v1/reports/daily?outletId=${outletId}&date=${date}`);
  }

  async getSalesReport(params: { startDate: string; endDate: string; outletId?: string }) {
    const paramsStr = new URLSearchParams(params as Record<string, string>).toString();
    return this.request<ReportSales>(`/api/v1/reports/sales?${paramsStr}`);
  }

  async getStockReport(outletId?: string) {
    return this.request<ReportStock>(`/api/v1/reports/stock${outletId ? `?outletId=${outletId}` : ''}`);
  }

  async getCustomerReport(params: { startDate: string; endDate: string; outletId?: string }) {
    const paramsStr = new URLSearchParams(params as Record<string, string>).toString();
    return this.request<{ period: { start: Date; end: Date }; summary: any; tierDistribution: any[]; topCustomers: any[] }>(`/api/v1/reports/customers?${new URLSearchParams(params as Record<string, string>).toString()}`);
  }

  async getTaxReport(params: { startDate: string; endDate: string; outletId?: string }) {
    const paramsStr = new URLSearchParams(params as Record<string, string>).toString();
    return this.request<{
      period: { start: Date; end: Date };
      summary: { totalTransactions: number; totalPPNIn: number; totalPPNOut: number; netPPN: number };
      byOutlet: any[];
      transactions: any[];
    }>(`/api/v1/reports/tax?${new URLSearchParams(params as Record<string, string>).toString()}`);
  }

  async getCashSessionReport(outletId: string, params: { startDate: string; endDate: string }) {
    const paramsStr = new URLSearchParams(params as Record<string, string>).toString();
    return this.request<{
      period: { start: Date; end: Date };
      sessions: any[];
      summary: any;
    }>(`/api/v1/reports/cash-session?outletId=${outletId}&${paramsStr}`);
  }

  async exportReport(type: 'sales' | 'stock' | 'customers' | 'tax' | 'cash', params: any, outletId?: string) {
    const paramsStr = new URLSearchParams({ ...params, outletId: outletId || '' }).toString();
    return this.request<{ success: boolean; downloadUrl: string; data: any }>(`/api/v1/reports/export/${type}?${paramsStr}`);
  }

  // Settings
  async getSettings() {
    return this.request<OutletSettings>('/api/v1/settings/outlet');
  }

  async updateSettings(data: Partial<OutletSettings>) {
    return this.request<OutletSettings>('/api/v1/settings/outlet', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async getTaxSettings() {
    return this.request<{
      taxEnabled: boolean;
      taxRate: number;
      taxInclusive: boolean;
      taxNumber?: string;
    }>('/api/v1/settings/tax');
  }

  async updateTaxSettings(data: { taxEnabled?: boolean; taxRate?: number; taxInclusive?: boolean; taxNumber?: string }) {
    return this.request<{ taxEnabled: boolean; taxRate: number; taxInclusive: boolean; taxNumber?: string }>('/api/v1/settings/tax', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async getReceiptSettings() {
    return this.request<{
      receiptHeader: string;
      receiptFooter: string;
      autoPrint: boolean;
      printerType: string;
      printerConfig: any;
    }>('/api/v1/settings/receipt');
  }

  async updateReceiptSettings(data: { receiptHeader?: string; receiptFooter?: string; autoPrint?: boolean; printerType?: string; printerConfig?: any }) {
    return this.request<{
      receiptHeader: string;
      receiptFooter: string;
      autoPrint: boolean;
      printerType: string;
      printerConfig: any;
    }>('/api/v1/settings/receipt', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async getDefaults() {
    return this.request<any>('/api/v1/settings/defaults');
  }
}

// Export singleton instance
export const api = new ApiClient();

// React Query hooks factory
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/authStore';

export function useAuth() {
  const { user, isAuthenticated, isLoading, setAuth, logout: logoutStore } = useAuthStore();
  
  const loginMutation = useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) => api.login(email, password),
    onSuccess: (data) => {
      setAuth(data);
    },
  });

  const logoutMutation = useMutation({
    mutationFn: () => api.logout(),
    onSuccess: () => {
      logoutStore();
    },
  });

  const refreshMutation = useMutation({
    mutationFn: () => api.refresh(),
    onSuccess: (data) => {
      useAuthStore.getState().setTokens(data.accessToken, data.refreshToken);
    },
  });

  return {
    user,
    isAuthenticated,
    isLoading,
    login: loginMutation.mutateAsync,
    logout: logoutMutation.mutateAsync,
    refresh: refreshMutation.mutateAsync,
    isLoggingIn: loginMutation.isPending,
    isLoggingOut: logoutMutation.isPending,
    loginError: loginMutation.error,
  };
}

// Generic hooks
export function useApiQuery<T>(key: unknown[], fn: () => Promise<T>, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: key,
    queryFn: fn,
    enabled: options?.enabled ?? true,
    staleTime: 30000,
    retry: 1,
  });
}

export function useApiMutation<TData, TVariables>(mutationFn: (vars: TVariables) => Promise<TData>, options?: { onSuccess?: (data: TData) => void; onError?: (error: Error) => void }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (data) => {
      options?.onSuccess?.(data);
      // Invalidate relevant queries
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['stock'] });
      queryClient.invalidateQueries({ queryKey: ['customers'] });
    },
    onError: options?.onError,
  });
}

// Specific hooks
export function useProducts(params?: { page?: number; limit?: number; search?: string; categoryId?: string }) {
  return useApiQuery(['products', params] as const, () => api.getProducts(params));
}

export function useProduct(id: string) {
  return useApiQuery(['product', id] as const, () => api.getProduct(id), { enabled: !!id });
}

export function useCategories(params?: { page?: number; limit?: number; search?: string }) {
  return useApiQuery(['categories', params] as const, () => api.getCategories(params));
}

export function useStock(params?: { page?: number; limit?: number; search?: string; outletId?: string }) {
  return useApiQuery(['stock', params], () => api.getStock(params));
}

export function useLowStock(outletId?: string) {
  return useApiQuery(['stock', 'low', outletId], () => api.getLowStock(outletId));
}

export function useStockSummary(outletId?: string) {
  return useApiQuery(['stock', 'summary', outletId], () => api.getStockSummary(outletId));
}

export function useTransactions(params?: { page?: number; limit?: number; search?: string; status?: string; startDate?: string; endDate?: string }) {
  return useApiQuery(['transactions', params], () => api.getTransactions(params));
}

export function useTransaction(id: string) {
  return useApiQuery(['transaction', id], () => api.getTransaction(id), { enabled: !!id });
}

export function useCustomers(params?: { page?: number; limit?: number; search?: string; tier?: string }) {
  return useApiQuery(['customers', params] as const, () => api.getCustomers(params));
}

export function useCustomer(id: string) {
  return useApiQuery(['customer', id], () => api.getCustomer(id), { enabled: !!id });
}

export function useCustomerDebts(customerId: string) {
  return useApiQuery(['customers', customerId, 'debts'], () => api.getCustomerDebts(customerId), { enabled: !!customerId });
}

export function useDebtSummary() {
  return useApiQuery(['customers', 'debt-summary'], () => api.getDebtSummary());
}

export function useOutlets(params?: { page?: number; limit?: number; search?: string }) {
  return useApiQuery(['outlets', params], () => api.getOutlets(params), {});
}

export function useOutlet(id: string) {
  return useApiQuery(['outlet', id], () => api.getOutlet(id), { enabled: !!id });
}

export function useOutletSettings(outletId: string) {
  return useApiQuery(['outlet', outletId, 'settings'], () => api.getOutletSettings(outletId), { enabled: !!outletId });
}

export function useSettings() {
  return useApiQuery(['settings'], () => api.getSettings(), {});
}

export function useTaxSettings() {
  return useApiQuery(['settings', 'tax'], () => api.getTaxSettings());
}

export function useReceiptSettings() {
  return useApiQuery(['settings', 'receipt'], () => api.getReceiptSettings());
}

export function useDailySalesReport(outletId: string, date: string) {
  return useQuery<unknown, Error, unknown, readonly [string, string, string, string]>({
    queryKey: ['reports', 'daily', outletId, date] as const,
    queryFn: function() { return api.getDailySalesReport(outletId, date); },
    enabled: !!outletId && !!date,
    staleTime: 30000,
    retry: 1,
  });
}

export function useSalesReport(params: { startDate: string; endDate: string; outletId?: string }) {
  return useQuery({
    queryKey: ['reports', 'sales', params],
    queryFn: function() { return api.getSalesReport(params); },
    enabled: !!params.startDate && !!params.endDate && !!params.outletId,
    staleTime: 30000,
    retry: 1,
  });
}

export function useStockReport(outletId?: string) {
  return useQuery({
    queryKey: ['reports', 'stock', outletId],
    queryFn: function() { return api.getStockReport(outletId); },
    enabled: !!outletId,
    staleTime: 30000,
    retry: 1,
  });
}

export function useCustomerReport(params: { startDate: string; endDate: string; outletId?: string }) {
  return useQuery({
    queryKey: ['reports', 'customers', params],
    queryFn: function() { return api.getCustomerReport(params); },
    enabled: !!params.startDate && !!params.endDate && !!params.outletId,
    staleTime: 30000,
    retry: 1,
  });
}

export function useTaxReport(params: { startDate: string; endDate: string; outletId?: string }) {
  return useQuery({
    queryKey: ['reports', 'tax', params],
    queryFn: function() { return api.getTaxReport(params); },
    enabled: !!params.startDate && !!params.endDate && !!params.outletId,
    staleTime: 30000,
    retry: 1,
  });
}

export function useCashSessionReport(params: { startDate: string; endDate: string; outletId: string }) {
  return useQuery({
    queryKey: ['reports', 'cash-session', params] as const,
    queryFn: function() { return api.getCashSessionReport(params.outletId, params); },
    enabled: !!params.startDate && !!params.endDate && !!params.outletId,
    staleTime: 30000,
    retry: 1,
  });
}

export function useCreateTransaction() {
  return useApiMutation(
    (data: any) => api.createTransaction(data),
    { onSuccess: () => {} }
  );
}

export function useRefundTransaction() {
  return useApiMutation(
    ({ id, data }: { id: string; data: any }) => api.refundTransaction(id, data),
    { onSuccess: () => {} }
  );
}

export function useVoidTransaction() {
  return useApiMutation(
    ({ id, reason }: { id: string; reason: string }) => api.voidTransaction(id, reason),
    { onSuccess: () => {} }
  );
}

export function useCreateCustomer() {
  return useApiMutation(
    (data: any) => api.createCustomer(data),
    { onSuccess: () => {} }
  );
}

export function useUpdateCustomer() {
  return useApiMutation(
    ({ id, data }: { id: string; data: any }) => api.updateCustomer(id, data),
    { onSuccess: () => {} }
  );
}

export function usePayDebt() {
  return useApiMutation(
    ({ customerId, data }: { customerId: string; data: any }) => api.payDebt(customerId, data),
    { onSuccess: () => {} }
  );
}

export function useAdjustStock() {
  return useApiMutation(
    (data: any) => api.adjustStock(data),
    { onSuccess: () => {} }
  );
}

export function useTransferStock() {
  return useApiMutation(
    (data: any) => api.transferStock(data),
    { onSuccess: () => {} }
  );
}