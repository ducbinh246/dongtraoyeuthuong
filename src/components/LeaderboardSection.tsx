import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  HeartHandshake,
  Lock,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { CAMPAIGN_ASSETS, CAMPAIGN_FACULTY, CAMPAIGN_LOCATION, CAMPAIGN_NAME } from '../data/campaignData';
import type { ContributionRecord, StudentRecord } from '../types/campaign';
import {
  buildLeaderboard,
  CERTIFICATE_THRESHOLD_VND,
  formatVnd,
  isEligibleForCertificate,
  lookupCertificatesByQuery,
} from '../utils/campaignLogic';
import { fetchStudentFromCloudByMssv } from '../services/campaignStore';

interface LeaderboardSectionProps {
  contributions: ContributionRecord[];
  students: StudentRecord[];
  isAuthorizedAdmin?: boolean;
  onViewCertificate: (contribution: ContributionRecord) => void;
  onDeleteContribution?: (contribution: ContributionRecord) => Promise<void>;
}

export function LeaderboardSection({
  contributions,
  students,
  isAuthorizedAdmin = false,
  onViewCertificate,
  onDeleteContribution,
}: LeaderboardSectionProps) {
  const [msvInput, setMsvInput] = useState('');
  const [submittedMsv, setSubmittedMsv] = useState('');
  const [selectedCandidateKey, setSelectedCandidateKey] = useState<string | null>(null);
  const [cloudStudent, setCloudStudent] = useState<StudentRecord | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteNotice, setDeleteNotice] = useState<string | null>(null);
  const [showAllRanks, setShowAllRanks] = useState(false);
  const [showAllRecent, setShowAllRecent] = useState(false);

  const leaderboard = useMemo(
    () => buildLeaderboard(contributions, 'all'),
    [contributions],
  );

  const queryLookup = useMemo(() => {
    if (!submittedMsv) return null;
    const base = lookupCertificatesByQuery(submittedMsv, students, contributions);
    if (
      base.candidates.length === 0 &&
      base.isMsvQuery &&
      cloudStudent &&
      cloudStudent.studentId.toUpperCase() === submittedMsv.trim().toUpperCase().replace(/\s+/g, '')
    ) {
      return lookupCertificatesByQuery(submittedMsv, [...students, cloudStudent], contributions);
    }
    return base;
  }, [submittedMsv, students, contributions, cloudStudent]);

  const activeCandidate = useMemo(() => {
    if (!queryLookup || queryLookup.candidates.length === 0) return null;
    if (queryLookup.candidates.length === 1) return queryLookup.candidates[0];
    if (selectedCandidateKey) {
      return queryLookup.candidates.find((c) => c.key === selectedCandidateKey) || null;
    }
    return null;
  }, [queryLookup, selectedCandidateKey]);

  const certLookup = activeCandidate ? activeCandidate.lookupResult : null;

  const formatShortDate = (iso: string): string => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  };

  const handleLookupCertificate = async (e?: React.FormEvent, overrideMsv?: string) => {
    if (e) e.preventDefault();
    const raw = (overrideMsv ?? msvInput).trim();
    if (!raw) return;
    if (overrideMsv !== undefined) setMsvInput(overrideMsv);
    setSubmittedMsv(raw);
    setSelectedCandidateKey(null);
    setCloudStudent(null);

    const localResult = lookupCertificatesByQuery(raw, students, contributions);
    const cleanedMsv = raw.toUpperCase().replace(/\s+/g, '').replace(/[^A-Z0-9_-]/g, '');
    if (localResult.isMsvQuery && localResult.candidates.length === 0 && cleanedMsv.length >= 3) {
      setLookupLoading(true);
      try {
        const fetched = await fetchStudentFromCloudByMssv(cleanedMsv);
        if (fetched) setCloudStudent(fetched);
      } finally {
        setLookupLoading(false);
      }
    }
  };

  const handleConfirmDelete = async (record: ContributionRecord) => {
    if (!onDeleteContribution || !isAuthorizedAdmin) return;
    setDeleteError(null);
    setDeleteNotice(null);
    setDeletingId(record.id);
    try {
      await onDeleteContribution(record);
      setPendingDeleteId(null);
      setDeleteNotice(`Đã xóa lượt đóng góp của "${record.donorName}" (${record.pickupCode}).`);
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : 'Không thể xóa lượt đóng góp này. Vui lòng thử lại.',
      );
    } finally {
      setDeletingId(null);
    }
  };

  const topThree = leaderboard.slice(0, 3);
  const allRestRanks = leaderboard.slice(3);
  const restRanks = showAllRanks ? allRestRanks : allRestRanks.slice(0, 15);
  const recentContributions = showAllRecent ? contributions : contributions.slice(0, 12);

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
              Các khoản đóng góp từ <strong className="text-[#FACC15]">{formatVnd(CERTIFICATE_THRESHOLD_VND)} trở lên</strong> có thể mở lại Giấy Chứng Nhận ngay tại đây.
            </p>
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
                <span>Dành cho người ủng hộ trực tiếp &amp; trực tuyến</span>
              </div>
              <h3
                id="student-cert-lookup-heading"
                className="font-display text-2xl sm:text-[1.65rem] font-bold text-[#15221B]"
              >
                Tra cứu MSV hoặc Họ và tên để nhận Giấy Chứng Nhận
              </h3>
              <p className="text-xs sm:text-sm text-[#4B5D52] leading-relaxed">
                Bạn đã đóng góp trực tiếp tại {CAMPAIGN_LOCATION} hoặc ủng hộ nhiều lần? Nhập{' '}
                <strong>MSV</strong> hoặc <strong>Họ và tên</strong> (có hoặc không dấu). Nếu có
                nhiều người trùng tên, hệ thống sẽ hiển thị <strong>MSV, lớp/khoa, số tiền &amp; mã đối chiếu</strong>{' '}
                để bạn chọn đúng người và tải Giấy Chứng Nhận ngay khi tổng đạt từ{' '}
                <strong>{formatVnd(CERTIFICATE_THRESHOLD_VND)} trở lên</strong>.
              </p>
            </div>

            <form
              onSubmit={(e) => void handleLookupCertificate(e)}
              className="w-full lg:w-auto lg:min-w-[440px] space-y-2"
            >
              <label htmlFor="student-cert-msv-input" className="sr-only">
                Nhập MSV hoặc Họ và tên để tra Giấy Chứng Nhận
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
                    placeholder="Nhập MSV hoặc Họ tên (VD: Lê Đức Bình, 71731011106)..."
                    className="w-full pl-10 pr-4 py-3 text-sm bg-white border border-[#B7DEC9] rounded-xl text-[#15221B] placeholder:text-[#7A8A80] focus:outline-none focus:border-[#0F6A4A] focus:ring-2 focus:ring-[#0F6A4A]/15"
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
                Hỗ trợ tìm tên không dấu, tự động phân biệt người trùng tên và cộng dồn mọi lượt cùng MSV.
              </p>
            </form>
          </div>

          {submittedMsv && queryLookup && (
            <div
              data-testid="student-cert-result"
              className="mt-5 pt-5 border-t border-[#D7EAE0] space-y-4"
            >
              {lookupLoading ? (
                <p className="text-sm text-[#4B5D52]">Đang đối chiếu thông tin đóng góp...</p>
              ) : queryLookup.tooShort ? (
                <p className="text-sm text-[#B45309] font-medium">
                  Vui lòng nhập tối thiểu 2 ký tự họ tên hoặc MSV hợp lệ (tối thiểu 3 ký tự).
                </p>
              ) : queryLookup.candidates.length === 0 ? (
                <div className="rounded-xl bg-white border border-[#E2E7E0] p-4 sm:p-5 space-y-1">
                  <p className="text-sm font-semibold text-[#15221B]">
                    Chưa tìm thấy thông tin phù hợp cho{' '}
                    <span className="text-[#0F6A4A]">“{queryLookup.query}”</span>
                  </p>
                  <p className="text-xs text-[#4B5D52] leading-relaxed">
                    Bạn hãy thử nhập chính xác <strong>MSV</strong> hoặc kiểm tra lại họ tên đầy đủ.
                    Nếu bạn vừa ủng hộ trực tiếp tại {CAMPAIGN_LOCATION}, vui lòng đợi Ban Tổ Chức cập
                    nhật danh sách lên hệ thống.
                  </p>
                </div>
              ) : queryLookup.candidates.length > 1 && !activeCandidate ? (
                <div
                  data-testid="lookup-disambiguation-list"
                  className="space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs sm:text-sm font-semibold text-[#15221B]">
                      Tìm thấy{' '}
                      <span className="text-[#0F6A4A] font-bold">
                        {queryLookup.candidates.length} người
                      </span>{' '}
                      khớp với “{queryLookup.query}”. Vui lòng đối chiếu MSV, lớp/khoa, số tiền và mã
                      xác nhận để chọn đúng người:
                    </p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {queryLookup.candidates.map((cand) => {
                      const shortDate = formatShortDate(cand.latestDateIso);
                      return (
                        <button
                          key={cand.key}
                          type="button"
                          data-testid={`lookup-candidate-${cand.studentId || cand.key}`}
                          onClick={() => setSelectedCandidateKey(cand.key)}
                          className="text-left rounded-xl border border-[#CBE4D6] bg-white hover:border-[#0F6A4A] hover:bg-[#F4FBF7] p-4 transition-colors cursor-pointer flex flex-col justify-between gap-3 shadow-xs"
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-start justify-between gap-3">
                              <h4 className="font-display text-lg font-bold text-[#15221B] leading-snug">
                                {cand.donorName}
                              </h4>
                              <span
                                className={`font-mono text-sm font-bold tabular-nums whitespace-nowrap ${
                                  cand.isEligible
                                    ? 'text-[#0F6A4A]'
                                    : cand.totalAmount > 0
                                    ? 'text-[#B45309]'
                                    : 'text-[#5E7065]'
                                }`}
                              >
                                {formatVnd(cand.totalAmount)}
                              </span>
                            </div>

                            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#4B5D52]">
                              <span>
                                MSV:{' '}
                                <strong className="font-mono text-[#15221B]">
                                  {cand.studentId || 'Chưa ghi nhận'}
                                </strong>
                              </span>
                              {cand.className && (
                                <span>
                                  Lớp/Khoa:{' '}
                                  <strong className="text-[#15221B]">{cand.className}</strong>
                                </span>
                              )}
                            </div>

                            {cand.contributionCount > 0 ? (
                              <div className="text-[11px] text-[#5E7065] space-y-0.5 pt-0.5">
                                <p>
                                  {cand.contributionCount} lượt ghi nhận
                                  {shortDate ? ` · Gần nhất ${shortDate}` : ''}
                                  {cand.pickupCodes.length > 0
                                    ? ` · Mã: ${cand.pickupCodes.slice(0, 2).join(', ')}`
                                    : ''}
                                </p>
                                {cand.latestSummary && (
                                  <p className="truncate">{cand.latestSummary}</p>
                                )}
                              </div>
                            ) : (
                              <p className="text-[11px] text-[#7A8A80]">
                                Có trong danh bạ sinh viên · Chưa có lượt đóng góp được ghi nhận
                              </p>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E6EFEA] text-xs font-semibold">
                            <span
                              className={
                                cand.isEligible
                                  ? 'text-[#0F6A4A] inline-flex items-center gap-1'
                                  : cand.totalAmount > 0
                                  ? 'text-[#B45309]'
                                  : 'text-[#5E7065]'
                              }
                            >
                              {cand.isEligible
                                ? 'Đủ điều kiện nhận chứng nhận'
                                : cand.totalAmount > 0
                                ? 'Chưa đủ mốc 50.000 đ'
                                : 'Chưa phát sinh đóng góp'}
                            </span>
                            <span className="text-[#0F6A4A] whitespace-nowrap">
                              {cand.isEligible ? 'Xem chứng nhận →' : 'Chọn xem →'}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : certLookup && activeCandidate ? (
                <div className="space-y-3">
                  {queryLookup.candidates.length > 1 && (
                    <button
                      type="button"
                      data-testid="lookup-back-to-candidates-btn"
                      onClick={() => setSelectedCandidateKey(null)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F6A4A] hover:underline cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Quay lại danh sách {queryLookup.candidates.length} người trùng tên
                    </button>
                  )}

                  {certLookup.isEligible && certLookup.certificateRecord ? (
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
                            {certLookup.studentId ? (
                              <>
                                MSV{' '}
                                <span className="font-mono font-semibold text-[#15221B]">
                                  {certLookup.studentId}
                                </span>
                              </>
                            ) : (
                              'Nhà hảo tâm'
                            )}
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
                          Nhận &amp; Tải Giấy Chứng Nhận (PNG)
                        </motion.button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2 border-t border-[#CBE4D6]">
                        {certLookup.matchedContributions.map((item) => (
                          <div
                            key={item.id}
                            className="bg-white/90 border border-[#D4E8DC] rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-[#15221B] truncate">{item.itemsSummary}</p>
                              <p className="text-[11px] text-[#5E7065] font-mono mt-0.5">
                                {item.pickupCode}
                                {formatShortDate(item.createdAtIso)
                                  ? ` · ${formatShortDate(item.createdAtIso)}`
                                  : ''}
                              </p>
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
                            Đã ghi nhận {certLookup.contributionCount} lượt
                            {certLookup.studentId ? (
                              <>
                                {' '}
                                cho MSV <span className="font-mono">{certLookup.studentId}</span>
                              </>
                            ) : null}
                          </p>
                          <p className="font-display text-lg font-bold text-[#15221B] mt-0.5">
                            {activeCandidate.donorName}
                            {activeCandidate.className ? (
                              <span className="text-xs font-normal text-[#5E7065] ml-2">
                                ({activeCandidate.className})
                              </span>
                            ) : null}
                          </p>
                          <p className="text-xs sm:text-sm text-[#92400E] mt-1">
                            Tổng hiện tại:{' '}
                            <strong className="font-mono">{formatVnd(certLookup.totalAmount)}</strong>{' '}
                            — Cần cộng dồn thêm{' '}
                            <strong className="font-mono">
                              {formatVnd(certLookup.remainingAmount)}
                            </strong>{' '}
                            nữa để đạt mốc nhận Giấy Chứng Nhận Nhà Hảo Tâm.
                          </p>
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
                            Mốc chứng nhận: {formatVnd(CERTIFICATE_THRESHOLD_VND)} (
                            {certLookup.progressPct}%)
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-white border border-[#E2E7E0] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-[#0F6A4A]">
                          Đã tìm thấy hồ sơ sinh viên · MSV{' '}
                          <span className="font-mono">{activeCandidate.studentId}</span>
                        </p>
                        <p className="font-display text-lg font-bold text-[#15221B]">
                          {activeCandidate.donorName}{' '}
                          {activeCandidate.className && (
                            <span className="text-xs font-normal text-[#5E7065]">
                              ({activeCandidate.className})
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-[#4B5D52] leading-relaxed">
                          Hiện chưa có lượt đóng góp nào được ghi nhận cho hồ sơ này. Nếu bạn vừa
                          ủng hộ trực tiếp tại {CAMPAIGN_LOCATION}, vui lòng đợi Ban Tổ Chức cập nhật
                          lên hệ thống (hoặc gửi MSV cho tình nguyện viên tại quầy để cộng dồn nhận
                          Chứng Nhận).
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          )}
        </section>

        {!isAuthorizedAdmin ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            data-testid="leaderboard-admin-only-notice"
            className="bg-white border border-[#E2E7E0] rounded-2xl p-8 sm:p-12 text-center max-w-2xl mx-auto space-y-4 shadow-xs"
          >
            <div className="w-12 h-12 rounded-xl bg-[#EDF5F0] text-[#0F6A4A] flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-display text-2xl font-bold text-[#15221B]">
                Danh sách tên người đóng góp được bảo mật
              </h3>
              <p className="text-sm text-[#4B5D52] leading-relaxed">
                Để đảm bảo quyền riêng tư, họ tên và danh sách chi tiết người ủng hộ chỉ hiển thị
                với <strong className="text-[#15221B]">Quản trị viên Ban Tổ Chức</strong>. Bạn vẫn
                có thể nhập <strong className="text-[#15221B]">MSV hoặc Họ và tên</strong>{' '}
                ở khung phía trên để tra cứu đóng góp của riêng mình và tải Giấy Chứng Nhận.
              </p>
            </div>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  document.getElementById('student-cert-msv-input')?.focus();
                }}
                className="px-4 py-2.5 text-sm font-semibold text-[#0F6A4A] bg-[#EDF5F0] border border-[#B7DEC9] rounded-lg hover:bg-[#DFF0E6] transition-colors cursor-pointer"
              >
                Tra cứu bằng MSV / Họ tên
              </button>
            </div>
          </motion.div>
        ) : contributions.length === 0 ? (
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
                Danh sách nhà hảo tâm sẽ tự động hiển thị ngay khi có lượt ủng hộ trực tuyến hoặc
                đóng góp trực tiếp đầu tiên được ghi nhận.
              </p>
            </div>
          </motion.div>
        ) : (
          <div data-testid="leaderboard-admin-list" className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#0F241A] text-white px-5 py-3.5 text-xs sm:text-sm">
              <p className="font-semibold text-[#FDE68A] inline-flex items-center gap-2">
                <Lock className="w-4 h-4 shrink-0" />
                Chế độ Quản trị viên: Chỉ bạn mới nhìn thấy danh sách tên người đóng góp này và có quyền xóa.
              </p>
              <span className="font-mono text-white/80 tabular-nums">
                {leaderboard.length} người · {contributions.length} lượt ghi nhận
              </span>
            </div>

            {deleteError && (
              <p
                role="alert"
                className="text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-4 py-3"
              >
                {deleteError}
              </p>
            )}
            {deleteNotice && (
              <p
                role="status"
                className="text-xs font-semibold text-[#0F6A4A] bg-[#EDF5F0] border border-[#9FD5B9] rounded-xl px-4 py-3"
              >
                {deleteNotice}
              </p>
            )}

            {/* Top 3 Honorees Row */}
            {topThree.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-4">
                {topThree.map((entry, idx) => {
                  const isFirst = entry.rank === 1;
                  const canCert = isEligibleForCertificate(entry.totalAmount);
                  const certPayload: ContributionRecord = {
                    ...entry.latestContribution,
                    amount: entry.totalAmount,
                    itemsSummary:
                      entry.contributionCount > 1
                        ? `Tổng hợp ${entry.contributionCount} lượt ủng hộ & đóng góp`
                        : entry.latestContribution.itemsSummary,
                  };
                  const isConfirming = pendingDeleteId === entry.latestContribution.id;
                  const isDeleting = deletingId === entry.latestContribution.id;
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

                      <div className="pt-4 border-t border-[#E2E7E0] space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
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
                              Dưới 50.000 đ
                            </span>
                          )}
                        </div>
                        {onDeleteContribution && (
                          <div className="flex items-center justify-end gap-2">
                            {isConfirming ? (
                              <>
                                <button
                                  type="button"
                                  disabled={isDeleting}
                                  onClick={() => void handleConfirmDelete(entry.latestContribution)}
                                  className="px-2.5 py-1 text-xs font-semibold text-white bg-[#B91C1C] rounded hover:bg-[#991B1B] disabled:opacity-60 cursor-pointer"
                                >
                                  {isDeleting ? 'Đang xóa...' : 'Xác nhận xóa'}
                                </button>
                                <button
                                  type="button"
                                  disabled={isDeleting}
                                  onClick={() => setPendingDeleteId(null)}
                                  className="px-2.5 py-1 text-xs font-semibold text-[#4B5D52] bg-[#E2E7E0] rounded cursor-pointer"
                                >
                                  Hủy
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                data-testid={`leaderboard-delete-${entry.latestContribution.id}`}
                                onClick={() => setPendingDeleteId(entry.latestContribution.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] rounded hover:bg-[#FEE2E2] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Xóa lượt gần nhất
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            ) : (
              <div className="bg-white border border-[#E2E7E0] rounded-2xl p-8 text-center text-sm text-[#4B5D52]">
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
                          <th className="py-3 pl-3 pr-6 font-medium text-right">Thao tác</th>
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
                                ? `Tổng hợp ${entry.contributionCount} lượt ủng hộ & đóng góp`
                                : entry.latestContribution.itemsSummary,
                          };
                          const isConfirming = pendingDeleteId === entry.latestContribution.id;
                          const isDeleting = deletingId === entry.latestContribution.id;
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
                                <div className="inline-flex flex-wrap items-center justify-end gap-2">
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
                                  {onDeleteContribution && (
                                    isConfirming ? (
                                      <>
                                        <button
                                          type="button"
                                          disabled={isDeleting}
                                          onClick={() => void handleConfirmDelete(entry.latestContribution)}
                                          className="px-2 py-1 text-[11px] font-semibold text-white bg-[#B91C1C] rounded hover:bg-[#991B1B] cursor-pointer"
                                        >
                                          {isDeleting ? '...' : 'Xác nhận xóa'}
                                        </button>
                                        <button
                                          type="button"
                                          disabled={isDeleting}
                                          onClick={() => setPendingDeleteId(null)}
                                          className="px-2 py-1 text-[11px] font-semibold text-[#4B5D52] bg-[#E2E7E0] rounded cursor-pointer"
                                        >
                                          Hủy
                                        </button>
                                      </>
                                    ) : (
                                      <button
                                        type="button"
                                        data-testid={`leaderboard-delete-${entry.latestContribution.id}`}
                                        onClick={() => setPendingDeleteId(entry.latestContribution.id)}
                                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[#B91C1C] bg-[#FEF2F2] rounded hover:bg-[#FEE2E2] cursor-pointer"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                        Xóa
                                      </button>
                                    )
                                  )}
                                </div>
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
                {allRestRanks.length > 15 && (
                  <div className="px-6 py-3.5 border-t border-[#E2E7E0] bg-[#F9FAF8] flex justify-center">
                    <button
                      type="button"
                      onClick={() => setShowAllRanks((prev) => !prev)}
                      className="text-xs font-semibold text-[#0F6A4A] hover:underline cursor-pointer"
                    >
                      {showAllRanks
                        ? 'Thu gọn bảng xếp hạng'
                        : `Xem toàn bộ (${leaderboard.length} nhà hảo tâm)`}
                    </button>
                  </div>
                )}
              </div>

              <div className="lg:col-span-5 bg-white border border-[#E2E7E0] rounded-2xl overflow-hidden flex flex-col">
                <div className="px-6 py-4 border-b border-[#E2E7E0] flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#15221B]">Đóng góp mới ghi nhận</h3>
                  <span className="text-xs text-[#5E7065]">Quản trị viên</span>
                </div>
                <ul
                  data-testid="recent-contributions-list"
                  className="divide-y divide-[#EDF2ED] flex-1"
                >
                  {recentContributions.map((item) => {
                    const canCert = isEligibleForCertificate(item.amount);
                    const isConfirming = pendingDeleteId === item.id;
                    const isDeleting = deletingId === item.id;
                    return (
                      <li key={item.id} className="px-6 py-4 space-y-2">
                        <div className="flex items-start justify-between gap-4">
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
                                &lt; 50k
                              </span>
                            )}
                          </div>
                        </div>
                        {onDeleteContribution && (
                          <div className="flex items-center justify-end gap-2">
                            {isConfirming ? (
                              <>
                                <button
                                  type="button"
                                  disabled={isDeleting}
                                  onClick={() => void handleConfirmDelete(item)}
                                  className="px-2.5 py-1 text-[11px] font-semibold text-white bg-[#B91C1C] rounded hover:bg-[#991B1B] disabled:opacity-60 cursor-pointer"
                                >
                                  {isDeleting ? 'Đang xóa...' : 'Xác nhận xóa'}
                                </button>
                                <button
                                  type="button"
                                  disabled={isDeleting}
                                  onClick={() => setPendingDeleteId(null)}
                                  className="px-2.5 py-1 text-[11px] font-semibold text-[#4B5D52] bg-[#E2E7E0] rounded cursor-pointer"
                                >
                                  Hủy
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                data-testid={`leaderboard-delete-${item.id}`}
                                onClick={() => setPendingDeleteId(item.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#B91C1C] bg-[#FEF2F2] rounded hover:bg-[#FEE2E2] cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                                Xóa
                              </button>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
                {contributions.length > 12 && (
                  <div className="px-6 py-3.5 border-t border-[#E2E7E0] bg-[#F9FAF8] flex justify-center">
                    <button
                      type="button"
                      onClick={() => setShowAllRecent((prev) => !prev)}
                      className="text-xs font-semibold text-[#0F6A4A] hover:underline cursor-pointer"
                    >
                      {showAllRecent
                        ? 'Thu gọn danh sách'
                        : `Xem tất cả (${contributions.length} lượt)`}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
