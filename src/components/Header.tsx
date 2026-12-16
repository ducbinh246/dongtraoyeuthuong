import { motion } from 'motion/react';
import { ShieldCheck, ShoppingBag, User as UserIcon } from 'lucide-react';
import { CAMPAIGN_ASSETS } from '../data/campaignData';
import type { AppRoleMode, AppSectionTab } from '../types/campaign';

interface HeaderProps {
  activeTab: AppSectionTab;
  onSelectTab: (tab: AppSectionTab) => void;
  cartCount: number;
  onOpenCart: () => void;
  onOpenDonate: () => void;
  currentUserEmail?: string | null;
  currentUserName?: string | null;
  onOpenAccountModal: () => void;
  isAuthorizedAdmin: boolean;
  roleMode: AppRoleMode;
  onToggleRoleMode: (mode: AppRoleMode) => void;
}

const NAV_TABS: { id: AppSectionTab; label: string; adminOnly?: boolean }[] = [
  { id: 'home', label: 'Trang chủ' },
  { id: 'storefront', label: 'Gian hàng' },
  { id: 'leaderboard', label: 'Vinh danh' },
  { id: 'admin', label: 'Quản trị' },
];

export function Header({
  activeTab,
  onSelectTab,
  cartCount,
  onOpenCart,
  onOpenDonate,
  currentUserEmail,
  currentUserName,
  onOpenAccountModal,
  isAuthorizedAdmin,
  roleMode,
  onToggleRoleMode,
}: HeaderProps) {
  const shortAccountLabel = currentUserEmail
    ? (currentUserName?.trim() || currentUserEmail.split('@')[0] || 'Tài khoản').slice(0, 14)
    : 'Đăng nhập';
  return (
    <header className="sticky top-0 z-40 bg-white/92 backdrop-blur-md border-b border-[#E2E7E0]">
      <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-12 h-16 flex items-center justify-between gap-3">
        {/* Zone 1: Official Transparent Logos + Campaign Name */}
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className="flex items-center gap-2.5 text-left group cursor-pointer shrink-0"
        >
          <div className="flex items-center gap-1.5 shrink-0">
            <img
              src={CAMPAIGN_ASSETS.apdLogo}
              alt="Logo Học viện Chính sách và Phát triển"
              className="h-9 sm:h-10 w-auto object-contain transition-transform duration-300 group-hover:scale-105"
            />
            <img
              src={CAMPAIGN_ASSETS.facultyLogo}
              alt="Logo Khoa Kinh tế"
              className="h-9 sm:h-10 w-auto object-contain transition-transform duration-300 group-hover:scale-105"
            />
          </div>
          <span className="inline-flex flex-col items-center justify-center whitespace-nowrap select-none leading-none">
            <span className="font-poster-serif text-[16px] sm:text-[18px] font-medium tracking-[-0.01em] text-[#15221B] leading-[1]">
              Đông trao
            </span>
            <span className="font-poster-impact text-[15px] sm:text-[17px] uppercase tracking-[0.03em] text-[#0F6A4A] leading-[1] mt-[3px]">
              YÊU THƯƠNG
            </span>
          </span>
        </button>

        {/* Zone 2: Clean Single-Row Navigation Tabs with Animated Active Indicator */}
        <nav aria-label="Điều hướng chính" className="hidden md:flex items-center gap-1">
          {NAV_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            const isAdminTab = tab.id === 'admin';
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  if (isAdminTab && isAuthorizedAdmin) {
                    onToggleRoleMode('admin');
                  }
                  onSelectTab(tab.id);
                }}
                className={`relative px-4 py-2 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer rounded-lg ${
                  isActive ? 'text-[#0F6A4A]' : 'text-[#4B5D52] hover:text-[#15221B]'
                }`}
              >
                <span className="relative z-10 inline-flex items-center gap-1.5">
                  {isAdminTab && isAuthorizedAdmin && (
                    <ShieldCheck className="w-3.5 h-3.5 text-[#0F6A4A]" />
                  )}
                  {tab.label}
                </span>
                {isActive && (
                  <motion.span
                    layoutId="headerActiveNavPill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-[#EDF5F0] border border-[#CFE4D8]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Account + Dedicated Cart Button (with live count) + Primary Donate Action */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            data-testid="header-account-btn"
            aria-label={currentUserEmail ? `Tài khoản ${currentUserEmail}` : 'Đăng nhập hoặc đăng ký tài khoản'}
            onClick={onOpenAccountModal}
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              currentUserEmail
                ? 'bg-[#EDF5F0] text-[#0F6A4A] border-[#A7D3BC] hover:bg-[#DFEFE6]'
                : 'bg-white text-[#15221B] border-[#D4DCD2] hover:bg-[#F5F8F5]'
            }`}
          >
            <UserIcon className="w-4 h-4 text-[#0F6A4A] shrink-0" />
            <span className="hidden lg:inline max-w-[110px] truncate">{shortAccountLabel}</span>
            {currentUserEmail && (
              <span
                aria-hidden="true"
                className="w-1.5 h-1.5 rounded-full bg-[#10B981] shrink-0"
              />
            )}
          </button>

          <motion.button
            type="button"
            data-testid="header-cart-btn"
            aria-label={`Mở giỏ hàng (${cartCount} món)`}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            onClick={onOpenCart}
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              cartCount > 0
                ? 'bg-[#EDF5F0] text-[#0F6A4A] border-[#A7D3BC] hover:bg-[#DFEFE6]'
                : 'bg-white text-[#15221B] border-[#D4DCD2] hover:bg-[#F5F8F5]'
            }`}
          >
            <ShoppingBag className="w-4 h-4 text-[#0F6A4A] shrink-0" />
            <span className="hidden sm:inline">Giỏ hàng</span>
            <motion.span
              key={cartCount}
              data-testid="header-cart-count"
              initial={{ scale: 1.3 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 500, damping: 20 }}
              className={`inline-flex items-center justify-center min-w-5 h-5 px-1 text-[11px] font-mono font-bold rounded-md tabular-nums ${
                cartCount > 0
                  ? 'bg-[#FACC15] text-[#15221B]'
                  : 'bg-[#E8ECE7] text-[#4B5D52]'
              }`}
            >
              {cartCount}
            </motion.span>
          </motion.button>

          <motion.button
            type="button"
            data-testid="header-donate-btn"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            onClick={onOpenDonate}
            className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#0F6A4A] rounded-lg hover:bg-[#0B5339] shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Ủng hộ ngay</span>
          </motion.button>
        </div>
      </div>

      {/* Authorized Admin Quick Mode Switcher Strip (only visible to verified admins) */}
      {isAuthorizedAdmin && (
        <div className="bg-[#0F241A] text-white/90 border-t border-white/10">
          <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-12 py-1.5 flex items-center justify-between gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium truncate">
              <ShieldCheck className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
              <span className="truncate">
                {roleMode === 'admin'
                  ? 'Đang ở chế độ Quản trị viên (Toàn quyền tra cứu đơn, sửa giá, phân quyền)'
                  : 'Đang xem ở chế độ Người dùng (ẩn công cụ quản trị)'}
              </span>
            </span>
            <div className="flex items-center gap-1 bg-white/10 p-0.5 rounded-md shrink-0">
              <button
                type="button"
                onClick={() => {
                  onToggleRoleMode('user');
                  if (activeTab === 'admin') onSelectTab('home');
                }}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                  roleMode === 'user'
                    ? 'bg-white text-[#15221B]'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                Người dùng
              </button>
              <button
                type="button"
                onClick={() => {
                  onToggleRoleMode('admin');
                  onSelectTab('admin');
                }}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                  roleMode === 'admin'
                    ? 'bg-[#FACC15] text-[#15221B]'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                Quản trị viên
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Compact Navigation Bar */}
      <nav
        aria-label="Điều hướng di động"
        className="md:hidden border-t border-[#E2E7E0] bg-white px-2 py-1.5 flex items-center justify-around gap-1"
      >
        {NAV_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onSelectTab(tab.id)}
              className={`flex-1 py-1.5 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                isActive ? 'bg-[#EDF5F0] text-[#0F6A4A]' : 'text-[#4B5D52] hover:text-[#15221B]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
