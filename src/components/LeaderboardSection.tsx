import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Award, CheckCircle2, HeartHandshake, Search, ShoppingBag, Sparkles } from 'lucide-react';
import { CAMPAIGN_ASSETS, CAMPAIGN_FACULTY, CAMPAIGN_LOCATION, CAMPAIGN_NAME } from '../data/campaignData';
import type { ContributionRecord, StudentRecord } from '../types/campaign';
import {
  buildLeaderboard,
  CERTIFICATE_THRESHOLD_VND,
  formatVnd,
  isEligibleForCertificate,
  lookupCertificateByStudentId,
} from '../utils/campaignLogic';
import { fetchStudentFromCloudByMssv } from '../services/campaignStore';

interface LeaderboardSectionProps {
  contributions: ContributionRecord[];
  students: StudentRecord[];
  onViewCertificate: (contribution: ContributionRecord) => void;
  onStartContribute?: () => void;
  onGoToStorefront?: () => void;
}

type FilterMode = 'all' | 'preorder' | 'donation';

export function LeaderboardSection({
  contributions,
  students,
  onViewCertificate,
  onStartContribute,
  onGoToStorefront,
}: LeaderboardSectionProps) {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [msvInput, setMsvInput] = useState('');
  const [submittedMsv, setSubmittedMsv] = useState('');
  const [cloudStudent, setCloudStudent] = useState<StudentRecord | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);

  const leaderboard = useMemo(
    () => buildLeaderboard(contributions, filter),
    [contributions, filter],
  );

  const certLookup = useMemo(() => {
    if (!submittedMsv) return null;
    const base = lookupCertificateByStudentId(submittedMsv, students, contributions);
    if (!base.matchedStudent && cloudStudent && cloudStudent.studentId === base.studentId) {
      return { ...base, matchedStudent: cloudStudent };
    }
    return base;
  }, [submittedMsv, students, contributions, cloudStudent]);

  const handleLookupCertificate = async (e?: React.FormEvent, overrideMsv?: string) => {
    if (e) e.preventDefault();
    const raw = (overrideMsv ?? msvInput).trim();
    if (!raw) return;
    if (overrideMsv !== undefined) setMsvInput(overrideMsv);
    setSubmittedMsv(raw);
    setCloudStudent(null);

    const localResult = lookupCertificateByStudentId(raw, students, contributions);
    if (!localResult.matchedStudent && localResult.studentId.length >= 3) {
      setLookupLoading(true);
      try {
        const fetched = await fetchStudentFromCloudByMssv(localResult.studentId);
        if (fetched) setCloudStudent(fetched);
      } finally {
        setLookupLoading(false);
      }
    }
  };

  const topThree = leaderboard.slice(0, 3);
  const restRanks = leaderboard.slice(3, 12);
  const recentContributions = contributions.slice(0, 5);

  return (
    <section id="vinh-danh" className="w-full bg-[#F9FAF8]">
      {/* Full-Bleed Editorial Banner with Overlaid Poster Typography */}
      <div className="relative w-full min-h-[240px] sm:min-h-[270px] flex items-end overflow-hidden bg-[#0E2419]">
        <img
          src={CAMPAIGN_ASSETS.highlandChildrenHero}
          alt="Các em nhỏ vùng cao trên núi đồi xanh"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#091D14]/90 via-[#0E281C]/72 to-[#0E281C]/38"
        />
        <div className="relative z-10 w-full px-4 sm:px-6 lg:px-10 xl:px-12 py-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#FDE68A] mb-2">
              Bảng vàng tri ân {CAMPAIGN_NAME} · Cập nhật tức thì
            </p>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-[2.6rem] font-bold text-white tracking-tight [text-wrap:balance] mb-2.5">
              Vinh danh những nhà hảo tâm đồng hành
            </h2>
            <p className="text-sm sm:text-base text-white/88 leading-relaxed">
              Trân trọng cảm ơn các thầy cô, sinh viên {CAMPAIGN_FACULTY} và những tấm lòng vàng.
              Các đơn từ <strong className="text-[#FACC15]">{formatVnd(CERTIFICATE_THRESHOLD_VND)} trở lên</strong> có thể mở lại Giấy Chứng Nhận ngay tại đây.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Lọc bảng vinh danh"
            className="flex items-center gap-1 p-1 bg-white/14 backdrop-blur-md border border-white/20 rounded-xl self-start md:self-auto"
          >
            {(
              [
                { id: 'all', label: 'Tất cả' },
                { id: 'preorder', label: 'Đặt món gian hàng' },
                { id: 'donation', label: 'Ủng hộ trực tiếp' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filter === tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === tab.id
                    ? 'bg-white text-[#15221B] shadow-xs'
                    : 'text-white/85 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-12 py-10 sm:py-12 space-y-10">
        {/* PUBLIC STUDENT MSV CERTIFICATE LOOKUP (FOR DIRECT BOOTH & ONLINE PURCHASES) */}
        <section
          id="tra-cuu-chung-nhan"
          data-testid="student-cert-lookup"
          aria-labelledby="student-cert-lookup-heading"
          className="scroll-mt-32 sm:scroll-mt-20 rounded-2xl border-2 border-[#B7DEC9] bg-gradient-to-br from-[#F4FBF7] via-white to-[#FFFDF7] p-5 sm:p-7 shadow-xs"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="max-w-2xl space-y-1.5">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0F6A4A]">
                <Award className="w-4 h-4 text-[#D97706]" />
                <span>Dành cho khách mua trực tiếp tại quầy & đặt online</span>
              </div>
              <h3
                id="student-cert-lookup-heading"
                className="font-display text-2xl sm:text-[1.65rem] font-bold text-[#15221B]"
              >
                Tra cứu Mã số sinh viên (MSV) để nhận Giấy Chứng Nhận
              </h3>
              <p className="text-xs sm:text-sm text-[#4B5D52] leading-relaxed">
                Bạn đã mua trực tiếp tại gian hàng {CAMPAIGN_LOCATION} hoặc ủng hộ nhiều lần? Chỉ cần
                nhập đúng <strong>MSV</strong>, hệ thống sẽ tự động{' '}
                <strong>cộng dồn toàn bộ các lượt mua/ủng hộ</strong> và mở khóa Giấy Chứng Nhận bản
                ngang ngay khi tổng đạt từ <strong>{formatVnd(CERTIFICATE_THRESHOLD_VND)} trở lên</strong>.
              </p>
            </div>

            <form
              onSubmit={(e) => void handleLookupCertificate(e)}
              className="w-full lg:w-auto lg:min-w-[420px] space-y-2"
            >
              <label htmlFor="student-cert-msv-input" className="sr-only">
                Nhập Mã số sinh viên (MSV) để tra Giấy Chứng Nhận
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#5E7065] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="student-cert-msv-input"
                    data-testid="student-cert-msv-input"
                    type="text"
                    value={msvInput}
                    onChange={(e) => setMsvInput(e.target.value)}
                    placeholder="Nhập chính xác MSV (VD: 71731011001)..."
                    className="w-full pl-10 pr-4 py-3 text-sm bg-white border border-[#B7DEC9] rounded-xl text-[#15221B] placeholder:text-[#7A8A80] focus:outline-none focus:border-[#0F6A4A] focus:ring-2 focus:ring-[#0F6A4A]/15 font-mono"
                  />
                </div>
                <button
                  type="submit"
                  data-testid="student-cert-lookup-btn"
                  className="px-5 py-3 text-sm font-bold text-white bg-[#0F6A4A] rounded-xl hover:bg-[#0B5339] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
                >
                  Tra chứng nhận
                </button>
              </div>
              <p className="text-[11px] text-[#5E7065]">
                Hỗ trợ tự động nhận diện danh sách 314+ sinh viên K17 Khoa Kinh tế & mọi MSV đã ghi nhận tại gian hàng.
              </p>
            </form>
          </div>

          {submittedMsv && certLookup && (
            <div
              data-testid="student-cert-result"
              className="mt-5 pt-5 border-t border-[#D7EAE0]"
            >
              {lookupLoading ? (
                <p className="text-sm text-[#4B5D52]">Đang đối chiếu Mã số sinh viên...</p>
              ) : certLookup.studentId.length < 3 ? (
                <p className="text-sm text-[#B45309] font-medium">
                  Vui lòng nhập Mã số sinh viên hợp lệ (tối thiểu 3 ký tự).
                </p>
              ) : certLookup.isEligible && certLookup.certificateRecord ? (
                <div className="rounded-xl bg-[#EDF7F1] border border-[#9FD5B9] p-4 sm:p-5 space-y-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F6A4A]">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>
                          Chúc mừng! Tổng đóng góp của bạn đã đủ điều kiện nhận Giấy Chứng Nhận
                        </span>
                      </div>
                      <h4 className="font-display text-xl sm:text-2xl font-bold text-[#15221B]">
                        {certLookup.certificateRecord.donorName}
                      </h4>
                      <p className="text-xs sm:text-sm text-[#4B5D52]">
                        MSV <span className="font-mono font-semibold text-[#15221B]">{certLookup.studentId}</span>
                        {certLookup.certificateRecord.className
                          ? ` · ${certLookup.certificateRecord.className}`
                          : ''}
                        {' · '}
                        <strong className="text-[#0F6A4A] font-mono tabular-nums">
                          {formatVnd(certLookup.totalAmount)}
                        </strong>{' '}
                        ({certLookup.contributionCount} lượt đã ghi nhận)
                      </p>
                    </div>

                    <motion.button
                      type="button"
                      data-testid="student-open-cert-btn"
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => onViewCertificate(certLookup.certificateRecord!)}
                      className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-white bg-[#0F6A4A] rounded-xl hover:bg-[#0B5339] shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Award className="w-4 h-4 text-[#FACC15]" />
                      Nhận & Tải Giấy Chứng Nhận (PNG)
                    </motion.button>
                  </div>

                  {/* Brief breakdown of recorded direct & online turns for this MSV */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2 border-t border-[#CBE4D6]">
                    {certLookup.matchedContributions.map((item) => (
                      <div
                        key={item.id}
                        className="bg-white/90 border border-[#D4E8DC] rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-[#15221B] truncate">{item.itemsSummary}</p>
                          <p className="text-[11px] text-[#5E7065] font-mono mt-0.5">{item.pickupCode}</p>
                        </div>
                        <span className="font-mono font-bold text-[#0F6A4A] tabular-nums shrink-0">
                          {formatVnd(item.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : certLookup.totalAmount > 0 ? (
                <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-4 sm:p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-[#92400E] inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#D97706]" />
                        Đã ghi nhận {certLookup.contributionCount} lượt cho MSV{' '}
                        <span className="font-mono">{certLookup.studentId}</span>
                      </p>
                      <p className="font-display text-lg font-bold text-[#15221B] mt-0.5">
                        {certLookup.matchedStudent?.fullName ||
                          certLookup.matchedContributions[0]?.donorName}
                      </p>
                      <p className="text-xs sm:text-sm text-[#92400E] mt-1">
                        Tổng hiện tại:{' '}
                        <strong className="font-mono">{formatVnd(certLookup.totalAmount)}</strong> — Mua
                        thêm hoặc ủng hộ thêm{' '}
                        <strong className="font-mono">{formatVnd(certLookup.remainingAmount)}</strong>{' '}
                        nữa để nhận Giấy Chứng Nhận Nhà Hảo Tâm.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {onGoToStorefront && (
                        <button
                          type="button"
                          onClick={onGoToStorefront}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#15221B] bg-white border border-[#E5C97B] rounded-lg hover:bg-[#FEF3C7] transition-colors cursor-pointer"
                        >
                          <ShoppingBag className="w-3.5 h-3.5 text-[#0F6A4A]" />
                          Mua thêm tại Gian hàng
                        </button>
                      )}
                      {onStartContribute && (
                        <button
                          type="button"
                          onClick={onStartContribute}
                          className="px-4 py-2 text-xs font-semibold text-white bg-[#0F6A4A] rounded-lg hover:bg-[#0B5339] transition-colors cursor-pointer"
                        >
                          Ủng hộ thêm ngay
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="h-2 w-full rounded-full bg-[#FDE68A]/70 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#D97706] transition-all duration-500"
                        style={{ width: `${Math.max(certLookup.progressPct, 6)}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#92400E] tabular-nums">
                      <span>{formatVnd(certLookup.totalAmount)}</span>
                      <span>
                        Mốc chứng nhận: {formatVnd(CERTIFICATE_THRESHOLD_VND)} ({certLookup.progressPct}%)
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl bg-white border border-[#E2E7E0] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    {certLookup.matchedStudent ? (
                      <>
                        <p className="text-xs font-semibold text-[#0F6A4A]">
                          Đã tìm thấy hồ sơ sinh viên · MSV{' '}
                          <span className="font-mono">{certLookup.matchedStudent.studentId}</span>
                        </p>
                        <p className="font-display text-lg font-bold text-[#15221B]">
                          {certLookup.matchedStudent.fullName}{' '}
                          <span className="text-xs font-normal text-[#5E7065]">
                            ({[certLookup.matchedStudent.className, certLookup.matchedStudent.faculty]
                              .filter(Boolean)
                              .join(' · ')})
                          </span>
                        </p>
                      </>
                    ) : (
                      <p className="text-sm font-semibold text-[#15221B]">
                        Chưa tìm thấy giao dịch nào cho MSV{' '}
                        <span className="font-mono text-[#0F6A4A]">{certLookup.studentId}</span>
                      </p>
                    )}
                    <p className="text-xs text-[#4B5D52] leading-relaxed">
                      Hiện chưa có lượt mua/ủng hộ nào được ghi nhận cho mã sinh viên này. Nếu bạn vừa
                      mua trực tiếp tại gian hàng Sảnh Tòa C, vui lòng đợi Ban Tổ Chức cập nhật đơn lên
                      hệ thống (hoặc gửi MSV cho tình nguyện viên tại quầy để cộng điểm nhận Chứng Nhận).
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {onGoToStorefront && (
                      <button
                        type="button"
                        onClick={onGoToStorefront}
                        className="px-4 py-2 text-xs font-semibold text-white bg-[#0F6A4A] rounded-lg hover:bg-[#0B5339] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Đặt món Gian hàng
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {contributions.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            data-testid="leaderboard-empty-state"
            className="bg-white border border-[#E2E7E0] rounded-2xl p-10 sm:p-14 text-center max-w-2xl mx-auto space-y-4 shadow-xs"
          >
            <div className="w-12 h-12 rounded-xl bg-[#EDF5F0] text-[#0F6A4A] flex items-center justify-center mx-auto">
              <HeartHandshake className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-display text-2xl font-bold text-[#15221B]">
                Bảng vinh danh đang chờ dữ liệu cập nhật
              </h3>
              <p className="text-sm text-[#4B5D52] leading-relaxed">
                Danh sách nhà hảo tâm sẽ tự động hiển thị ngay khi có lượt đặt món gian hàng hoặc
                ủng hộ trực tuyến đầu tiên được ghi nhận.
              </p>
            </div>
            {onStartContribute && (
              <div className="pt-2">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={onStartContribute}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0F6A4A] rounded-lg hover:bg-[#0B5339] transition-colors cursor-pointer"
                >
                  Ủng hộ & Nhận Giấy Chứng Nhận (từ 50.000 đ trở lên)
                </motion.button>
              </div>
            )}
          </motion.div>
        ) : (
          <>
            {/* Top 3 Honorees Row */}
            {topThree.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
                {topThree.map((entry, idx) => {
                  const isFirst = entry.rank === 1;
                  const canCert = isEligibleForCertificate(entry.totalAmount);
                  const certPayload: ContributionRecord = {
                    ...entry.latestContribution,
                    amount: entry.totalAmount,
                    itemsSummary:
                      entry.contributionCount > 1
                        ? `Tổng hợp ${entry.contributionCount} lượt đóng góp / mua hàng tại gian hàng`
                        : entry.latestContribution.itemsSummary,
                  };
                  return (
                    <motion.div
                      key={entry.key}
                      initial={{ opacity: 0, y: 18 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.4, delay: idx * 0.08 }}
                      whileHover={{ y: -4 }}
                      className={`rounded-2xl p-6 flex flex-col justify-between border shadow-xs hover:shadow-md transition-shadow ${
                        isFirst
                          ? 'bg-[#FFFDF7] border-[#E6C987]'
                          : 'bg-white border-[#E2E7E0]'
                      }`}
                    >
                      <div>
                        <div className="flex items-baseline justify-between gap-4 mb-4">
                          <span
                            className={`font-display text-3xl font-bold tabular-nums ${
                              isFirst ? 'text-[#D97706]' : 'text-[#0F6A4A]'
                            }`}
                          >
                            0{entry.rank}
                          </span>
                          <span className="text-xs font-medium text-[#4B5D52] tabular-nums">
                            {entry.mealsFunded.toLocaleString('vi-VN')} suất cơm · {entry.contributionCount} lượt
                          </span>
                        </div>

                        <h3 className="text-lg font-bold text-[#15221B] mb-1">{entry.donorName}</h3>
                        <p className="text-xs text-[#5E7065] mb-4">
                          {[entry.studentId ? `MSV ${entry.studentId}` : '', entry.className]
                            .filter(Boolean)
                            .join(' · ') || 'Nhà hảo tâm chiến dịch'}
                        </p>

                        <p className="font-mono text-2xl font-semibold text-[#0F6A4A] tabular-nums mb-4">
                          {formatVnd(entry.totalAmount)}
                        </p>

                        {entry.latestMessage && (
                          <p className="text-sm text-[#4B5D52] italic leading-relaxed mb-5">
                            “{entry.latestMessage}”
                          </p>
                        )}
                      </div>

                      <div className="pt-4 border-t border-[#E2E7E0] flex items-center justify-between gap-2">
                        <span className="text-xs font-mono text-[#5E7065]">
                          {entry.latestContribution.pickupCode}
                        </span>
                        {canCert ? (
                          <button
                            type="button"
                            onClick={() => onViewCertificate(certPayload)}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F6A4A] hover:text-[#0B5339] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Award className="w-3.5 h-3.5" />
                            Xem chứng nhận
                          </button>
                        ) : (
                          <span className="text-[11px] text-[#7A8A80]">
                            Đơn dưới 50.000 đ
                          </span>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            ) : (
              <div className="bg-white border border-[#E2E7E0] rounded-2xl p-8 text-center text-sm text-[#4B5D52] mb-10">
                Chưa có lượt đóng góp nào trong mục này.
              </div>
            )}

            {/* Ranked List (4+) & Recent Real-Time Contributions Split */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-7 bg-white border border-[#E2E7E0] rounded-2xl overflow-hidden">
                <div className="px-6 py-4 border-b border-[#E2E7E0] flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#15221B]">Bảng xếp hạng tiếp theo</h3>
                  <span className="text-xs text-[#5E7065] tabular-nums">
                    {leaderboard.length} nhà hảo tâm
                  </span>
                </div>

                {restRanks.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#E2E7E0] text-xs text-[#5E7065]">
                          <th className="py-3 pl-6 pr-3 font-medium">Hạng</th>
                          <th className="py-3 px-3 font-medium">Nhà hảo tâm</th>
                          <th className="py-3 px-3 font-medium text-right">Tổng đóng góp</th>
                          <th className="py-3 pl-3 pr-6 font-medium text-right">Chứng nhận</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDF2ED] text-sm">
                        {restRanks.map((entry) => {
                          const canCert = isEligibleForCertificate(entry.totalAmount);
                          const certPayload: ContributionRecord = {
                            ...entry.latestContribution,
                            amount: entry.totalAmount,
                            itemsSummary:
                              entry.contributionCount > 1
                                ? `Tổng hợp ${entry.contributionCount} lượt đóng góp / mua hàng tại gian hàng`
                                : entry.latestContribution.itemsSummary,
                          };
                          return (
                            <tr key={entry.key} className="hover:bg-[#F9FAF8] transition-colors">
                              <td className="py-3.5 pl-6 pr-3 font-mono text-xs font-semibold text-[#4B5D52] tabular-nums">
                                {String(entry.rank).padStart(2, '0')}
                              </td>
                              <td className="py-3.5 px-3">
                                <p className="font-semibold text-[#15221B]">{entry.donorName}</p>
                                <p className="text-xs text-[#5E7065]">
                                  {[entry.studentId ? `MSV ${entry.studentId}` : '', entry.className]
                                    .filter(Boolean)
                                    .join(' · ') || 'Ủng hộ tự do'}
                                </p>
                              </td>
                              <td className="py-3.5 px-3 text-right font-mono font-semibold text-[#0F6A4A] tabular-nums whitespace-nowrap">
                                {formatVnd(entry.totalAmount)}
                              </td>
                              <td className="py-3.5 pl-3 pr-6 text-right">
                                {canCert ? (
                                  <button
                                    type="button"
                                    onClick={() => onViewCertificate(certPayload)}
                                    className="text-xs font-semibold text-[#15221B] hover:text-[#0F6A4A] underline underline-offset-4 cursor-pointer whitespace-nowrap"
                                  >
                                    Xem giấy
                                  </button>
                                ) : (
                                  <span className="text-[11px] text-[#7A8A80]">&lt; 50k</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="px-6 py-8 text-sm text-[#4B5D52] text-center">
                    Toàn bộ nhà hảo tâm hiện đang nằm trong Top 3 vinh danh ở trên.
                  </p>
                )}
              </div>

              <div className="lg:col-span-5 bg-white border border-[#E2E7E0] rounded-2xl overflow-hidden flex flex-col">
                <div className="px-6 py-4 border-b border-[#E2E7E0] flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#15221B]">Đóng góp mới ghi nhận</h3>
                  <span className="text-xs text-[#5E7065]">Tự động cập nhật</span>
                </div>
                <ul
                  data-testid="recent-contributions-list"
                  className="divide-y divide-[#EDF2ED] flex-1"
                >
                  {recentContributions.map((item) => {
                    const canCert = isEligibleForCertificate(item.amount);
                    return (
                      <li key={item.id} className="px-6 py-4 flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#15221B] truncate">
                            {item.donorName}
                          </p>
                          <p className="text-xs text-[#5E7065] truncate mt-0.5">{item.itemsSummary}</p>
                          {item.message && (
                            <p className="text-xs text-[#4B5D52] italic mt-1 line-clamp-1">
                              “{item.message}”
                            </p>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono text-sm font-semibold text-[#0F6A4A] tabular-nums">
                            +{formatVnd(item.amount)}
                          </p>
                          {canCert ? (
                            <button
                              type="button"
                              onClick={() => onViewCertificate(item)}
                              className="text-xs font-semibold text-[#0F6A4A] hover:underline mt-0.5 cursor-pointer"
                            >
                              Chứng nhận
                            </button>
                          ) : (
                            <span className="block text-[11px] text-[#7A8A80] mt-0.5">
                              Đơn &lt; 50k
                            </span>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
