'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { useUIStore } from '@/stores/uiStore';
import { usePOSCartStore } from '@/stores/posCartStore';
import { useKeyboardShortcuts, useShortcut } from '@/hooks/use-keyboard-shortcuts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { cn, formatCurrency } from '@/lib/utils';
import { 
  ShoppingCart, 
  Plus, 
  Minus, 
  Trash2, 
  CreditCard, 
  Banknote, 
  Smartphone,
  User,
  LogOut,
  Settings,
  ChevronDown,
  Search,
  X,
  Loader2,
  AlertCircle,
  CheckCircle2
} from 'lucide-react';

const POS_KEYBOARD_SHORTCUTS = [
  { key: 'f1', description: 'Bayar (F1)', action: 'pay' },
  { key: 'f2', description: 'Hutang (F2)', action: 'debt' },
  { key: 'f3', description: 'Diskon (F3)', action: 'discount' },
  { key: 'f4', description: 'Cek Stok (F4)', action: 'checkStock' },
  { key: 'f5', description: 'Cari Pelanggan (F5)', action: 'findCustomer' },
  { key: 'f6', description: 'Batal Transaksi (F6)', action: 'cancel' },
  { key: 'f7', description: 'Reprint Struk (F7)', action: 'reprint' },
  { key: 'f8', description: 'Tutup Shift (F8)', action: 'closeShift' },
];

function ProductSearch({ onSelect, onScan }: { onSelect: (product: any) => void; onScan?: (barcode: string) => void }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const searchProducts = async (q: string) => {
    if (!q.trim()) {
      setResults([]);
      return;
    }
    setLoading(true);
    try {
      const response = await fetch(`/api/products/search?q=${encodeURIComponent(q)}`);
      const data = await response.json();
      if (data.success) {
        setResults(data.data);
      }
    } catch (error) {
      console.error('Search error:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timeout = setTimeout(() => {
      searchProducts(query);
    }, 300);
    return () => clearTimeout(timeout);
  }, [query]);

  return (
    <div className="relative w-full">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari produk (nama, SKU, barcode)..."
          className="w-full pl-10 pr-4 py-3 text-lg border-border bg-background rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
          placeholder="Cari produk (nama, SKU, barcode)..."
          autoComplete="off"
          autoFocus
        />
        {loading && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        )}
      </div>
      {results.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-background border-border rounded-lg shadow-lg max-h-96 overflow-y-auto z-50">
          {results.map((product: any) => (
            <button
              key={product.id}
              onClick={() => onSelect(product)}
              className="w-full px-4 py-3 text-left hover:bg-accent transition-colors border-b border-border last:border-0 flex items-center gap-3 p-2"
            >
              <div className="flex-1 min-w-0">
                <p className="font-medium text-lg truncate">{product.name}</p>
                <p className="text-sm text-muted-foreground">
                  {product.variants?.[0]?.name ? `${product.variants[0].name} • ` : ''}
                  {formatCurrency(product.variants?.[0]?.price || product.basePrice)}
                </p>
                <p className="text-xs text-muted-foreground truncate">SKU: {product.sku} {product.barcode ? `• Barcode: ${product.barcode}` : ''}</p>
              </div>
              <Badge variant="info" className="text-xs">
                Stok: {product.totalStock || 0}
              </Badge>
            </button>
          ))}
        </div>
      </div>
    );
  }

