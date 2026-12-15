'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { useUIStore } from '@/stores/uiStore';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn, formatCurrency } from '@/lib/utils';
import { 
  Users, 
  Package, 
  DollarSign, 
  TrendingUp, 
  ShoppingCart, 
  Package2,
  Users2,
  Settings,
  BarChart3,
  CreditCard,
  PackageSearch,
  AlertTriangle,
  Clock,
  Plus,
  Search,
  Filter,
  Download,
  Calendar,
  ChevronDown,
  ChevronRight,
  RefreshCw,
  Loader2,
  Building2
} from 'lucide-react';

const STAT_CARDS = [
  { title: 'Total Pelanggan', value: '1,234', change: '+12%', icon: Users, color: 'text-blue-600', bg: 'bg-blue-100' },
  { title: 'Produk Aktif', value: '567', change: '+5%', icon: Package, color: 'text-green-600', bg: 'bg-green-100' },
  { title: 'Penjualan Bulan Ini', value: 'Rp 245.000.000', change: '+18%', icon: DollarSign, color: 'text-purple-600', bg: 'bg-purple-100' },
  { title: 'Transaksi Hari Ini', value: '89', change: '+23%', icon: TrendingUp, color: 'text-orange-600', bg: 'bg-orange-100' },
];

const RECENT_TRANSACTIONS = [
  { id: 'TRX-20241212-0001', customer: 'Ibu Siti', total: 150000, method: 'CASH', time: '08:30', status: 'COMPLETED' },
  { id: 'TRX-20241212-0002', customer: 'Bapak Budi', total: 89000, method: 'QRIS', time: '09:15', status: 'COMPLETED' },
  { id: 'TRX-20241212-0003', customer: 'Ibu Ani', total: 245000, method: 'CARD', time: '10:00', status: 'COMPLETED' },
  { id: 'TRX-20241212-0004', customer: 'Bapak Joko', total: 67000, method: 'TRANSFER', time: '10:45', status: 'COMPLETED' },
  { id: 'TRX-20241212-0005', customer: 'Walk-in', total: 45000, method: 'CASH', time: '11:20', status: 'COMPLETED' },
];

const LOW_STOCK_ALERTS = [
  { product: 'Beras Premium 5kg', current: 3, min: 10, outlet: 'Cabang Utama' },
  { product: 'Minyak Goreng 1L', current: 5, min: 15, outlet: 'Cabang Sudirman' },
  { product: 'Telur Ayam 1kg', current: 0, min: 20, outlet: 'Cabang Utama' },
];

