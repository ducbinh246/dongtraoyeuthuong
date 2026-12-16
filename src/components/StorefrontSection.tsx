import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Award, Check, Image as ImageIcon, Minus, Plus, Settings2, ShoppingBag, Sparkles, X } from 'lucide-react';
import {
  BOOTH_GALLERY,
  CAMPAIGN_ASSETS,
  CAMPAIGN_DATES,
  CAMPAIGN_LOCATION,
  CAMPAIGN_NAME,
  FEATURED_COMBO_PRODUCT,
} from '../data/campaignData';
import type { CampaignProduct, CartItem, MenuCategory } from '../types/campaign';
import {
  calculateCartTotals,
  calculateMealsFromAmount,
  CERTIFICATE_THRESHOLD_VND,
  formatVnd,
  isEligibleForCertificate,
} from '../utils/campaignLogic';

interface StorefrontSectionProps {
  products: CampaignProduct[];
  featuredCombo?: CampaignProduct;
  cart: CartItem[];
  isAdminMode: boolean;
  onAddToCart: (product: CampaignProduct) => void;
  onUpdateQuantity: (productId: string, delta: number) => void;
  onOpenCheckoutPreorder: () => void;
  onOpenDirectDonationWithAmount: (amount: number) => void;
  onOpenAdminPriceManager: () => void;
}

const QUICK_DONATION_AMOUNTS = [30_000, 50_000, 100_000, 200_000];

type CategoryFilter = 'all' | MenuCategory;