function CartItem({ item, onUpdateQty, onRemove, onDiscount }: { item: any; onUpdateQty: (id: string, qty: number) => void; onRemove: (id: string) => void; onDiscount: (id: string) => void }) {
  const [showDiscount, setShowDiscount] = useState(false);
  const [discountValue, setDiscountValue] = useState('');
  const [discountType, setDiscountType] = useState<'NONE' | 'PERCENT' | 'AMOUNT'>('NONE');

  const subtotal = item.price * item.quantity;
  const discountAmount = item.discountType === 'PERCENT' ? (item.price * item.quantity * item.discount) / 100 : item.discount;
  const total = subtotal - discountAmount;

  return (
    <div className="flex items-center gap-3 p-3 bg-card rounded-lg border border-border hover:bg-accent transition-colors group">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-medium text-lg truncate">{item.productName}</span>
          {item.variantName && <span className="text-sm text-muted-foreground">({item.variantName})</span>}
          {item.discount > 0 && (
            <Badge variant={item.discountType === 'PERCENT' ? 'warning' : 'danger'} className="text-xs">
              -{item.discountType === 'PERCENT' ? item.discount + '%' : formatCurrency(item.discount)}
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>{item.quantity} x {formatCurrency(item.price)}</span>
          <span className="text-muted-foreground">=</span>
          <span className="font-medium">{formatCurrency(item.price * item.quantity)}</span>
          {item.discount > 0 && (
            <>
              <span className="text-muted-foreground">-</span>
              <span className="text-destructive">{formatCurrency((item.price * item.quantity * (item.discountType === 'PERCENT' ? item.discount / 100 : 1)) / (item.discountType === 'PERCENT' ? 100 / item.discount : 1))}</span>
            </>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1 bg-muted rounded-lg px-2 py-1">
          <button
            onClick={() => onUpdateQty(item.id, item.quantity - 1)}
            disabled={item.quantity <= 1}
            className="p-1 rounded hover:bg-background transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            aria-label="Kurangi"
          >
            <Minus className="h-5 w-5" />
          </button>
          <span className="w-10 text-center font-medium">{item.quantity}</span>
          <button
            onClick={() => onUpdateQty(item.id, item.quantity + 1)}
            className="p-1 rounded hover:bg-background transition-colors"
            aria-label="Tambah"
          >
            <Plus className="h-5 w-5" />
          </button>
        </div>
        <button
          onClick={() => { if (showDiscount) setShowDiscount(false); else { setShowDiscount(true); setDiscountValue(''); setDiscountType('NONE'); } }}
          className="p-2 rounded hover:bg-background transition-colors text-muted-foreground hover:text-foreground"
          aria-label={showDiscount ? 'Tutup diskon' : 'Diskon'}
        >
          <span className="text-xs font-medium">{showDiscount ? '✕' : '%'}</span>
        </button>
        <button
          onClick={() => onRemove(item.id)}
          className="p-2 rounded hover:bg-red-100 dark:hover:bg-red-900/30 transition-colors text-muted-foreground hover:text-red-500"
          aria-label="Hapus"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {showDiscount && (
        <div className="col-span-full mt-2 p-3 bg-muted rounded-lg border border-border animate-in slide-down fade-in">
          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-muted-foreground mr-2">Jenis:</label>
            <select
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value as 'NONE' | 'PERCENT' | 'AMOUNT')}
              className="px-2 py-1 text-sm border-border bg-background rounded-md focus:ring-2 focus:ring-primary"
            >
              <option value="PERCENT">Persen (%)</option>
              <option value="AMOUNT">Nominal (Rp)</option>
            </select>
          </div>
          <div className="flex items-center gap-2 mt-2">
            <input
              type="number"
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              placeholder="Masukkan nilai diskon"
              className="flex-1 px-3 py-2 text-sm border-border bg-background rounded-md focus:ring-2 focus:ring-primary"
              placeholder={discountType === 'PERCENT' ? '0-100' : 'Rp 0'}
            />
            <button
              onClick={() => {
                const value = parseFloat(discountValue);
                if (!isNaN(value) && value > 0) {
                  // Apply discount logic would go here
                  setShowDiscount(false);
                  setDiscountValue('');
                }
              }}
              className="px-4 py-2 bg-primary text-white rounded-md hover:bg-primary/90 transition-colors text-sm font-medium"
            >
              Terapkan
            </button>
            <button
              onClick={() => { setShowDiscount(false); setDiscountValue(''); }}
              className="px-3 py-2 text-sm text-muted-foreground hover:text-foreground"
            >
              Batal
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function PaymentModal({ isOpen, onClose, total, onPay }: { isOpen: boolean; onClose: () => void; total: number; onPay: (method: string, amount: number) => void }) {
  if (!isOpen) return null;

  const [paidAmount, setPaidAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'QRIS' | 'CARD' | 'TRANSFER' | 'EWALLET' | 'CREDIT' | 'OTHER'>('CASH');

  const handlePay = () => {
    const amount = parseFloat(paidAmount) || 0;
    if (amount <= 0) return;
    onPay(paymentMethod, amount);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 animate-in fade-in">
      <div className="w-full max-w-md bg-background rounded-xl shadow-xl p-6 animate-in zoom-in-95 slide-in-from-bottom-4">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold">Pembayaran</h2>
          <button onClick={onClose} className="p-1 rounded hover:bg-accent transition-colors">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-6 p-4 bg-muted rounded-lg">
          <div className="text-sm text-muted-foreground">Total</div>
          <div className="text-3xl font-bold text-foreground">{formatCurrency(total)}</div>
        </div>

        <div className="space-y-3 mb-4">
          <label className="block text-sm font-medium mb-2">Metode Pembayaran</label>
          <div className="grid grid-cols-3 gap-2">
            {(['CASH', 'QRIS', 'CARD', 'TRANSFER', 'EWALLET', 'CREDIT', 'OTHER'] as const).map((method) => (
              <button
                key={method}
                onClick={() => setPaymentMethod(method)}
                className={`p-3 rounded-lg border-2 text-sm font-medium transition-all ${
                  paymentMethod === method
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border text-muted-foreground hover:border-primary/50'
                }`}
              >
                {method}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4 mb-6">
          <div>
            <label className="block text-sm font-medium mb-1">Jumlah Bayar</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">Rp</span>
              <input
                type="number"
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
                className="w-full pl-8 pr-4 py-3 text-xl font-medium border-border bg-background rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
                placeholder="0"
                autoFocus
              />
            </div>
          </div>
          <div className="p-4 bg-muted rounded-lg">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Total</span>
              <span className="font-medium">{formatCurrency(total)}</span>
            </div>
            <div className="flex justify-between text-lg font-bold">
              <span>Dibayar</span>
              <span className={parseFloat(paidAmount || '0') >= total ? 'text-green-600' : 'text-foreground'}>
                Rp {parseFloat(paidAmount || '0').toLocaleString('id-ID')}
              </span>
            </div>
            <div className="flex justify-between text-lg font-bold text-green-600">
              <span>Kembalian</span>
              <span>{formatCurrency(Math.max(0, parseFloat(paidAmount || '0') - total))}</span>
            </div>
          </div>
        </div>

        <div className="flex gap-3">
          <Button variant="ghost" className="flex-1" onClick={onClose}>
            Batal
          </Button>
          <Button 
            className="flex-1 bg-primary text-white" 
            onClick={handlePay}
            disabled={parseFloat(paidAmount || '0') < total}
          >
            Bayar
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function POSPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuthStore();
  const { isPOSMode, togglePOSMode, theme, setTheme } = useUIStore();
  const { items, getTotal, getChangeAmount, getItemCount, addItem, removeItem, updateQuantity, clearCart, setCustomer, setPaymentMethod, setPaidAmount, setDiscount, setNotes, paymentMethod, paidAmount, discountAmount, notes, getTotal, getChangeAmount, getItemCount } = usePOSCartStore();
  const { addToast } = useToast();
  const { isPOSMode: isPOS, togglePOSMode: togglePOS } = useUIStore();
  const { shortcutsEnabled, setShortcutsEnabled } = useUIStore();
  const { registerShortcut } = useKeyboardShortcuts();
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showCustomerSearch, setShowCustomerSearch] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [isScanning, setIsScanning] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      router.push('/login');
    }
  }, [isAuthenticated, router]);

  // Initialize keyboard shortcuts
  useEffect(() => {
    const unregisterF1 = registerShortcut({ key: 'f1', action: () => handlePay(), description: 'Bayar' });
    const unregisterF2 = registerShortcut({ key: 'f2', action: () => setShowCustomerSearch(true), description: 'Hutang/Pelanggan' });
    const unregisterF3 = registerShortcut({ key: 'f3', action: () => { /* show discount modal */ }, description: 'Diskon' });
    const unregisterF4 = registerShortcut({ key: 'f4', action: () => { /* check stock */ }, description: 'Cek Stok' });
    const unregisterF5 = registerShortcut({ key: 'f5', action: () => setShowCustomerSearch(true), description: 'Cari Pelanggan' });
    const unregisterF6 = registerShortcut({ key: 'f6', action: () => clearCart(), description: 'Batal Transaksi' });
    const unregisterF7 = registerShortcut({ key: 'f7', action: () => { /* reprint */ }, description: 'Reprint Struk' });
    const unregisterF8 = registerShortcut({ key: 'f8', action: () => { /* close shift */ }, description: 'Tutup Shift' });
    const unregisterEscape = registerShortcut({ key: 'escape', action: () => { if (isPaymentOpen) setIsPaymentOpen(false); else if (showCustomerSearch) setShowCustomerSearch(false); }, description: 'Tutup Modal' });

    return () => {
      unregisterF1();
      unregisterF2();
      unregisterF3();
      unregisterF4();
      unregisterF5();
      unregisterF6();
      unregisterF7();
      unregisterF8();
      unregisterEscape();
    };
  }, []);

  const handleProductSelect = (product: any) => {
    // Add default variant or first variant
    const variant = product.variants?.[0] || {
      id: product.id,
      name: product.name,
      sku: product.sku,
      price: product.basePrice || 0,
    };
    addItem({
      productId: product.id,
      variantId: variant.id,
      productName: product.name,
      variantName: variant.name,
      sku: variant.sku,
      barcode: variant.barcode,
      unit: 'pcs',
      quantity: 1,
      price: variant.price,
      originalPrice: variant.price,
      discount: 0,
      discountType: 'NONE',
      taxRate: 0,
      taxAmount: 0,
      total: variant.price,
    });
  };

  const handlePay = () => {
    if (items.length === 0) {
      addToast({ type: 'error', message: 'Keranjang kosong!' });
      return;
    }
    setIsPaymentOpen(true);
  };

  const handlePaymentComplete = (method: string, amount: number) => {
    // Submit transaction to API
    addToast({ type: 'success', message: 'Transaksi berhasil!' });
    clearCart();
    setIsPaymentOpen(false);
  };

  const handleBarcodeScan = (barcode: string) => {
    // Search product by barcode
    // This would call the API to find product by barcode
    console.log('Scanned barcode:', barcode);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-linear-marketing dark:bg-linear-marketing">
        <Loader2 className="h-12 w-12 animate-spin text-brand-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-linear-marketing dark:bg-linear-marketing flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 bg-white/80 dark:bg-linear-panel/80 backdrop-blur-md border-b border-border dark:border-linear-borderStandard">
        <div className="max-w-full mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button variant="ghost" size="icon" onClick={() => togglePOSMode()}>
                {isPOSMode ? (
                  <span className="text-sm font-medium">Mode Admin</span>
                ) : (
                  <span className="text-sm font-medium">Mode POS</span>
                )}
              </Button>
              <Separator orientation="vertical" className="h-8 mx-2" />
              <div className="flex items-center gap-2">
                <Avatar className="h-8 w-8">
                  <AvatarImage src={user?.avatar || ''} alt={user?.fullName || ''} />
                  <AvatarFallback>{user?.fullName?.charAt(0).toUpperCase() || 'U'}</AvatarFallback>
                </Avatar>
                <div className="hidden sm:block">
                  <p className="text-sm font-medium">{user?.fullName}</p>
                  <p className="text-xs text-muted-foreground">{user?.email}</p>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="relative hidden md:block">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Cari produk (F5)..."
                  className="pl-10 pr-10 py-2 w-64 text-sm border-border bg-background rounded-lg focus:ring-2 focus:ring-primary"
                  placeholder="Cari produk..."
                />
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="relative h-10 w-10 rounded-full">
                    <Avatar className="h-10 w-10">
                      <AvatarImage src={user?.avatar || ''} alt={user?.fullName || ''} />
                      <AvatarFallback>{user?.fullName?.charAt(0).toUpperCase() || 'U'}</AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuItem onClick={() => router.push('/profile')}>
                    <User className="mr-2 h-4 w-4" />
                    Profil
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => router.push('/settings')}>
                    <Settings className="mr-2 h-4 w-4" />
                    Pengaturan
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => useAuthStore.getState().logout()} className="text-destructive">
                    <LogOut className="mr-2 h-4 w-4" />
                    Keluar
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button variant="ghost" size="icon" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
                {theme === 'dark' ? (
                  <span className="text-lg">☀️</span>
                ) : (
                  <span className="text-lg">🌙</span>
                )}
              </Button>
            </div>
          </div>
        </div>
        </header>

        <main className="flex-1 max-w-full mx-auto w-full px-4 py-6">
          {/* Keyboard Shortcuts Bar */}
          <div className="mb-4 flex flex-wrap gap-2">
            {POS_KEYBOARD_SHORTCUTS.map((shortcut) => (
              <Badge key={shortcut.key} variant="outline" className="gap-1 px-2 py-1">
                <kbd className="px-1.5 py-0.5 bg-muted rounded text-xs font-mono">
                  {shortcut.key.toUpperCase()}
                </kbd>
                <span className="text-xs">{shortcut.description}</span>
              </Badge>
            ))}
          </div>

          <div className="grid gap-6">
            {/* Left Panel - Product Search & Cart */}
            <div className="lg:col-span-2 space-y-4">
              {/* Search & Barcode Scanner */}
              <Card className="pos-surface">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-lg">Cari Produk</CardTitle>
                  <div className="flex items-center gap-2">
                    <Button variant="ghost" size="icon" onClick={() => setIsScanning(true)}>
                      <Smartphone className="h-5 w-5" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <ProductSearch onSelect={handleProductSelect} />
                </CardContent>
              </Card>

              {/* Cart */}
              <Card className="pos-surface flex-1 min-h-[400px]">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-lg">Keranjang ({getItemCount()})</CardTitle>
                  {items.length > 0 && (
                    <Button variant="posDanger" size="sm" onClick={() => { if (confirm('Bersihkan keranjang?')) clearCart(); }}>
                      <Trash2 className="mr-2 h-4 w-4" />
                      Kosongkan
                    </Button>
                  )}
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[calc(100vh-350px)] min-h-[300px]">
                    {items.length === 0 ? (
                      <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                        <ShoppingCart className="h-16 w-16 mb-4 opacity-50" />
                        <p className="text-lg">Keranjang kosong</p>
                        <p className="text-sm">Cari produk atau scan barcode untuk memulai</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {items.map((item) => (
                          <CartItem
                            key={item.id}
                            item={item}
                            onUpdateQty={updateQuantity}
                            onRemove={removeItem}
                            onDiscount={() => {}}
                          />
                        ))}
                        <Separator className="my-3" />
                        <div className="space-y-2">
                          <div className="flex justify-between text-sm">
                            <span>Subtotal</span>
                            <span className="font-medium">{formatCurrency(items.reduce((sum, item) => sum + item.price * item.quantity, 0))}</span>
                          </div>
                          {discountAmount > 0 && (
                            <div className="flex justify-between text-sm text-destructive">
                              <span>Diskon</span>
                              <span>-{formatCurrency(discountAmount)}</span>
                            </div>
                          )}
                          <div className="flex justify-between text-sm">
                            <span>Pajak</span>
                            <span>{formatCurrency(0)}</span>
                          </div>
                          <Separator />
                          <div className="flex justify-between text-lg font-bold">
                            <span>Total</span>
                            <span>{formatCurrency(getTotal())}</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </ScrollArea>
                </CardContent>
              </Card>
            </div>

            {/* Right Panel - Payment & Customer */}
            <div className="lg:col-span-1 space-y-4">
              {/* Customer */}
              <Card className="pos-surface">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-lg">Pelanggan</CardTitle>
                  <Button variant="ghost" size="icon" onClick={() => setShowCustomerSearch(true)}>
                    <Plus className="h-4 w-4" />
                  </Button>
                </CardHeader>
                <CardContent>
                  {selectedCustomer ? (
                    <div className="space-y-3">
                      <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
                        <Avatar className="h-12 w-12">
                          <AvatarFallback>{selectedCustomer.name?.charAt(0).toUpperCase()}</AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">{selectedCustomer.name}</p>
                          <p className="text-sm text-muted-foreground">{selectedCustomer.phone}</p>
                          {selectedCustomer.creditLimit > 0 && (
                            <div className="flex items-center gap-2 mt-1">
                              <Badge variant="info" className="text-xs">Limit: {formatCurrency(selectedCustomer.creditLimit)}</Badge>
                              {selectedCustomer.currentDebt > 0 && (
                                <Badge variant="warning" className="text-xs">Hutang: {formatCurrency(selectedCustomer.currentDebt)}</Badge>
                              )}
                            </div>
                          )}
                        </div>
                        <Button variant="ghost" size="icon" onClick={() => setSelectedCustomer(null)}>
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                      <div className="space-y-2">
                        <Button variant="posGhost" className="w-full justify-start" onClick={() => setSelectedCustomer(null)}>
                          <User className="mr-2 h-4 w-4" />
                          Ganti Pelanggan
                        </Button>
                        {selectedCustomer.creditLimit > 0 && selectedCustomer.currentDebt < selectedCustomer.creditLimit && (
                          <Button variant="posPrimary" className="w-full justify-start" onClick={() => setPaymentMethod('CREDIT')}>
                            <CreditCard className="mr-2 h-4 w-4" />
                            Bayar Nanti (Hutang)
                          </Button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <Button variant="posPrimary" className="w-full justify-start" onClick={() => setShowCustomerSearch(true)}>
                      <User className="mr-2 h-4 w-4" />
                      Pilih Pelanggan
                    </Button>
                  )}
                </CardContent>
              </Card>

              {/* Payment Method */}
              <Card className="pos-surface">
                <CardHeader>
                  <CardTitle className="text-lg">Metode Pembayaran</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-3 gap-2">
                    {(['CASH', 'QRIS', 'CARD', 'TRANSFER', 'EWALLET', 'CREDIT'] as const).map((method) => (
                      <button
                        key={method}
                        onClick={() => setPaymentMethod(method)}
                        className={`p-3 rounded-lg border-2 text-sm font-medium transition-all text-center ${
                          paymentMethod === method
                            ? 'border-primary bg-primary/10 text-primary'
                            : 'border-border text-muted-foreground hover:border-primary/50'
                        }`}
                      >
                        {method}
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Amount & Payment */}
              <Card className="pos-surface">
                <CardHeader>
                  <CardTitle className="text-lg">Total Pembayaran</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="p-4 bg-muted rounded-lg">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Total</span>
                        <span className="font-bold text-xl">{formatCurrency(getTotal())}</span>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-2">Jumlah Dibayar</label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">Rp</span>
                        <input
                          type="number"
                          value={paidAmount}
                          onChange={(e) => setPaidAmount(e.target.value)}
                          className="w-full pl-8 pr-4 py-3 text-xl font-bold border-border bg-background rounded-lg focus:ring-2 focus:ring-primary"
                          placeholder="0"
                        />
                      </div>
                    </div>
                    <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
                      <div className="flex justify-between text-lg font-bold text-green-700 dark:text-green-400">
                        <span>Kembalian</span>
                        <span>{formatCurrency(getChangeAmount())}</span>
                      </div>
                    </div>
                    <div className="flex gap-3">
                      <Button variant="ghost" className="flex-1" onClick={() => setIsPaymentOpen(false)}>
                        Batal
                      </Button>
                      <Button 
                        variant="posPrimary" 
                        className="flex-1" 
                        onClick={handlePay}
                        disabled={items.length === 0 || parseFloat(paidAmount) < getTotal()}
                      >
                        <CheckCircle2 className="mr-2 h-4 w-4" />
                        Bayar
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </main>

        {/* Modals */}
        {isPaymentOpen && (
          <PaymentModal 
            isOpen={isPaymentOpen} 
            onClose={() => setIsPaymentOpen(false)} 
            total={getTotal()} 
            onPay={handlePaymentComplete} 
          />
        )}

        {showCustomerSearch && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 animate-in fade-in">
            <div className="w-full max-w-md bg-background rounded-xl shadow-xl p-6 animate-in zoom-in-95 slide-in-from-bottom-4 max-h-[80vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-semibold">Cari Pelanggan</h2>
                <button onClick={() => setShowCustomerSearch(false)} className="p-1 rounded hover:bg-accent transition-colors">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="mb-4">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Cari nama, telepon, email..."
                  className="w-full pl-10 pr-4 py-3 text-lg border-border bg-background rounded-lg focus:ring-2 focus:ring-primary"
                  autoFocus
                />
              </div>
              <div className="max-h-96 overflow-y-auto space-y-2">
                {/* Customer list would go here */}
                <div className="text-center py-8 text-muted-foreground">
                  <User className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Belum ada pelanggan</p>
                  <Button className="mt-4" onClick={() => setShowCustomerSearch(false)}>Tutup</Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Toast notifications would go here */}
      </div>
    );
  }
}

export default POSPage;