export default function AdminDashboard() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuth();
  const { theme, setTheme } = useUIStore();
  const [activeTab, setActiveTab] = useState<'overview' | 'products' | 'transactions' | 'customers' | 'reports' | 'settings'>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(true);

  useEffect(() => {
    if (!isAuthenticated) {
      router.push('/login');
    }
  }, [isAuthenticated, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <Loader2 className="h-12 w-12 animate-spin text-brand-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex">
      {/* Sidebar */}
      <aside className={cn(
        'fixed left-0 top-0 z-40 h-full bg-white dark:bg-gray-900 border-r border-border dark:border-gray-700 transition-all duration-300',
        sidebarOpen ? 'w-64' : 'w-20'
      )}>
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="p-4 border-b border-border dark:border-gray-700">
            <div className={cn('flex items-center gap-3', sidebarOpen ? '' : 'justify-center')}>
              <div className="w-10 h-10 rounded-xl bg-brand-600 flex items-center justify-center">
                <Building2 className="h-6 w-6 text-white" />
              </div>
              {sidebarOpen && (
                <div>
                  <h1 className="font-bold text-lg text-foreground">Widya Admin</h1>
                  <p className="text-xs text-muted-foreground">Dashboard Admin</p>
                </div>
              )}
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
            {[
              { id: 'overview', label: 'Ringkasan', icon: <BarChart3 className="h-5 w-5" /> },
              { id: 'products', label: 'Produk', icon: <Package className="h-5 w-5" /> },
              { id: 'transactions', label: 'Transaksi', icon: <ShoppingCart className="h-5 w-5" /> },
              { id: 'customers', label: 'Pelanggan', icon: <Users2 className="h-5 w-5" /> },
              { id: 'reports', label: 'Laporan', icon: <BarChart3 className="h-5 w-5" /> },
              { id: 'settings', label: 'Pengaturan', icon: <Settings className="h-5 w-5" /> },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id as any)}
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                  activeTab === item.id
                    ? 'bg-primary/10 text-primary dark:bg-primary/20'
                    : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                )}
              >
                <span className={cn('flex-shrink-0', sidebarOpen ? 'w-5' : 'mx-auto')}>
                  {item.icon}
                </span>
                {sidebarOpen && <span>{item.label}</span>}
              </button>
            ))}
          </nav>

          {/* Footer */}
          <div className="p-4 border-t border-border dark:border-gray-700">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-brand-100 dark:bg-brand-900 flex items-center justify-center">
                <span className="text-sm font-medium text-brand-600 dark:text-brand-400">
                  {user?.fullName?.charAt(0).toUpperCase() || 'U'}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{user?.fullName}</p>
                <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
              </div>
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="p-1 rounded hover:bg-accent transition-colors"
                aria-label={sidebarOpen ? 'Tutup sidebar' : 'Buka sidebar'}
              >
                <ChevronRight className={cn('h-4 w-4 transition-transform', sidebarOpen ? 'rotate-180' : '')} />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className={cn('flex-1 ml-64 transition-all duration-300', sidebarOpen ? 'lg:ml-64' : 'lg:ml-20')}>
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-white/80 dark:bg-gray-900/80 backdrop-blur-md border-b border-border dark:border-gray-700">
          <div className="max-w-full mx-auto px-6 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <h1 className="text-2xl font-bold text-foreground capitalize">{activeTab}</h1>
              </div>
              <div className="flex items-center gap-4">
                <div className="relative hidden sm:block">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Cari..."
                    className="pl-10 pr-4 py-2 w-72 text-sm border-border bg-background rounded-lg focus:ring-2 focus:ring-primary"
                  />
                </div>
                <Button variant="ghost" size="icon" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
                  {theme === 'dark' ? <span className="text-lg">☀️</span> : <span className="text-lg">🌙</span>}
                </Button>
                <div className="flex items-center gap-3">
                  <Button variant="ghost" size="icon">
                    <CreditCard className="h-5 w-5" />
                  </Button>
                  <Button variant="ghost" size="icon">
                    <AlertTriangle className="h-5 w-5" />
                  </Button>
                  <div className="flex items-center gap-2 pl-3 border-l border-border dark:border-gray-700">
                    <div className="w-8 h-8 rounded-full bg-brand-100 dark:bg-brand-900 flex items-center justify-center">
                      <span className="text-sm font-medium text-brand-600 dark:text-brand-400">
                        {user?.fullName?.charAt(0).toUpperCase() || 'U'}
                      </span>
                    </div>
                    <div className="hidden md:block">
                      <p className="text-sm font-medium truncate">{user?.fullName}</p>
                      <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          </header>

          {/* Content */}
          <div className="p-6">
            {activeTab === 'overview' && (
              <div className="space-y-6">
                {/* Stats Cards */}
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                  {STAT_CARDS.map((stat) => (
                    <Card key={stat.title} className="hover:shadow-lg transition-shadow">
                      <CardContent className="p-6">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-medium text-muted-foreground">{stat.title}</p>
                            <p className="text-2xl font-bold text-foreground mt-1">{stat.value}</p>
                            <p className={cn('text-sm', stat.change.startsWith('+') ? 'text-green-600' : 'text-red-600')}>
                              {stat.change} vs bulan lalu
                            </p>
                          </div>
                          <div className={cn('p-3 rounded-xl', stat.bg)}>
                            <stat.icon className={cn('h-6 w-6', stat.color)} />
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>

                {/* Recent Transactions & Alerts */}
                <div className="grid gap-6 lg:grid-cols-2 mt-6">
                  {/* Recent Transactions */}
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between">
                      <CardTitle>Transaksi Terbaru</CardTitle>
                      <Button variant="ghost" size="sm">Lihat Semua</Button>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        {RECENT_TRANSACTIONS.map((tx) => (
                          <div key={tx.id} className="flex items-center justify-between p-3 hover:bg-accent rounded-lg transition-colors">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                                <ShoppingCart className="h-5 w-5 text-primary" />
                              </div>
                              <div>
                                <p className="font-medium">{tx.customer}</p>
                                <p className="text-sm text-muted-foreground">{tx.time} • {tx.method}</p>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="font-bold">{formatCurrency(tx.total)}</p>
                              <Badge variant={tx.status === 'COMPLETED' ? 'success' : 'default'}>
                                {tx.status}
                              </Badge>
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>

                  {/* Low Stock Alerts */}
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between">
                      <CardTitle className="flex items-center gap-2">
                        <AlertTriangle className="h-5 w-5 text-orange-600" />
                        Stok Menipis
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        {LOW_STOCK_ALERTS.map((alert) => (
                          <div key={alert.product} className="flex items-center justify-between p-3 bg-orange-50 dark:bg-orange-900/20 rounded-lg border border-orange-200 dark:border-orange-800">
                            <div>
                              <p className="font-medium">{alert.product}</p>
                              <p className="text-sm text-muted-foreground">{alert.outlet} • Min: {alert.min}</p>
                            </div>
                            <Badge variant={alert.current === 0 ? 'destructive' : 'warning'}>
                              Stok: {alert.current}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Quick Actions */}
                <div className="grid gap-4 md:grid-cols-4 mt-6">
                  {[
                    { label: 'Tambah Produk', icon: <Plus className="h-5 w-5" />, color: 'bg-blue-100 text-blue-600', href: '/products/new' },
                    { label: 'Transaksi Baru', icon: <Plus className="h-5 w-5" />, color: 'bg-green-100 text-green-600', href: '/pos' },
                    { label: 'Tambah Pelanggan', icon: <Users2 className="h-5 w-5" />, color: 'bg-purple-100 text-purple-600', href: '/customers/new' },
                    { label: 'Laporan Harian', icon: <Calendar className="h-5 w-5" />, color: 'bg-orange-100 text-orange-600', href: '/reports/daily' },
                  ].map((action) => (
                    <Card key={action.label} className="hover:shadow-lg transition-shadow cursor-pointer" onClick={() => router.push(action.href)}>
                      <CardContent className="p-6 text-center">
                        <div className={cn('inline-flex items-center justify-center w-12 h-12 rounded-xl mb-3', action.color)}>
                          {action.icon}
                        </div>
                        <p className="font-medium">{action.label}</p>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'products' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
                  <div>
                    <h2 className="text-2xl font-bold">Kelola Produk</h2>
                    <p className="text-muted-foreground">Kelola produk, varian, dan kategori</p>
                  </div>
                  <Button onClick={() => router.push('/products/new')}>
                    <Plus className="mr-2 h-4 w-4" />
                    Tambah Produk
                  </Button>
                </div>
                <Card>
                  <CardContent>
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead>
                          <tr className="border-b border-border">
                            <th className="text-left p-4 font-medium text-muted-foreground">Produk</th>
                            <th className="text-left p-4 font-medium text-muted-foreground">Kategori</th>
                            <th className="text-right p-4 font-medium text-muted-foreground">Harga</th>
                            <th className="text-right p-4 font-medium text-muted-foreground">Stok</th>
                            <th className="text-right p-4 font-medium text-muted-foreground">Status</th>
                            <th className="text-right p-4 font-medium text-muted-foreground">Aksi</th>
                          </tr>
                        </thead>
                        <tbody>
                          {[
                            { name: 'Beras Premium 5kg', category: 'Beras', price: 75000, stock: 25, status: 'active' },
                            { name: 'Minyak Goreng 1L', category: 'Minyak', price: 18500, stock: 5, status: 'low' },
                            { name: 'Telur Ayam 1kg', category: 'Telur', price: 28000, stock: 0, status: 'out' },
                            { name: 'Mie Instan Goreng', category: 'Mie', price: 3000, stock: 100, status: 'active' },
                          ].map((product) => (
                            <tr key={product.name} className="border-b border-border hover:bg-accent/50">
                              <td className="p-4">
                                <p className="font-medium">{product.name}</p>
                              </td>
                              <td className="p-4">{product.category}</td>
                              <td className="p-4 text-right">{formatCurrency(product.price)}</td>
                              <td className="p-4 text-right">
                                <Badge variant={product.status === 'active' ? 'success' : product.status === 'low' ? 'warning' : 'destructive'}>
                                  {product.stock} {product.status === 'out' ? '(Habis)' : product.status === 'low' ? '(Menipis)' : ''}
                                </Badge>
                              </td>
                              <td className="p-4 text-right">
                                <Badge variant={product.status === 'active' ? 'success' : product.status === 'low' ? 'warning' : 'destructive'}>
                                  {product.status === 'active' ? 'Aktif' : product.status === 'low' ? 'Menipis' : 'Habis'}
                                </Badge>
                              </td>
                              <td className="p-4 text-right">
                                <Button variant="ghost" size="icon">Edit</Button>
                                <Button variant="ghost" size="icon">Hapus</Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {activeTab === 'transactions' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
                  <div>
                    <h2 className="text-2xl font-bold">Transaksi</h2>
                    <p className="text-muted-foreground">Kelola dan pantau transaksi penjualan</p>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline"><Calendar className="mr-2 h-4 w-4" />Hari Ini</Button>
                    <Button variant="outline"><Calendar className="mr-2 h-4 w-4" />Bulan Ini</Button>
                    <Button variant="outline"><Download className="mr-2 h-4 w-4" />Export</Button>
                  </div>
                </div>
                <Card>
                  <CardContent>
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead>
                          <tr className="border-b border-border">
                            <th className="text-left p-4 font-medium text-muted-foreground">No. Struk</th>
                            <th className="text-left p-4 font-medium text-muted-foreground">Pelanggan</th>
                            <th className="text-left p-4 font-medium text-muted-foreground">Waktu</th>
                            <th className="text-right p-4 font-medium text-muted-foreground">Total</th>
                            <th className="text-left p-4 font-medium text-muted-foreground">Metode</th>
                            <th className="text-left p-4 font-medium text-muted-foreground">Status</th>
                            <th className="text-right p-4 font-medium text-muted-foreground">Aksi</th>
                          </tr>
                        </thead>
                        <tbody>
                          {RECENT_TRANSACTIONS.map((tx) => (
                            <tr key={tx.id} className="border-b border-border hover:bg-accent/50">
                              <td className="p-4 font-mono font-medium">{tx.id}</td>
                              <td className="p-4">{tx.customer}</td>
                              <td className="p-4">{tx.time}</td>
                              <td className="p-4 text-right font-medium">{formatCurrency(tx.total)}</td>
                              <td className="p-4">
                                <Badge variant="outline">{tx.method}</Badge>
                              </td>
                              <td className="p-4">
                                <Badge variant={tx.status === 'COMPLETED' ? 'success' : 'default'}>{tx.status}</Badge>
                              </td>
                              <td className="p-4 text-right">
                                <Button variant="ghost" size="icon">Lihat</Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {activeTab === 'customers' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
                  <div>
                    <h2 className="text-2xl font-bold">Pelanggan</h2>
                    <p className="text-muted-foreground">Kelola data pelanggan dan piutang</p>
                  </div>
                  <Button onClick={() => router.push('/customers/new')}>
                    <Plus className="mr-2 h-4 w-4" />
                    Tambah Pelanggan
                  </Button>
                </div>
                <Card>
                  <CardContent>
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead>
                          <tr className="border-b border-border">
                            <th className="text-left p-4 font-medium text-muted-foreground">Kode</th>
                            <th className="text-left p-4 font-medium text-muted-foreground">Nama</th>
                            <th className="text-left p-4 font-medium text-muted-foreground">Telepon</th>
                            <th className="text-left p-4 font-medium text-muted-foreground">Tier</th>
                            <th className="text-right p-4 font-medium text-muted-foreground">Total Belanja</th>
                            <th className="text-right p-4 font-medium text-muted-foreground">Hutang</th>
                            <th className="text-right p-4 font-medium text-muted-foreground">Aksi</th>
                          </tr>
                        </thead>
                        <tbody>
                          {[
                            { code: 'CUST-001', name: 'Ibu Siti', phone: '081234567801', tier: 'GOLD', totalSpent: 5000000, debt: 0 },
                            { code: 'CUST-002', name: 'Bapak Budi', phone: '081234567802', tier: 'SILVER', totalSpent: 2500000, debt: 150000 },
                            { code: 'CUST-003', name: 'Ibu Ani', phone: '081234567803', tier: 'REGULAR', totalSpent: 500000, debt: 0 },
                          ].map((customer) => (
                            <tr key={customer.code} className="border-b border-border hover:bg-accent/50">
                              <td className="p-4 font-mono font-medium">{customer.code}</td>
                              <td className="p-4 font-medium">{customer.name}</td>
                              <td className="p-4">{customer.phone}</td>
                              <td className="p-4">
                                <Badge variant={
                                  customer.tier === 'GOLD' ? 'default' :
                                  customer.tier === 'SILVER' ? 'secondary' :
                                  customer.tier === 'PLATINUM' ? 'default' : 'outline'
                                }>{customer.tier}</Badge>
                              </td>
                              <td className="p-4 text-right">{formatCurrency(customer.totalSpent)}</td>
                              <td className="p-4 text-right">
                                {customer.debt > 0 ? (
                                  <Badge variant="warning">{formatCurrency(customer.debt)}</Badge>
                                ) : (
                                  <Badge variant="success">Lunas</Badge>
                                )}
                              </td>
                              <td className="p-4 text-right">
                                <Button variant="ghost" size="icon">Lihat</Button>
                                <Button variant="ghost" size="icon">Edit</Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {activeTab === 'reports' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
                  <div>
                    <h2 className="text-2xl font-bold">Laporan</h2>
                    <p className="text-muted-foreground">Laporan penjualan, stok, pajak, dan kas</p>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline"><Calendar className="mr-2 h-4 w-4" />Harian</Button>
                    <Button variant="outline"><Calendar className="mr-2 h-4 w-4" />Mingguan</Button>
                    <Button variant="outline"><Calendar className="mr-2 h-4 w-4" />Bulanan</Button>
                    <Button variant="outline"><Download className="mr-2 h-4 w-4" />Export PDF</Button>
                    <Button variant="outline"><Download className="mr-2 h-4 w-4" />Export Excel</Button>
                  </div>
                </div>
                <div className="grid gap-6 md:grid-cols-2">
                  <Card>
                    <CardHeader><CardTitle>Ringkasan Penjualan</CardTitle></CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        <div className="flex justify-between"><span>Total Penjualan</span><span className="font-bold">{formatCurrency(245000000)}</span></div>
                        <div className="flex justify-between"><span>Total Transaksi</span><span className="font-bold">1,234</span></div>
                        <div className="flex justify-between"><span>Rata-rata Transaksi</span><span className="font-bold">{formatCurrency(198000)}</span></div>
                        <div className="flex justify-between"><span>Total Diskon</span><span className="font-bold text-red-600">{formatCurrency(12500000)}</span></div>
                        <div className="flex justify-between"><span>Total PPN</span><span className="font-bold">{formatCurrency(24500000)}</span></div>
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader><CardTitle>Pembayaran</CardTitle></CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        <div className="flex justify-between"><span>Tunai</span><span className="font-bold">{formatCurrency(147000000)}</span></div>
                        <div className="flex justify-between"><span>QRIS</span><span className="font-bold">{formatCurrency(73500000)}</span></div>
                        <div className="flex justify-between"><span>Kartu</span><span className="font-bold">{formatCurrency(24500000)}</span></div>
                        <div className="flex justify-between"><span>Transfer</span><span className="font-bold">{formatCurrency(0)}</span></div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </div>
            )}

            {activeTab === 'settings' && (
              <div className="space-y-6 max-w-3xl">
                <div>
                  <h2 className="text-2xl font-bold">Pengaturan</h2>
                  <p className="text-muted-foreground">Kelola pengaturan toko dan outlet</p>
                </div>

                <Card>
                  <CardHeader><CardTitle>Pengaturan Toko</CardTitle></CardHeader>
                  <CardContent className="space-y-6">
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="storeName">Nama Toko</Label>
                        <Input id="storeName" defaultValue="Toko Makmur Jaya" />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="storeCode">Kode Toko</Label>
                        <Input id="storeCode" defaultValue="TMJ001" />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="storeAddress">Alamat</Label>
                        <Input id="storeAddress" defaultValue="Jl. Merdeka No. 123, Jakarta Pusat" />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="storePhone">Telepon</Label>
                        <Input id="storePhone" type="tel" defaultValue="021-1234567" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader><CardTitle>Pengaturan Pajak (PPN)</CardTitle></CardHeader>
                  <CardContent className="space-y-6">
                    <div className="flex items-center gap-4 p-4 bg-muted rounded-lg">
                      <input type="checkbox" id="taxEnabled" className="h-5 w-5 rounded border-border" defaultChecked={false} />
                      <label htmlFor="taxEnabled" className="text-lg font-medium cursor-pointer">Aktifkan PPN</label>
                    </div>
                    <div className="grid gap-4 md:grid-cols-3">
                      <div className="space-y-2">
                        <Label htmlFor="taxRate">Tarif PPN (%)</Label>
                        <Input id="taxRate" type="number" defaultValue="11" min="0" max="100" />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="taxInclusive">Harga Termasuk Pajak</Label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input type="checkbox" id="taxInclusive" className="h-4 w-4 rounded border-border" />
                          <span>Harga sudah termasuk PPN</span>
                        </label>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="taxNumber">NPWP</Label>
                        <Input id="taxNumber" placeholder="12.345.678.9-012.345" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader><CardTitle>Struk & Printer</CardTitle></CardHeader>
                  <CardContent className="space-y-6">
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="receiptHeader">Header Struk</Label>
                        <Input id="receiptHeader" defaultValue="TOKO MAKMUR JAYA" />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="receiptFooter">Footer Struk</Label>
                        <Input id="receiptFooter" defaultValue="Terima kasih telah berbelanja" />
                      </div>
                    </div>
                    <div className="grid gap-4 md:grid-cols-3">
                      <div className="space-y-2">
                        <Label htmlFor="printerType">Tipe Printer</Label>
                        <select id="printerType" className="w-full px-3 py-2 border-border bg-background rounded-md focus:ring-2 focus:ring-primary">
                          <option value="THERMAL">Thermal (58mm/80mm)</option>
                          <option value="A4">A4 Standard</option>
                          <option value="NONE">Tidak ada printer</option>
                        </select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="autoPrint">Cetak Otomatis</Label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input type="checkbox" id="autoPrint" className="h-4 w-4 rounded border-border" defaultChecked />
                          <span>Cetak struk otomatis setelah transaksi</span>
                        </label>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        </main>
      </div>
  );
}

