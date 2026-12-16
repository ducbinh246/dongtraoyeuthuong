import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Camera, Calendar, Expand, ShieldCheck, Upload, X } from 'lucide-react';
import type { ProofCategory, ProofPhotoRecord } from '../types/campaign';

interface ProofGallerySectionProps {
  proofs: ProofPhotoRecord[];
  isAdminMode?: boolean;
  onOpenAdminProofUpload?: () => void;
}

export const PROOF_CATEGORY_LABELS: Record<ProofCategory, string> = {
  handover: 'Trao quà vùng cao',
  finance: 'Sao kê / Chuyển khoản',
  booth: 'Hoạt động gian hàng',
  other: 'Minh chứng khác',
};

type FilterKey = 'all' | ProofCategory;

export function ProofGallerySection({
  proofs,
  isAdminMode = false,
  onOpenAdminProofUpload,
}: ProofGallerySectionProps) {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [activeProof, setActiveProof] = useState<ProofPhotoRecord | null>(null);

  useEffect(() => {
    if (!activeProof) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveProof(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeProof]);

  const filteredProofs = useMemo(() => {
    if (filter === 'all') return proofs;
    return proofs.filter((item) => item.category === filter);
  }, [proofs, filter]);

  return (
    <section
      id="anh-minh-chung"
      data-testid="proof-gallery-section"
      className="w-full bg-[#F9FAF8] border-t border-[#E2E7E0] py-12 sm:py-16 scroll-mt-20"
    >
      <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-12 space-y-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[#0F6A4A] inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              Minh bạch chiến dịch · Đông trao yêu thương
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#15221B] tracking-tight">
              Ảnh minh chứng & Khoảnh khắc thực tế
            </h2>
            <p className="text-sm sm:text-base text-[#4B5D52] leading-relaxed">
              Toàn bộ biên lai chuyển khoản, chứng từ mua sắm vật phẩm và hình ảnh trao tặng thực
              tế tại điểm trường được Ban Tổ Chức cập nhật công khai tại đây.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdminMode && onOpenAdminProofUpload && (
              <button
                type="button"
                onClick={onOpenAdminProofUpload}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F6A4A] rounded-lg hover:bg-[#0B5339] transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Tải thêm ảnh minh chứng
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Bar */}
        {proofs.length > 0 && (
          <div
            role="tablist"
            aria-label="Lọc ảnh minh chứng"
            className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#EDF2ED] rounded-xl w-fit"
          >
            {(
              [
                { id: 'all', label: `Tất cả (${proofs.length})` },
                { id: 'finance', label: PROOF_CATEGORY_LABELS.finance },
                { id: 'handover', label: PROOF_CATEGORY_LABELS.handover },
                { id: 'booth', label: PROOF_CATEGORY_LABELS.booth },
                { id: 'other', label: PROOF_CATEGORY_LABELS.other },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filter === tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  filter === tab.id
                    ? 'bg-white text-[#15221B] shadow-xs'
                    : 'text-[#4B5D52] hover:text-[#15221B]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {proofs.length === 0 ? (
          <div
            data-testid="proof-gallery-empty"
            className="bg-white border border-dashed border-[#C7D4C5] rounded-2xl p-8 sm:p-12 text-center w-full space-y-3"
          >
            <div className="w-12 h-12 rounded-xl bg-[#EDF5F0] text-[#0F6A4A] flex items-center justify-center mx-auto">
              <Camera className="w-6 h-6" />
            </div>
            <h3 className="font-display text-xl font-bold text-[#15221B]">
              Chưa có ảnh minh chứng được đăng tải
            </h3>
            <p className="text-sm text-[#4B5D52] leading-relaxed">
              Ban Tổ Chức Khoa Kinh tế sẽ liên tục cập nhật ảnh biên lai sao kê, hoạt động bán hàng
              và trao quà vùng cao ngay tại mục này để các nhà hảo tâm cùng theo dõi.
            </p>
            {isAdminMode && onOpenAdminProofUpload && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onOpenAdminProofUpload}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#0F6A4A] rounded-lg hover:bg-[#0B5339] cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  Tải ảnh minh chứng đầu tiên
                </button>
              </div>
            )}
          </div>
        ) : filteredProofs.length === 0 ? (
          <div className="bg-white border border-[#E2E7E0] rounded-2xl p-8 text-center text-sm text-[#4B5D52]">
            Chưa có ảnh minh chứng trong phân loại này.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredProofs.map((proof, idx) => (
              <motion.article
                key={proof.id}
                data-testid="proof-photo-card"
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.35, delay: Math.min(idx * 0.05, 0.25) }}
                className="group bg-white border border-[#E2E7E0] rounded-2xl overflow-hidden flex flex-col shadow-xs hover:shadow-md transition-shadow"
              >
                <button
                  type="button"
                  onClick={() => setActiveProof(proof)}
                  className="relative aspect-[4/3] w-full bg-[#EDF2ED] overflow-hidden text-left cursor-pointer"
                >
                  <img
                    src={proof.imageDataUrl}
                    alt={proof.title}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0D1E15]/60 via-transparent to-transparent opacity-80" />
                  <span className="absolute top-3 left-3 px-2.5 py-1 text-[11px] font-semibold bg-white/95 text-[#0F6A4A] rounded-md shadow-xs">
                    {PROOF_CATEGORY_LABELS[proof.category]}
                  </span>
                  <span className="absolute bottom-3 right-3 w-8 h-8 rounded-lg bg-black/45 text-white flex items-center justify-center backdrop-blur-xs opacity-90 group-hover:opacity-100">
                    <Expand className="w-4 h-4" />
                  </span>
                </button>

                <div className="p-5 flex flex-col flex-1 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#5E7065]">
                    {proof.dateLabel && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-[#0F6A4A]" />
                        {proof.dateLabel}
                      </span>
                    )}
                    {proof.amountLabel && (
                      <span className="font-mono font-bold text-[#0F6A4A]">
                        {proof.amountLabel}
                      </span>
                    )}
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#15221B] leading-snug">
                    {proof.title}
                  </h3>
                  {proof.caption && (
                    <p className="text-xs sm:text-sm text-[#4B5D52] leading-relaxed line-clamp-3 flex-1">
                      {proof.caption}
                    </p>
                  )}
                </div>
              </motion.article>
            ))}
          </div>
        )}
      </div>

      {/* Lightbox Modal for Proof Photo Zoom */}
      <AnimatePresence>
        {activeProof && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={activeProof.title}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#0A1610]/85 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setActiveProof(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto border border-[#E2E7E0] shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-4 border-b border-[#E2E7E0] flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#0F6A4A]">
                    {PROOF_CATEGORY_LABELS[activeProof.category]}
                    {activeProof.dateLabel ? ` · ${activeProof.dateLabel}` : ''}
                    {activeProof.amountLabel ? ` · ${activeProof.amountLabel}` : ''}
                  </p>
                  <h3 className="font-display text-xl font-bold text-[#15221B] truncate">
                    {activeProof.title}
                  </h3>
                </div>
                <button
                  type="button"
                  aria-label="Đóng ảnh minh chứng"
                  onClick={() => setActiveProof(null)}
                  className="p-2 rounded-lg text-[#4B5D52] hover:bg-[#F1F4F0] hover:text-[#15221B] cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="bg-[#0E1A13] flex items-center justify-center p-3 sm:p-5">
                <img
                  src={activeProof.imageDataUrl}
                  alt={activeProof.title}
                  className="max-h-[65vh] w-auto object-contain rounded-lg"
                />
              </div>

              {activeProof.caption && (
                <div className="px-5 py-4 bg-white text-sm text-[#37463D] leading-relaxed">
                  {activeProof.caption}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
