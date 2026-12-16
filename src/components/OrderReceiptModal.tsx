import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Copy, Heart, Info, X } from 'lucide-react';
import {
  CAMPAIGN_ASSETS,
  CAMPAIGN_FACULTY,
  CAMPAIGN_LOCATION,
  CAMPAIGN_NAME,
} from '../data/campaignData';
import type { ContributionRecord } from '../types/campaign';
import { CERTIFICATE_THRESHOLD_VND, formatVnd } from '../utils/campaignLogic';

interface OrderReceiptModalProps {
  contribution: ContributionRecord | null;
  onClose: () => void;
}

export function OrderReceiptModal({ contribution, onClose }: OrderReceiptModalProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyCode = async () => {
    if (!contribution) return;
    try {
      await navigator.clipboard.writeText(contribution.pickupCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <AnimatePresence>
      {contribution && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="order-receipt-title"
          data-testid="order-receipt-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-[#0D1912]/74 flex items-center justify-center p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 14 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="bg-white rounded-2xl max-w-lg w-full overflow-hidden border border-[#E2E7E0] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Thank-You Banner */}
            <div className="bg-[#0F6A4A] px-6 py-5 text-white flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <Heart className="w-5 h-5 text-[#FACC15]" />
                </div>
                <div>
                  <h2 id="order-receipt-title" className="font-display text-xl font-bold">
                    Đã ghi nhận đóng góp của bạn
                  </h2>
                  <p className="text-xs text-white/85 mt-0.5">
                    {CAMPAIGN_NAME} · {CAMPAIGN_FACULTY}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Đóng phiếu xác nhận"
                onClick={onClose}
                className="p-1.5 rounded-lg text-white/80 hover:bg-white/15 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Dual Logos & Donor Info */}
              <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#E2E7E0]">
                <div className="min-w-0">
                  <p className="text-xs text-[#5E7065]">Người đóng góp</p>
                  <p className="font-display text-lg font-bold text-[#15221B] truncate">
                    {contribution.donorName}
                  </p>
                  {(contribution.studentId || contribution.className) && (
                    <p className="text-xs text-[#4B5D52] mt-0.5">
                      {[contribution.studentId ? `MSV ${contribution.studentId}` : '', contribution.className]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <img
                    src={CAMPAIGN_ASSETS.apdLogo}
                    alt="Logo APD"
                    className="h-9 w-auto object-contain"
                  />
                  <img
                    src={CAMPAIGN_ASSETS.facultyLogo}
                    alt="Logo Khoa Kinh tế"
                    className="h-9 w-auto object-contain"
                  />
                </div>
              </div>

              {/* Pickup Code Box */}
              <div className="bg-[#EDF5F0] border border-[#CBE4D6] rounded-xl p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#0F6A4A]">
                    Mã đối chiếu đơn hàng
                  </p>
                  <p
                    data-testid="receipt-pickup-code"
                    className="font-mono text-2xl font-bold text-[#15221B] mt-0.5"
                  >
                    {contribution.pickupCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyCode()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0F6A4A] bg-white border border-[#B7DEC9] rounded-lg hover:bg-[#F9FAF8] cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Đã sao chép' : 'Sao chép mã'}
                </button>
              </div>

              {/* Order Summary */}
              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[#4B5D52]">Nội dung</span>
                  <span className="font-medium text-[#15221B] text-right">
                    {contribution.itemsSummary}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[#4B5D52]">Số tiền đã xác nhận</span>
                  <span className="font-mono font-bold text-[#0F6A4A] tabular-nums">
                    {formatVnd(contribution.amount)}
                  </span>
                </div>
                {contribution.type === 'preorder' && (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[#4B5D52]">Địa điểm nhận đồ</span>
                    <span className="text-xs font-medium text-[#15221B] text-right">
                      {CAMPAIGN_LOCATION}
                    </span>
                  </div>
                )}
              </div>

              {/* Clear explanation why certificate is not issued for < 50,000 VND */}
              <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-3.5 flex items-start gap-2.5 text-xs text-[#92400E]">
                <Info className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  Trân trọng cảm ơn tấm lòng của bạn! Theo quy định chiến dịch,{' '}
                  <strong>Giấy Chứng Nhận Nhà Hảo Tâm</strong> được cấp tự động cho các đơn hàng
                  hoặc khoản ủng hộ <strong>từ {formatVnd(CERTIFICATE_THRESHOLD_VND)} trở lên</strong>.
                  Vui lòng lưu lại mã đối chiếu <span className="font-mono font-bold">{contribution.pickupCode}</span> để Ban Tổ Chức kiểm tra khi nhận đồ.
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 px-5 text-sm font-semibold text-white bg-[#0F6A4A] rounded-lg hover:bg-[#0B5339] transition-colors cursor-pointer"
              >
                Hoàn tất
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
