import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, X } from 'lucide-react';
import { CAMPAIGN_ASSETS, INSPIRING_STORIES } from '../data/campaignData';
import type { InspiringStory } from '../types/campaign';

export function StoriesSection() {
  const [activeStory, setActiveStory] = useState<InspiringStory | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const photoStories = INSPIRING_STORIES.slice(0, 2);
  const editorialStory = INSPIRING_STORIES[2];

  return (
    <section id="cau-chuyen" className="w-full bg-white">
      {/* Full-Bleed Poetic Highland Divider Banner with Overlaid Typography */}
      <div className="relative w-full min-h-[300px] sm:min-h-[360px] flex items-center overflow-hidden bg-[#0E2419]">
        <img
          src={CAMPAIGN_ASSETS.highlandValleyBanner}
          alt="Thung lũng núi đồi, ruộng bậc thang xanh và lớp học gỗ sáng đèn trong sương sớm vùng cao"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0A1F16]/85 via-[#0F2A1E]/62 to-[#0F2A1E]/35"
        />
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.55 }}
          className="relative z-10 w-full px-4 sm:px-6 lg:px-10 xl:px-12 py-12 sm:py-16"
        >
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#FDE68A] mb-2.5">
              Câu chuyện truyền cảm hứng · Khoa Kinh tế APD
            </p>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-[2.6rem] font-bold text-white leading-[1.18] [text-wrap:balance] mb-3">
              Mỗi tấm lòng sẻ chia đều mang hơi ấm của tuổi trẻ vượt qua núi đồi mùa đông
            </h2>
            <p className="text-sm sm:text-base text-white/88 leading-relaxed">
              Những câu chuyện chân thực từ chiến dịch gây quỹ Đông trao yêu thương tại Sảnh tầng 1,
              Tòa C — Học viện Chính sách và Phát triển.
            </p>
          </div>
        </motion.div>
      </div>

      {/* Documentary Stories Grid */}
      <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-12 py-12 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
          {photoStories.map((story, idx) => (
            <motion.article
              key={story.id}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.45, delay: idx * 0.08 }}
              whileHover={{ y: -4 }}
              className="group bg-[#F9FAF8] border border-[#E2E7E0] rounded-2xl overflow-hidden flex flex-col shadow-xs hover:shadow-md transition-shadow"
            >
              <div className="relative aspect-[16/10] bg-[#15221B] overflow-hidden">
                {story.imageUrl && !failedImages[story.id] ? (
                  <img
                    src={story.imageUrl}
                    alt={story.imageAlt || story.title}
                    referrerPolicy="no-referrer"
                    onError={() => setFailedImages((prev) => ({ ...prev, [story.id]: true }))}
                    className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-6 text-center text-sm text-[#4B5D52] bg-[#EDF2ED]">
                    {story.location}
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0A1D14]/75 via-transparent to-transparent" />
                <p className="absolute bottom-3 left-4 right-4 text-xs font-semibold text-[#FEF3C7]">
                  0{idx + 1}. {story.location} · {story.dateLabel}
                </p>
              </div>

              <div className="p-6 sm:p-7 flex flex-col flex-1">
                <h3 className="font-display text-xl sm:text-2xl font-bold text-[#15221B] leading-snug mb-3">
                  {story.title}
                </h3>
                <p className="text-sm text-[#4B5D52] leading-relaxed mb-5 flex-1">
                  {story.summary}
                </p>

                <div className="pt-4 border-t border-[#E2E7E0] flex items-center justify-between gap-4">
                  <p className="text-xs font-semibold text-[#0F6A4A]">{story.metricHighlight}</p>
                  <button
                    type="button"
                    onClick={() => setActiveStory(story)}
                    className="inline-flex items-center gap-1 text-sm font-semibold text-[#15221B] hover:text-[#0F6A4A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Đọc chi tiết
                    <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </button>
                </div>
              </div>
            </motion.article>
          ))}
        </div>

        {/* 3rd Editorial Transparency & Standee Showcase Block */}
        {editorialStory && (
          <motion.article
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.5 }}
            className="bg-[#F1F4F0] border border-[#E2E7E0] rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
          >
            <div className="lg:col-span-4 grid grid-cols-2 gap-3">
              <div className="aspect-[3/4] rounded-xl overflow-hidden bg-white border border-[#E2E7E0] group">
                <img
                  src={CAMPAIGN_ASSETS.boothStandeeVolunteer}
                  alt="Tình nguyện viên rạng rỡ bên standee gian hàng Đông trao yêu thương"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <div className="aspect-[3/4] rounded-xl overflow-hidden bg-white border border-[#E2E7E0] group">
                <img
                  src={CAMPAIGN_ASSETS.boothPacking}
                  alt="Tình nguyện viên đóng gói đơn đồ ăn vặt cho sinh viên ủng hộ"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
            </div>

            <div className="lg:col-span-8 space-y-3">
              <p className="text-xs font-semibold text-[#0F6A4A]">
                03. {editorialStory.location} · {editorialStory.dateLabel}
              </p>
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#15221B] leading-snug">
                {editorialStory.title}
              </h3>
              <p className="text-sm sm:text-base text-[#4B5D52] leading-relaxed">
                {editorialStory.summary}
              </p>
              <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
                <p className="text-sm font-semibold text-[#0F6A4A]">
                  {editorialStory.metricHighlight}
                </p>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setActiveStory(editorialStory)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-[#15221B] bg-white border border-[#D4DCD2] rounded-lg hover:border-[#0F6A4A] hover:text-[#0F6A4A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Xem quy trình minh bạch
                  <ArrowUpRight className="w-4 h-4" />
                </motion.button>
              </div>
            </div>
          </motion.article>
        )}
      </div>

      {/* Animated Story Detail Modal */}
      <AnimatePresence>
        {activeStory && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="story-modal-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#0D1912]/70 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setActiveStory(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 14 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto border border-[#E2E7E0] p-6 sm:p-8 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4 mb-4">
                <div>
                  <p className="text-xs text-[#4B5D52] mb-1">
                    {activeStory.location} · {activeStory.dateLabel}
                  </p>
                  <h3
                    id="story-modal-title"
                    className="font-display text-2xl sm:text-3xl font-bold text-[#15221B] leading-snug"
                  >
                    {activeStory.title}
                  </h3>
                </div>
                <button
                  type="button"
                  aria-label="Đóng câu chuyện"
                  onClick={() => setActiveStory(null)}
                  className="p-2 rounded-lg text-[#4B5D52] hover:bg-[#F1F4F0] hover:text-[#15221B] transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {activeStory.imageUrl && !failedImages[activeStory.id] && (
                <div className="aspect-[16/10] rounded-xl overflow-hidden bg-[#F1F4F0] mb-6">
                  <img
                    src={activeStory.imageUrl}
                    alt={activeStory.imageAlt || activeStory.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="space-y-4 text-sm sm:text-base text-[#37463D] leading-relaxed">
                {activeStory.fullText.map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>

              <div className="mt-6 pt-5 border-t border-[#E2E7E0] flex items-center justify-between gap-4">
                <p className="text-xs font-semibold text-[#0F6A4A]">{activeStory.metricHighlight}</p>
                <button
                  type="button"
                  onClick={() => setActiveStory(null)}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0F6A4A] rounded-lg hover:bg-[#0B5339] transition-colors cursor-pointer"
                >
                  Đóng lại
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
