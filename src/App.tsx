import {
  BarChart3,
  BookOpen,
  Menu,
  Package,
  Settings,
  ShoppingCart,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { CloudSyncPanel } from './components/CloudSyncPanel';
import { CustomersView } from './components/CustomersView';
import { FinanceView } from './components/FinanceView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OverviewView } from './components/OverviewView';
import { PosView } from './components/PosView';
import { ProductsView } from './components/ProductsView';
import { ProductThumbnail } from './components/ProductThumbnail';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ReceiptModal } from './components/ReceiptModal';
import { SettingsView } from './components/SettingsView';
import { useBusinessStore } from './hooks/useBusinessStore';
import type { NavSection, SaleTransaction } from './types/business';

const NAV_ITEMS: { id: NavSection; label: string; icon: typeof BarChart3 }[] = [
  { id: 'overview', label: 'Ringkasan', icon: BarChart3 },
  { id: 'pos', label: 'Kasir & Penjualan', icon: ShoppingCart },
  { id: 'products', label: 'Produk & Stok', icon: Package },
  { id: 'finance', label: 'Keuangan & Kas', icon: BookOpen },
  { id: 'customers', label: 'Pelanggan', icon: Users },
  { id: 'settings', label: 'Pengaturan', icon: Settings },
];

export default function App() {
  const {
    state,
    syncStatus,
    syncError,
    retrySync,
    updateProfile,
    addProduct,
    updateProduct,
    deleteProduct,
    adjustStock,
    addCustomer,
    updateCustomer,
    deleteCustomer,
    createSale,
    addCashflowEntry,
    deleteCashflowEntry,
    updateDrawerDenomination,
    addCashDrawer,
    switchPreset,
    clearAllData,
    importState,
  } = useBusinessStore();

  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState<SaleTransaction | null>(null);
  const [installBannerDismissed, setInstallBannerDismissed] = useState(false);

  const currentNavLabel =
    NAV_ITEMS.find((item) => item.id === activeSection)?.label ?? 'Ringkasan';

  const handleNavClick = (section: NavSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar (248px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[248px] lg:shrink-0 bg-white border-r border-slate-200">
        <div className="h-14 px-4 flex items-center border-b border-slate-200">
          <button
            type="button"
            onClick={() => handleNavClick('overview')}
            className="flex items-center gap-2.5 min-w-0 text-left"
          >
            {state.profile.logoUrl && (
              <ProductThumbnail
                src={state.profile.logoUrl}
                alt={`Logo ${state.profile.name}`}
                fit="contain"
                className="w-8 h-8 rounded border border-slate-200 bg-white p-0.5"
              />
            )}
            <span className="text-base font-bold tracking-tight text-slate-900 truncate whitespace-nowrap">
              {state.profile.name || 'WARUNG FOSMECH'}
            </span>
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Navigasi utama">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-teal-700' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200">
          <p className="text-xs font-medium text-slate-900 truncate">{state.profile.name}</p>
          <p className="text-xs text-slate-500 truncate mt-0.5">
            {state.products.length} item · {state.sales.length} transaksi
          </p>
          <CloudSyncPanel
            variant="sidebar"
            syncStatus={syncStatus}
            syncError={syncError}
            onRetrySync={retrySync}
          />
          <PWAInstallButton variant="sidebar" />
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[80vw] bg-white border-r border-slate-200 flex flex-col">
            <div className="h-14 px-4 flex items-center justify-between gap-2 border-b border-slate-200">
              <div className="flex items-center gap-2.5 min-w-0">
                {state.profile.logoUrl && (
                  <ProductThumbnail
                    src={state.profile.logoUrl}
                    alt={`Logo ${state.profile.name}`}
                    fit="contain"
                    className="w-8 h-8 rounded border border-slate-200 bg-white p-0.5"
                  />
                )}
                <span className="text-base font-bold tracking-tight text-slate-900 truncate whitespace-nowrap">
                  {state.profile.name || 'WARUNG FOSMECH'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded"
                aria-label="Tutup menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-teal-50 text-teal-800'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${isActive ? 'text-teal-700' : 'text-slate-400'}`}
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200">
              <p className="text-xs font-medium text-slate-900 truncate">{state.profile.name}</p>
              <CloudSyncPanel
                variant="sidebar"
                syncStatus={syncStatus}
                syncError={syncError}
                onRetrySync={retrySync}
              />
              <PWAInstallButton variant="sidebar" />
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb on left, 1 primary CTA on right */}
        <header className="h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded-md hover:bg-slate-100"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 truncate hidden sm:inline">{state.profile.name}</span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 truncate">{currentNavLabel}</span>
            </div>
          </div>

          <div className="shrink-0">
            {activeSection !== 'pos' ? (
              <button
                type="button"
                onClick={() => handleNavClick('pos')}
                className="px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
              >
                Buka Kasir
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleNavClick('overview')}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                Lihat Ringkasan
              </button>
            )}
          </div>
        </header>

        {!installBannerDismissed && (
          <PWAInstallButton
            variant="banner"
            onDismissBanner={() => setInstallBannerDismissed(true)}
          />
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto">
          {activeSection === 'overview' && (
            <OverviewView
              sales={state.sales}
              cashflow={state.cashflow}
              cashDrawers={state.cashDrawers}
              products={state.products}
              onNavigate={handleNavClick}
              onInspectReceipt={setActiveReceipt}
            />
          )}

          {activeSection === 'pos' && (
            <PosView
              products={state.products}
              customers={state.customers}
              profile={state.profile}
              onCompleteSale={createSale}
              onShowReceipt={setActiveReceipt}
              onGoToProducts={() => handleNavClick('products')}
            />
          )}

          {activeSection === 'products' && (
            <ProductsView
              products={state.products}
              onAddProduct={addProduct}
              onUpdateProduct={updateProduct}
              onDeleteProduct={deleteProduct}
              onAdjustStock={adjustStock}
            />
          )}

          {activeSection === 'finance' && (
            <FinanceView
              cashflow={state.cashflow}
              cashDrawers={state.cashDrawers}
              onAddEntry={addCashflowEntry}
              onDeleteEntry={deleteCashflowEntry}
              onUpdateDrawerDenomination={updateDrawerDenomination}
              onAddCashDrawer={addCashDrawer}
            />
          )}

          {activeSection === 'customers' && (
            <CustomersView
              customers={state.customers}
              sales={state.sales}
              onAddCustomer={addCustomer}
              onUpdateCustomer={updateCustomer}
              onDeleteCustomer={deleteCustomer}
            />
          )}

          {activeSection === 'settings' && (
            <SettingsView
              state={state}
              syncStatus={syncStatus}
              syncError={syncError}
              onRetrySync={retrySync}
              onUpdateProfile={updateProfile}
              onSwitchPreset={switchPreset}
              onClearAllData={clearAllData}
              onImportState={importState}
            />
          )}
        </main>
      </div>

      <ReceiptModal
        sale={activeReceipt}
        profile={state.profile}
        customers={state.customers}
        onClose={() => setActiveReceipt(null)}
      />

      <OfflineIndicator />
    </div>
  );
}