export function StorefrontSection({
  products,
  featuredCombo = FEATURED_COMBO_PRODUCT,
  cart,
  isAdminMode,
  onAddToCart,
  onUpdateQuantity,
  onOpenCheckoutPreorder,
  onOpenDirectDonationWithAmount,
  onOpenAdminPriceManager,
}: StorefrontSectionProps) {
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [selectedQuickAmount, setSelectedQuickAmount] = useState<number>(50_000);
  const [posterModalOpen, setPosterModalOpen] = useState(false);

  const counts = useMemo(() => {
    return {
      all: products.length,
      food: products.filter((p) => p.category === 'food').length,
      drink: products.filter((p) => p.category === 'drink').length,
      gift: products.filter((p) => p.category === 'gift').length,
    };
  }, [products]);

  const filteredProducts = useMemo(() => {
    if (categoryFilter === 'all') return products;
    return products.filter((p) => p.category === categoryFilter);
  }, [products, categoryFilter]);

  const getQuantity = (productId: string) =>
    cart.find((item) => item.product.id === productId)?.quantity || 0;

  const cartSummary = useMemo(() => calculateCartTotals(cart), [cart]);
  const totalCartItems = cartSummary.itemCount;
  const totalCartVnd = cartSummary.subtotal;
  const comboQty = getQuantity(featuredCombo.id);

  return (
    <section id="dat-hang" className="w-full bg-white">
      {/* Compact Full-Bleed Storefront Editorial Banner so Menu & CTAs surface early */}
      <div className="relative w-full min-h-[180px] sm:min-h-[210px] flex items-end overflow-hidden bg-[#0E2419]">
        <img
          src={CAMPAIGN_ASSETS.highlandValleyBanner}
          alt="Khung cảnh núi đồi xanh vùng cao chiến dịch Đông trao yêu thương"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#091D14]/90 via-[#0E281C]/72 to-[#0E281C]/38"
        />
        <div className="relative z-10 w-full px-4 sm:px-6 lg:px-10 xl:px-12 py-6 sm:py-8 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-[#FDE68A] mb-1.5">
              Gian hàng {CAMPAIGN_NAME} · {CAMPAIGN_DATES} · {CAMPAIGN_LOCATION}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl lg:text-[2.35rem] font-bold text-white tracking-tight [text-wrap:balance] mb-1.5">
              Menu thực tế tại gian hàng gây quỹ
            </h2>
            <p className="text-xs sm:text-sm text-white/90 leading-relaxed">
              Đặt trước đồ ăn vặt, trà tắc, trà thái xanh hoặc quà tặng Giáng sinh — nhận đồ nhanh tại Sảnh tầng 1 Tòa C.{' '}
              <strong className="text-[#FACC15]">
                Đơn từ {formatVnd(CERTIFICATE_THRESHOLD_VND)} trở lên
              </strong>{' '}
              được cấp Giấy Chứng Nhận Nhà Hảo Tâm.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => setPosterModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-white/15 backdrop-blur-md border border-white/25 rounded-lg hover:bg-white/25 transition-colors whitespace-nowrap cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5 text-[#FACC15]" />
              Xem ảnh Menu gốc
            </motion.button>

            {/* STRICT ADMIN-ONLY PRICE MANAGER BUTTON */}
            {isAdminMode && (
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                onClick={onOpenAdminPriceManager}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#15221B] bg-[#FACC15] rounded-lg hover:bg-[#FDE047] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Settings2 className="w-3.5 h-3.5" />
                Điều chỉnh giá (Quản trị)
              </motion.button>
            )}

            {totalCartItems > 0 && (
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                onClick={onOpenCheckoutPreorder}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-[#0F241A] bg-[#86EFAC] rounded-lg hover:bg-[#4ADE80] transition-colors whitespace-nowrap cursor-pointer shadow-sm"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                Giỏ hàng ({totalCartItems}) · {formatVnd(totalCartVnd)}
              </motion.button>
            )}
          </div>
        </div>
      </div>

      <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-12 py-6 sm:py-8">
        {/* Compact 4-Photo Person-Free Product Highlight Strip */}
        <div
          data-testid="storefront-highlight-strip"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6"
        >
          {BOOTH_GALLERY.map((photo, idx) => (
            <motion.figure
              key={photo.id}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.32, delay: idx * 0.04 }}
              whileHover={{ y: -2 }}
              className="group relative rounded-xl overflow-hidden border border-[#E2E7E0] bg-[#15221B] h-24 sm:h-28 lg:h-32"
            >
              <img
                src={photo.imageUrl}
                alt={photo.imageAlt}
                className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0A1D14]/82 via-[#0A1D14]/15 to-transparent" />
              <figcaption className="absolute bottom-2 left-2.5 right-2.5 text-[11px] sm:text-xs font-semibold text-white line-clamp-2 drop-shadow-xs">
                {photo.title}
              </figcaption>
            </motion.figure>
          ))}
        </div>

        {/* Featured Fundraising Combo Section (55,000 đ — Ready for Certificate) */}
        <div
          data-testid="featured-combo-section"
          className="mb-8 rounded-2xl border-2 border-[#B7DEC9] bg-gradient-to-br from-[#F2F9F5] via-[#FFFDF7] to-[#EDF5F0] p-4 sm:p-6 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-lg bg-[#0F6A4A] text-[#FACC15] flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </span>
              <div>
                <h3 className="font-display text-lg sm:text-xl font-bold text-[#15221B]">
                  Combo Gây Quỹ - Đủ chuẩn nhận Giấy Chứng Nhận
                </h3>
                <p className="text-xs text-[#4B5D52]">
                  Đặt 1 combo vượt ngay mốc 50.000 đ — nhận trọn bộ 4 món bán chạy nhất cùng Giấy Chứng Nhận Nhà Hảo Tâm
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#0F6A4A] text-[#FEF3C7] text-xs font-bold shrink-0">
              <Award className="w-3.5 h-3.5 text-[#FACC15]" />
              Đủ chuẩn Chứng Nhận
            </span>
          </div>

          <div
            data-testid={`product-card-${featuredCombo.id}`}
            className="bg-white border border-[#D4E6DC] rounded-xl p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center"
          >
            {/* 4-Item Visual Mini Collage (100% upright & person-free) */}
            <div className="lg:col-span-5 grid grid-cols-4 lg:grid-cols-2 gap-2">
              {[
                { src: CAMPAIGN_ASSETS.menuTraThaiXanh, label: 'Trà thái xanh' },
                { src: CAMPAIGN_ASSETS.menuChanGa, label: 'Chân gà' },
                { src: CAMPAIGN_ASSETS.menuXucXichPonnie, label: 'Xúc xích' },
                { src: CAMPAIGN_ASSETS.menuLego, label: 'Lego mini' },
              ].map((item) => (
                <div
                  key={item.label}
                  className="relative aspect-[16/10] rounded-lg overflow-hidden bg-[#F1F4F0] border border-[#E2E7E0]"
                >
                  <img
                    src={item.src}
                    alt={item.label}
                    className="w-full h-full object-cover object-center"
                  />
                  <span className="absolute inset-x-0 bottom-0 px-1.5 py-0.5 text-[10px] font-semibold text-white bg-gradient-to-t from-[#0A1C13]/85 to-transparent truncate">
                    {item.label}
                  </span>
                </div>
              ))}
            </div>

            {/* Combo Details & Quick Add CTA */}
            <div className="lg:col-span-7 flex flex-col justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1.5">
                  <h4 className="font-display text-xl sm:text-2xl font-bold text-[#15221B]">
                    {featuredCombo.name} ({formatVnd(featuredCombo.price)})
                  </h4>
                  <span
                    data-testid={`product-price-${featuredCombo.id}`}
                    className="font-mono text-xl sm:text-2xl font-bold text-[#0F6A4A] tabular-nums"
                  >
                    {formatVnd(featuredCombo.price)}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[#4B5D52] leading-relaxed mb-3">
                  {featuredCombo.shortDescription}
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    '1 Trà thái xanh',
                    '1 Chân gà',
                    '1 Xúc xích',
                    '1 Lego',
                  ].map((componentName) => (
                    <div
                      key={componentName}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F5FAF7] border border-[#DCECE3] text-xs font-semibold text-[#15221B]"
                    >
                      <Check className="w-3.5 h-3.5 text-[#0F6A4A] shrink-0" />
                      <span className="truncate">{componentName}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-[#E8EFEA] flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-semibold text-[#0F6A4A] inline-flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-[#D97706] shrink-0" />
                  Đơn từ 50.000 đ trở lên · Nhận ngay Giấy Chứng Nhận bản ngang
                </p>

                {comboQty === 0 ? (
                  <motion.button
                    type="button"
                    data-testid="add-combo-am-ap-btn"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => onAddToCart(featuredCombo)}
                    aria-label={`Đặt trước ${featuredCombo.name}`}
                    className="px-5 py-2.5 text-sm font-bold text-white bg-[#0F6A4A] rounded-xl hover:bg-[#0B5339] shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Đặt trước
                  </motion.button>
                ) : (
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1 bg-[#F9FAF8] border border-[#D4DCD2] rounded-lg p-1">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.88 }}
                        aria-label={`Giảm số lượng ${featuredCombo.name}`}
                        onClick={() => onUpdateQuantity(featuredCombo.id, -1)}
                        className="w-8 h-8 flex items-center justify-center rounded-md text-[#15221B] hover:bg-white transition-colors cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </motion.button>
                      <span
                        aria-label={`Số lượng ${featuredCombo.name}`}
                        className="w-7 text-center font-mono text-sm font-bold text-[#15221B] tabular-nums"
                      >
                        {comboQty}
                      </span>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.88 }}
                        aria-label={`Tăng số lượng ${featuredCombo.name}`}
                        onClick={() => onUpdateQuantity(featuredCombo.id, 1)}
                        className="w-8 h-8 flex items-center justify-center rounded-md text-[#15221B] hover:bg-white transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </motion.button>
                    </div>
                    <button
                      type="button"
                      onClick={onOpenCheckoutPreorder}
                      className="px-4 py-2 text-xs font-bold text-[#0F241A] bg-[#FACC15] hover:bg-[#FDE047] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Thanh toán ngay
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Category Filter Bar with Animated Active Pill */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div
            role="tablist"
            aria-label="Phân loại món gian hàng"
            className="flex flex-wrap items-center gap-1 p-1 bg-[#EDF2ED] rounded-xl"
          >
            {(
              [
                { id: 'all', label: `Tất cả (${counts.all})` },
                { id: 'food', label: `Đồ ăn (${counts.food})` },
                { id: 'drink', label: `Đồ uống (${counts.drink})` },
                { id: 'gift', label: `Quà tặng (${counts.gift})` },
              ] as const
            ).map((tab) => {
              const selected = categoryFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setCategoryFilter(tab.id)}
                  className={`relative px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selected ? 'text-[#15221B]' : 'text-[#4B5D52] hover:text-[#15221B]'
                  }`}
                >
                  <span className="relative z-10">{tab.label}</span>
                  {selected && (
                    <motion.span
                      layoutId="menuCategoryPill"
                      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                      className="absolute inset-0 bg-white rounded-lg shadow-xs"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <p className="text-xs text-[#5E7065]">
            100% ảnh sản phẩm thực tế sạch sẽ · Giá cập nhật trực tiếp từ Ban Tổ Chức.
          </p>
        </div>

        {/* Clean 19-Item Menu Grid */}
        <div
          data-testid="menu-products-grid"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-5 mb-12"
        >
          {filteredProducts.map((product) => {
            const qty = getQuantity(product.id);
            return (
              <motion.div
                key={product.id}
                data-testid={`product-card-${product.id}`}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{ duration: 0.28 }}
                whileHover={product.inStock ? { y: -4 } : undefined}
                className={`group bg-[#F9FAF8] border border-[#E2E7E0] rounded-2xl overflow-hidden flex flex-col shadow-xs hover:shadow-md transition-shadow ${
                  product.inStock ? '' : 'opacity-70'
                }`}
              >
                <div className="aspect-[16/10] bg-[#F1F4F0] overflow-hidden relative">
                  {!failedImages[product.id] ? (
                    <img
                      src={product.imageUrl}
                      alt={product.imageAlt}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [product.id]: true }))
                      }
                      className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center p-4 text-center text-sm text-[#4B5D52]">
                      {product.name}
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#0A1C13]/55 to-transparent pointer-events-none" />
                  <span className="absolute bottom-2.5 left-3 text-[11px] font-semibold text-white/95 drop-shadow-xs">
                    {product.categoryLabel}
                    {product.tag ? ` · ${product.tag}` : ''}
                  </span>
                </div>

                <div className="p-4 sm:p-5 flex flex-col flex-1">
                  <div className="flex items-baseline justify-between gap-2 mb-1.5">
                    <h3 className="font-display text-lg font-bold text-[#15221B] leading-snug">
                      {product.name}
                    </h3>
                    <span className="text-[11px] text-[#5E7065] shrink-0">{product.unitLabel}</span>
                  </div>

                  <p className="text-xs sm:text-sm text-[#4B5D52] leading-relaxed mb-3 flex-1">
                    {product.shortDescription}
                  </p>

                  {product.comboNote && (
                    <p className="text-xs font-semibold text-[#B45309] mb-3">{product.comboNote}</p>
                  )}

                  <div className="pt-3.5 border-t border-[#E2E7E0] flex items-center justify-between gap-3">
                    <div>
                      <p
                        data-testid={`product-price-${product.id}`}
                        className="font-mono text-lg font-semibold text-[#0F6A4A] tabular-nums"
                      >
                        {formatVnd(product.price)}
                      </p>
                      <p className="text-[11px] text-[#5E7065]">
                        {product.inStock ? `Đơn vị: ${product.unitLabel}` : 'Tạm hết hàng tại quầy'}
                      </p>
                    </div>

                    {!product.inStock ? (
                      <button
                        type="button"
                        disabled
                        className="px-3.5 py-2 text-xs font-semibold text-[#5E7065] bg-[#E8ECE7] rounded-lg cursor-not-allowed whitespace-nowrap shrink-0"
                      >
                        Tạm hết
                      </button>
                    ) : qty === 0 ? (
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.03 }}
                        whileTap={{ scale: 0.94 }}
                        onClick={() => onAddToCart(product)}
                        aria-label={`Đặt trước ${product.name}`}
                        className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#0F6A4A] rounded-lg hover:bg-[#0B5339] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Đặt trước
                      </motion.button>
                    ) : (
                      <div className="flex items-center gap-1 bg-white border border-[#D4DCD2] rounded-lg p-1">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.88 }}
                          aria-label={`Giảm số lượng ${product.name}`}
                          onClick={() => onUpdateQuantity(product.id, -1)}
                          className="w-7 h-7 flex items-center justify-center rounded-md text-[#15221B] hover:bg-[#F1F4F0] transition-colors cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </motion.button>
                        <span
                          aria-label={`Số lượng ${product.name}`}
                          className="w-6 text-center font-mono text-sm font-semibold text-[#15221B] tabular-nums"
                        >
                          {qty}
                        </span>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.88 }}
                          aria-label={`Tăng số lượng ${product.name}`}
                          onClick={() => onUpdateQuantity(product.id, 1)}
                          className="w-7 h-7 flex items-center justify-center rounded-md text-[#15221B] hover:bg-[#F1F4F0] transition-colors cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </motion.button>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Direct Online Donation Strip with Clear >50,000 VND Certificate Notice */}
        <div className="relative rounded-2xl overflow-hidden border border-[#E2E7E0] bg-[#0F241A]">
          <img
            src={CAMPAIGN_ASSETS.heroBackdrop}
            alt="Nền Đông trao yêu thương"
            className="absolute inset-0 w-full h-full object-cover opacity-25"
          />
          <div className="relative z-10 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-xl space-y-2">
              <p className="text-xs font-semibold text-[#FDE68A] inline-flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5" />
                Ủng hộ trực tiếp không cần nhận đồ
              </p>
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-white">
                Gửi tặng trực tiếp vào quỹ {CAMPAIGN_NAME}
              </h3>
              <p className="text-sm text-white/85 leading-relaxed">
                Chọn nhanh mức ủng hộ, quét hoặc tải mã QR về máy. Các đơn từ{' '}
                <strong className="text-[#FACC15]">50.000 đ trở lên</strong> sẽ nhận ngay Giấy Chứng
                Nhận Nhà Hảo Tâm mang tên bạn.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div
                role="group"
                aria-label="Chọn mức ủng hộ nhanh"
                className="flex items-center gap-1 p-1 bg-white/12 backdrop-blur-md rounded-xl border border-white/15"
              >
                {QUICK_DONATION_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setSelectedQuickAmount(amt)}
                    className={`px-3 py-2 text-xs font-mono font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                      selectedQuickAmount === amt
                        ? 'bg-[#FACC15] text-[#0F241A]'
                        : 'text-white/85 hover:text-white'
                    }`}
                  >
                    {(amt / 1000).toLocaleString('vi-VN')}k
                  </button>
                ))}
              </div>

              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onOpenDirectDonationWithAmount(selectedQuickAmount)}
                className="px-5 py-2.5 text-sm font-bold text-[#0F241A] bg-[#86EFAC] rounded-xl hover:bg-[#4ADE80] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ủng hộ {formatVnd(selectedQuickAmount)} ({calculateMealsFromAmount(selectedQuickAmount)} suất cơm
                {isEligibleForCertificate(selectedQuickAmount) ? ' · Có chứng nhận' : ''})
              </motion.button>
            </div>
          </div>
        </div>
      </div>

      {/* Original Booth Menu Poster & Standee Lightbox */}
      <AnimatePresence>
        {posterModalOpen && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="poster-modal-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#0D1912]/75 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setPosterModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto border border-[#E2E7E0] p-5 sm:p-6 space-y-4 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h3 id="poster-modal-title" className="font-display text-xl font-bold text-[#15221B]">
                    Menu chính thức & Standee Gian hàng {CAMPAIGN_NAME}
                  </h3>
                  <p className="text-xs text-[#4B5D52]">
                    {CAMPAIGN_DATES} · {CAMPAIGN_LOCATION}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Đóng ảnh menu gốc"
                  onClick={() => setPosterModalOpen(false)}
                  className="p-2 rounded-lg text-[#4B5D52] hover:bg-[#F1F4F0] hover:text-[#15221B] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-[#F9FAF8] border border-[#E2E7E0] rounded-xl overflow-hidden">
                  <img
                    src={CAMPAIGN_ASSETS.menuPoster}
                    alt="Ảnh menu thực tế gian hàng Đông trao yêu thương"
                    className="w-full h-auto object-contain"
                  />
                </div>
                <div className="space-y-4">
                  <div className="bg-[#F9FAF8] border border-[#E2E7E0] rounded-xl overflow-hidden">
                    <img
                      src={CAMPAIGN_ASSETS.standee}
                      alt="Standee gian hàng Đông trao yêu thương tại Sảnh tầng 1 Tòa C"
                      className="w-full h-auto object-contain"
                    />
                  </div>
                  <div className="bg-[#F9FAF8] border border-[#E2E7E0] rounded-xl overflow-hidden">
                    <img
                      src={CAMPAIGN_ASSETS.squarePoster}
                      alt="Poster Gây quỹ từ thiện Đông trao yêu thương"
                      className="w-full h-auto object-contain"
                    />
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
