import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Award, ChevronLeft, ChevronRight, Expand, MapPin, Sparkles, X } from 'lucide-react';
import {
  CAMPAIGN_ASSETS,
  CAMPAIGN_DATES,
  CAMPAIGN_FACULTY,
  CAMPAIGN_LOCATION,
  CAMPAIGN_NAME,
  CAMPAIGN_UNIVERSITY,
  HIGHLAND_THEMATIC_SCENES,
  HOME_HIGHLIGHT_GALLERY,
} from '../data/campaignData';
import type { CampaignStats, ContributionRecord } from '../types/campaign';
import { CERTIFICATE_THRESHOLD_VND, formatVnd } from '../utils/campaignLogic';

interface HeroSectionProps {
  stats: CampaignStats;
  latestContribution: ContributionRecord | null;
  onStartPreorder: () => void;
  onStartDirectDonation: () => void;
  onOpenCertificateLookup?: () => void;
}

export function HeroSection({
  stats,
  latestContribution,
  onStartPreorder,
  onStartDirectDonation,
  onOpenCertificateLookup,
}: HeroSectionProps) {
  const [activeSceneIdx, setActiveSceneIdx] = useState(0);
  const [lightboxImage, setLightboxImage] = useState<{
    title: string;
    caption: string;
    imageUrl: string;
    imageAlt: string;
  } | null>(null);

  const hasProgressData = stats.donorCount > 0;
  const activeScene = HIGHLAND_THEMATIC_SCENES[activeSceneIdx] || HIGHLAND_THEMATIC_SCENES[0];

  const handleStepScene = (delta: number) => {
    setActiveSceneIdx(
      (prev) => (prev + delta + HIGHLAND_THEMATIC_SCENES.length) % HIGHLAND_THEMATIC_SCENES.length,
    );
  };

  return (
    <section aria-label="Giới thiệu chiến dịch Đông trao yêu thương" className="w-full">
      {/* 1. FULL-BLEED CINEMATIC HIGHLAND HERO WITH COHESIVE OVERLAID TYPOGRAPHY */}
      <div className="relative w-full min-h-[580px] lg:min-h-[680px] flex flex-col justify-between overflow-hidden bg-[#0E2419]">
        {/* Full-bleed background photograph */}
        <motion.img
          src={CAMPAIGN_ASSETS.highlandChildrenHero}
          alt="Các em nhỏ vùng cao mặc áo ấm rạng rỡ cùng nhau bước đi trên con đường núi đồi xanh mướt trong sương sớm"
          initial={{ scale: 1.05 }}
          animate={{ scale: 1 }}
          transition={{ duration: 1.2, ease: 'easeOut' }}
          className="absolute inset-0 w-full h-full object-cover object-center"
        />

        {/* Editorial directional contrast scrim for high-legibility typography */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[#091D14]/42 sm:bg-transparent"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#091D14]/90 via-[#0D281C]/62 to-[#0D281C]/20"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#091D14]/88 via-transparent to-[#091D14]/35"
        />

        {/* Hero Typography Content */}
        <div className="relative z-10 w-full px-4 sm:px-6 lg:px-10 xl:px-12 pt-12 sm:pt-16 lg:pt-20 pb-10 flex-1 flex flex-col justify-center">
          <div className="max-w-4xl xl:max-w-5xl">
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="text-xs sm:text-sm font-semibold tracking-wide text-[#FDE68A] mb-3"
            >
              {CAMPAIGN_UNIVERSITY} · {CAMPAIGN_FACULTY} · {CAMPAIGN_DATES}
            </motion.p>

            <motion.h1
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.04 }}
              className="font-display text-3xl sm:text-5xl lg:text-[3.15rem] font-bold text-[#FFFDF7] tracking-tight leading-[1.16] drop-shadow-xs mb-5"
            >
              <span className="inline-block sm:whitespace-nowrap">{CAMPAIGN_NAME}</span>{' '}
              <span className="hidden sm:inline">—</span>{' '}
              <span className="block mt-1 sm:mt-0.5">
                Gửi hơi ấm <span className="whitespace-nowrap">vượt núi đồi</span> đến{' '}
                <span className="whitespace-nowrap">em nhỏ vùng cao</span>
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.08 }}
              className="text-base sm:text-lg text-white/92 leading-relaxed max-w-2xl lg:max-w-3xl [text-wrap:pretty] mb-7"
            >
              Đặt trước đồ ăn vặt, trà tắc, trà thái xanh hoặc{' '}
              <span className="whitespace-nowrap">ủng hộ</span> trực tiếp tại{' '}
              <span className="whitespace-nowrap">gian hàng</span>{' '}
              <strong className="font-semibold text-[#FEF3C7] sm:whitespace-nowrap">
                Sảnh tầng 1, Tòa C, <span className="whitespace-nowrap">Học viện</span> Chính sách và Phát triển
              </strong>
              .{' '}
              <span className="inline sm:block mt-0.5">
                <span className="whitespace-nowrap">100% lợi nhuận</span> mang áo ấm và bữa cơm nóng lên{' '}
                <span className="whitespace-nowrap">bản xa.</span>
              </span>
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.12 }}
              className="flex flex-wrap items-center gap-3.5"
            >
              <motion.button
                type="button"
                whileHover={{ scale: 1.02, y: -1 }}
                whileTap={{ scale: 0.97 }}
                onClick={onStartPreorder}
                className="inline-flex items-center gap-2 px-6 py-3.5 text-sm sm:text-base font-bold text-[#0F241A] bg-[#FACC15] rounded-xl hover:bg-[#FDE047] shadow-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Khám phá Gian hàng gây quỹ
                <ArrowRight className="w-4 h-4" />
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ scale: 1.02, y: -1 }}
                whileTap={{ scale: 0.97 }}
                onClick={onStartDirectDonation}
                className="inline-flex items-center gap-2 px-5 py-3.5 text-sm sm:text-base font-semibold text-white bg-white/18 backdrop-blur-md border border-white/35 rounded-xl hover:bg-white/28 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ủng hộ trực tiếp (VietQR)
              </motion.button>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.35, delay: 0.16 }}
              className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs sm:text-sm text-[#D1FAE5]"
            >
              <span className="inline-flex items-center gap-2">
                <Award className="w-4 h-4 text-[#FACC15] shrink-0" />
                <span>
                  Đơn hàng hoặc khoản ủng hộ{' '}
                  <strong className="text-white">
                    từ {formatVnd(CERTIFICATE_THRESHOLD_VND)} trở lên
                  </strong>{' '}
                  nhận ngay Giấy Chứng Nhận Nhà Hảo Tâm bản ngang.
                </span>
              </span>
              {onOpenCertificateLookup && (
                <button
                  type="button"
                  data-testid="hero-lookup-cert-btn"
                  onClick={onOpenCertificateLookup}
                  className="inline-flex items-center gap-1 font-bold text-[#FACC15] hover:text-[#FEF08A] underline underline-offset-4 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Đã mua trực tiếp? Tra MSV nhận chứng nhận
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </motion.div>
          </div>
        </div>

        {/* Bottom Integrated Translucent Fundraising Progress Bar */}
        <div className="relative z-10 w-full border-t border-white/15 bg-[#091D14]/70 backdrop-blur-md">
          <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-12 py-4 sm:py-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1.5">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-white/70 font-semibold">
                    Tiến độ gây quỹ chiến dịch
                  </p>
                  {hasProgressData ? (
                    <div className="flex items-baseline gap-2.5 mt-0.5">
                      <span
                        data-testid="hero-raised-amount"
                        className="font-mono text-2xl sm:text-3xl font-bold text-[#FACC15] tabular-nums"
                      >
                        {formatVnd(stats.raisedAmount)}
                      </span>
                      <span className="text-xs sm:text-sm text-white/75 tabular-nums">
                        / {formatVnd(stats.goalAmount)} ({stats.percentComplete}%)
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-baseline gap-2.5 mt-0.5">
                      <span
                        data-testid="hero-raised-amount"
                        className="font-display text-lg sm:text-xl font-semibold text-[#FDE68A]"
                      >
                        Đang chờ cập nhật tiến độ
                      </span>
                      <span className="text-xs text-white/70 tabular-nums">
                        · Mục tiêu {formatVnd(stats.goalAmount)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex-1 max-w-xl w-full space-y-1.5">
                <div
                  role="progressbar"
                  aria-label="Tiến độ gây quỹ Đông trao yêu thương"
                  aria-valuenow={Math.round(stats.percentComplete)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-2.5 w-full rounded-full bg-white/18 overflow-hidden"
                >
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{
                      width: hasProgressData ? `${Math.max(stats.percentComplete, 3)}%` : '0%',
                    }}
                    transition={{ duration: 0.9, ease: 'easeOut' }}
                    className="h-full rounded-full bg-gradient-to-r from-[#34D399] to-[#FACC15]"
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] sm:text-xs text-white/80 tabular-nums">
                  <span>
                    {hasProgressData
                      ? `${stats.donorCount} lượt đóng góp · ${stats.mealsCount} suất cơm`
                      : 'Tự động cập nhật tức thì khi có lượt đóng góp mới'}
                  </span>
                  {latestContribution && (
                    <span className="truncate max-w-[200px] text-[#FEF3C7]">
                      Mới nhất: {latestContribution.donorName}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. FULL-BLEED INTERACTIVE THEMATIC HIGHLAND CHAPTERS (TEXT OVER PHOTOGRAPHY) */}
      <div className="w-full bg-[#0F241A]">
        <div className="relative w-full min-h-[440px] sm:min-h-[520px] overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeScene.id}
              initial={{ opacity: 0, scale: 1.03 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.55, ease: 'easeOut' }}
              className="absolute inset-0"
            >
              <img
                src={activeScene.imageUrl}
                alt={activeScene.imageAlt}
                className="w-full h-full object-cover object-center"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#081A12]/90 via-[#0C2419]/52 to-[#0C2419]/25"
              />
            </motion.div>
          </AnimatePresence>

          <div className="relative z-10 w-full px-4 sm:px-6 lg:px-10 xl:px-12 py-12 sm:py-16 min-h-[440px] sm:min-h-[520px] flex flex-col justify-between">
            <div className="flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#FDE68A]">
                <Sparkles className="w-4 h-4" />
                Khung cảnh & Tinh thần chiến dịch ({activeSceneIdx + 1}/{HIGHLAND_THEMATIC_SCENES.length})
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Khung cảnh trước"
                  onClick={() => handleStepScene(-1)}
                  className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/28 backdrop-blur-md text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  aria-label="Khung cảnh tiếp theo"
                  onClick={() => handleStepScene(1)}
                  className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/28 backdrop-blur-md text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end mt-8">
              <div className="lg:col-span-7">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeScene.id}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.35 }}
                    className="space-y-3"
                  >
                    <p className="text-xs font-semibold uppercase tracking-widest text-[#86EFAC]">
                      {activeScene.eyebrow}
                    </p>
                    <h2 className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-bold text-white leading-[1.16] [text-wrap:balance]">
                      {activeScene.title}
                    </h2>
                    <p className="text-sm sm:text-base text-white/88 leading-relaxed max-w-2xl">
                      {activeScene.subtitle}
                    </p>
                    <p className="text-xs sm:text-sm font-semibold text-[#FACC15] pt-1">
                      {activeScene.highlight}
                    </p>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Interactive Chapter Selector Thumbnails */}
              <div className="lg:col-span-5 grid grid-cols-3 gap-2.5">
                {HIGHLAND_THEMATIC_SCENES.map((scene, idx) => {
                  const selected = idx === activeSceneIdx;
                  return (
                    <motion.button
                      key={scene.id}
                      type="button"
                      whileHover={{ y: -3 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => setActiveSceneIdx(idx)}
                      className={`group relative rounded-xl overflow-hidden text-left border transition-all cursor-pointer ${
                        selected
                          ? 'border-[#FACC15] ring-2 ring-[#FACC15]/40'
                          : 'border-white/20 opacity-80 hover:opacity-100'
                      }`}
                    >
                      <div className="aspect-[16/10] w-full overflow-hidden">
                        <img
                          src={scene.imageUrl}
                          alt={scene.eyebrow}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      </div>
                      <div className="absolute inset-0 bg-gradient-to-t from-[#081A12]/85 via-transparent to-transparent" />
                      <span className="absolute bottom-1.5 left-2 right-2 text-[10px] sm:text-[11px] font-semibold text-white line-clamp-1">
                        0{idx + 1}. {scene.eyebrow}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. REAL BOOTH DOCUMENTARY PHOTO SHOWCASE (WIDE EDITORIAL BENTO) */}
      <div className="w-full bg-[#F9FAF8] py-12 sm:py-16">
        <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-semibold text-[#0F6A4A] mb-1.5 inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" />
                Ghi nhận thực tế tại {CAMPAIGN_LOCATION}
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#15221B] tracking-tight">
                Khoảnh khắc sống động từ gian hàng gây quỹ
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#4B5D52]">
              Nhấn vào từng bức ảnh để xem phóng to sắc nét
            </p>
          </div>

          <div
            data-testid="home-highlight-gallery"
            className="grid grid-cols-1 md:grid-cols-12 gap-4"
          >
            {HOME_HIGHLIGHT_GALLERY.map((photo, index) => {
              const spanClass =
                index === 0
                  ? 'md:col-span-7 md:row-span-2 min-h-[340px] sm:min-h-[440px]'
                  : index === 1 || index === 2
                    ? 'md:col-span-5 min-h-[210px]'
                    : 'md:col-span-4 min-h-[220px]';

              return (
                <motion.button
                  key={photo.id}
                  type="button"
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{ duration: 0.45, delay: Math.min(index * 0.06, 0.25) }}
                  whileHover={{ y: -3 }}
                  onClick={() => setLightboxImage(photo)}
                  className={`group relative rounded-2xl overflow-hidden bg-[#15221B] border border-[#E2E7E0] text-left cursor-pointer shadow-xs hover:shadow-lg transition-shadow ${spanClass}`}
                >
                  <img
                    src={photo.imageUrl}
                    alt={photo.imageAlt}
                    className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0A1C13]/85 via-[#0A1C13]/20 to-transparent" />
                  <div className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/40 backdrop-blur-xs text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <Expand className="w-4 h-4" />
                  </div>
                  <div className="absolute bottom-0 inset-x-0 p-4 sm:p-5 text-white">
                    <p
                      className={`font-display font-bold leading-snug drop-shadow-xs ${
                        index === 0 ? 'text-xl sm:text-2xl' : 'text-sm sm:text-base'
                      }`}
                    >
                      {photo.title}
                    </p>
                    <p className="text-xs text-white/82 mt-1 line-clamp-1">{photo.caption}</p>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Animated Lightbox for Full-Size Photo Inspection */}
      <AnimatePresence>
        {lightboxImage && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={lightboxImage.title}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#081710]/85 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setLightboxImage(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              className="bg-white rounded-2xl max-w-4xl w-full overflow-hidden border border-[#E2E7E0] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[#E2E7E0]">
                <div className="min-w-0">
                  <p className="font-display text-base sm:text-lg font-bold text-[#15221B] truncate">
                    {lightboxImage.title}
                  </p>
                  <p className="text-xs text-[#4B5D52] truncate">{lightboxImage.caption}</p>
                </div>
                <button
                  type="button"
                  aria-label="Đóng ảnh phóng to"
                  onClick={() => setLightboxImage(null)}
                  className="p-2 rounded-lg text-[#4B5D52] hover:bg-[#F1F4F0] hover:text-[#15221B] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="bg-[#0F1A14] flex items-center justify-center max-h-[75vh]">
                <img
                  src={lightboxImage.imageUrl}
                  alt={lightboxImage.imageAlt}
                  className="max-h-[75vh] w-auto object-contain"
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
