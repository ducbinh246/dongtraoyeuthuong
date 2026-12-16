import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Check,
  Copy,
  Download,
  PenLine,
  RotateCcw,
  Search,
  SlidersHorizontal,
  UserCheck,
  X,
} from 'lucide-react';
import {
  CAMPAIGN_ASSETS,
  CAMPAIGN_FACULTY,
  CAMPAIGN_NAME,
} from '../data/campaignData';
import type {
  CertificateConfig,
  CertificateFontPreset,
  CertificateRenderOptions,
  CertificateStyleOptions,
  ContributionRecord,
  StudentRecord,
} from '../types/campaign';
import {
  clampCertificateStyleOptions,
  DEFAULT_CERTIFICATE_STYLE,
  formatStudentFacultyLabel,
  formatVnd,
  normalizeStudentId,
  searchStudentsLibrary,
} from '../utils/campaignLogic';
import {
  downloadCertificatePng,
  getCertificateFontFamily,
} from '../utils/certificateCanvas';
import { fetchStudentFromCloudByMssv } from '../services/campaignStore';

interface CertificateModalProps {
  contribution: ContributionRecord | null;
  certificateConfig: CertificateConfig;
  students?: StudentRecord[];
  onClose: () => void;
  onOpenAdminSignature?: () => void;
}

const STYLE_STORAGE_KEY = 'dtyt_certificate_style_v1';

type ToolTab = 'align' | 'library';
type FacultyDisplayMode = 'class-faculty' | 'class-only' | 'faculty-only';

function loadSavedStyle(): CertificateStyleOptions {
  try {
    const raw = window.localStorage.getItem(STYLE_STORAGE_KEY);
    if (!raw) return DEFAULT_CERTIFICATE_STYLE;
    return clampCertificateStyleOptions(JSON.parse(raw));
  } catch {
    return DEFAULT_CERTIFICATE_STYLE;
  }
}

export function CertificateModal({
  contribution,
  certificateConfig,
  students = [],
  onClose,
  onOpenAdminSignature,
}: CertificateModalProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const [activeTab, setActiveTab] = useState<ToolTab>('align');
  const [customName, setCustomName] = useState('');
  const [customClassName, setCustomClassName] = useState('');
  const [customStudentId, setCustomStudentId] = useState('');
  const [facultyMode, setFacultyMode] = useState<FacultyDisplayMode>('class-faculty');
  const [style, setStyle] = useState<CertificateStyleOptions>(() => loadSavedStyle());

  const [libraryQuery, setLibraryQuery] = useState('');
  const [cloudMatchedStudent, setCloudMatchedStudent] = useState<StudentRecord | null>(null);
  const [cloudSearching, setCloudSearching] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);

  useEffect(() => {
    if (!contribution) return;
    setCustomName(contribution.donorName);
    setCustomClassName(contribution.className.trim() || CAMPAIGN_FACULTY);
    setCustomStudentId(contribution.studentId.trim());
    setSelectedStudentId(normalizeStudentId(contribution.studentId || '') || null);
    setLibraryQuery('');
    setCloudMatchedStudent(null);
  }, [contribution]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STYLE_STORAGE_KEY, JSON.stringify(style));
    } catch {
      // Ignore storage quota issues
    }
  }, [style]);

  useEffect(() => {
    if (!contribution) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [contribution, onClose]);

  const localMatches = useMemo(
    () => searchStudentsLibrary(libraryQuery, students, 20),
    [libraryQuery, students],
  );

  // Automatic cloud MSV fallback when a typed MSV is not in local directory
  useEffect(() => {
    if (!contribution || activeTab !== 'library') return;
    const norm = normalizeStudentId(libraryQuery);
    if (norm.length < 6) {
      setCloudMatchedStudent(null);
      return;
    }
    const alreadyLocal = students.some((s) => normalizeStudentId(s.studentId) === norm);
    if (alreadyLocal) {
      setCloudMatchedStudent(null);
      return;
    }

    let cancelled = false;
    setCloudSearching(true);
    const timer = window.setTimeout(() => {
      void fetchStudentFromCloudByMssv(norm)
        .then((fetched) => {
          if (!cancelled) {
            setCloudMatchedStudent(fetched);
          }
        })
        .finally(() => {
          if (!cancelled) {
            setCloudSearching(false);
          }
        });
    }, 240);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [libraryQuery, students, activeTab, contribution]);

  const displayedStudents = useMemo(() => {
    if (!cloudMatchedStudent) return localMatches;
    const exists = localMatches.some(
      (s) => normalizeStudentId(s.studentId) === normalizeStudentId(cloudMatchedStudent.studentId),
    );
    return exists ? localMatches : [cloudMatchedStudent, ...localMatches];
  }, [localMatches, cloudMatchedStudent]);

  if (!contribution) return null;

  const today = new Date();
  const displayDonorName = customName.trim() || contribution.donorName.trim() || 'Nhà hảo tâm';
  const displayFacultyOrClass = customClassName.trim() || CAMPAIGN_FACULTY;
  const displayStudentId = customStudentId.trim() || 'Khách ủng hộ';

  const { nameFontStack, nameFontWeight, metaFontStack, metaFontWeight } =
    getCertificateFontFamily(style.fontPreset);

  // Match exact auto-fit curve from certificateCanvas.ts (in cqw where 100cqw = certificate width)
  const nameCharLen = displayDonorName.length;
  const baseNameCqw =
    nameCharLen > 28 ? 2.75 : nameCharLen > 22 ? 3.2 : nameCharLen > 17 ? 3.65 : 4.1;
  const nameFontCqw = Math.max(2.15, Math.min(5.6, baseNameCqw * style.nameScale));

  const facultyLen = displayFacultyOrClass.length;
  const baseFacultyCqw =
    facultyLen > 24 ? 1.12 : facultyLen > 18 ? 1.28 : facultyLen > 14 ? 1.42 : 1.55;
  const facultyFontCqw = Math.max(0.98, Math.min(2.2, baseFacultyCqw * style.metaScale));
  const msvFontCqw = Math.max(1.05, Math.min(2.25, 1.6 * style.metaScale));

  const haloRule = style.strokeEnhance
    ? {
        paintOrder: 'stroke fill' as const,
        WebkitTextStroke: '0.26cqw rgba(250, 246, 233, 0.94)',
      }
    : undefined;

  const metaHaloRule = style.strokeEnhance
    ? {
        paintOrder: 'stroke fill' as const,
        WebkitTextStroke: '0.18cqw rgba(250, 246, 233, 0.94)',
      }
    : undefined;

  const nameBoxStyle: CSSProperties = {
    left: `${14 + style.nameOffsetX}%`,
    right: `${14 - style.nameOffsetX}%`,
    top: `${42.3 + style.nameOffsetY}%`,
    transform: 'translateY(-50%)',
    justifyContent:
      style.nameAlign === 'left'
        ? 'flex-start'
        : style.nameAlign === 'right'
          ? 'flex-end'
          : 'center',
    textAlign: style.nameAlign,
  };

  const renderOptions: CertificateRenderOptions = {
    overrideName: displayDonorName,
    overrideClassName: displayFacultyOrClass,
    overrideStudentId: displayStudentId,
    style,
  };

  const handleApplyStudent = (student: StudentRecord, modeOverride?: FacultyDisplayMode) => {
    const mode = modeOverride ?? facultyMode;
    setCustomName(student.fullName);
    setCustomStudentId(student.studentId);
    const formattedFaculty =
      formatStudentFacultyLabel(student, mode) || student.faculty || CAMPAIGN_FACULTY;
    setCustomClassName(formattedFaculty);
    setSelectedStudentId(student.studentId);
  };

  const handleChangeFacultyMode = (nextMode: FacultyDisplayMode) => {
    setFacultyMode(nextMode);
    if (!selectedStudentId) {
      if (nextMode === 'faculty-only') {
        setCustomClassName(CAMPAIGN_FACULTY);
      }
      return;
    }
    const matched = displayedStudents
      .concat(students)
      .find((s) => normalizeStudentId(s.studentId) === normalizeStudentId(selectedStudentId));
    if (matched) {
      const formatted = formatStudentFacultyLabel(matched, nextMode) || CAMPAIGN_FACULTY;
      setCustomClassName(formatted);
    }
  };

  const updateStyle = (patch: Partial<CertificateStyleOptions>) => {
    setStyle((prev) => clampCertificateStyleOptions({ ...prev, ...patch }));
  };

  const handleResetAll = () => {
    setCustomName(contribution.donorName);
    setCustomClassName(contribution.className.trim() || CAMPAIGN_FACULTY);
    setCustomStudentId(contribution.studentId.trim());
    setSelectedStudentId(normalizeStudentId(contribution.studentId || '') || null);
    setStyle(DEFAULT_CERTIFICATE_STYLE);
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(contribution.pickupCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadCertificatePng(contribution, certificateConfig, today, renderOptions);
    } finally {
      setDownloading(false);
    }
  };

  const fontPresets: { id: CertificateFontPreset; label: string; sampleFont: string }[] = [
    { id: 'serif-crisp', label: 'Noto Serif Sắc nét', sampleFont: '"Noto Serif", serif' },
    { id: 'serif-classic', label: 'Lora Cổ điển', sampleFont: '"Lora", serif' },
    { id: 'sans-bold', label: 'Be Vietnam Rõ nét', sampleFont: '"Be Vietnam Pro", sans-serif' },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="certificate-modal-title"
      className="fixed inset-0 z-50 bg-[#0D1912]/74 flex items-center justify-center p-2.5 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-[96vw] 2xl:max-w-[1520px] w-full max-h-[95vh] overflow-y-auto border border-[#DDE4DB] p-4 sm:p-6 space-y-4 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#EDF1EC] pb-3">
          <div>
            <h2
              id="certificate-modal-title"
              className="font-display text-lg sm:text-xl font-semibold text-[#15221B]"
            >
              Giấy Chứng Nhận Nhà Hảo Tâm — {CAMPAIGN_NAME}
            </h2>
            <p className="text-xs text-[#4B5D52] mt-0.5">
              Mẫu chuẩn {CAMPAIGN_NAME} 2026 (2336×1752px) · Chọn sinh viên từ thư viện MSV, căn chỉnh chữ sắc nét và tải PNG.
            </p>
          </div>
          <button
            type="button"
            aria-label="Đóng chứng nhận"
            onClick={onClose}
            className="p-2 rounded-lg text-[#4B5D52] hover:bg-[#F1F4F0] hover:text-[#15221B] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main Split Layout: Crisp Native-DPI Certificate Preview + Calibration / Library Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_355px] gap-4 lg:gap-5 items-start">
          {/* Left: Landscape 4:3 Certificate Sheet using @container cqw (ZERO transform blur!) */}
          <div className="space-y-2">
            <div
              data-testid="charity-certificate-sheet"
              style={{ containerType: 'inline-size' }}
              className="relative w-full aspect-[4/3] overflow-hidden rounded-xl shadow-md border border-[#D4DCD2] bg-[#FAF6E9]"
            >
              <img
                src={CAMPAIGN_ASSETS.certificateTemplate}
                alt={`Mẫu Giấy Chứng Nhận Nhà Hảo Tâm ${CAMPAIGN_NAME} 2026`}
                className="w-full h-full object-cover select-none pointer-events-none"
              />

              {/* 1. Donor Full Name */}
              <div
                style={nameBoxStyle}
                className="absolute flex items-center pointer-events-none"
              >
                <p
                  data-testid="certificate-donor-name"
                  style={{
                    fontFamily: nameFontStack,
                    fontWeight: nameFontWeight,
                    fontSize: `${nameFontCqw}cqw`,
                    color: '#0B462B',
                    lineHeight: 1.15,
                    ...haloRule,
                  }}
                  className="max-w-full whitespace-nowrap"
                >
                  {displayDonorName}
                </p>
              </div>

              {/* 2. Khoa/Viện value right beside printed "Khoa/Viện:" label */}
              <div
                style={{
                  left: `${37.2 + style.metaOffsetX}%`,
                  top: `${50.7 + style.metaOffsetY}%`,
                  width: '18.6%',
                  transform: 'translateY(-50%)',
                }}
                className="absolute flex items-center pointer-events-none"
              >
                <p
                  data-testid="certificate-faculty-text"
                  title={displayFacultyOrClass}
                  style={{
                    fontFamily: metaFontStack,
                    fontWeight: metaFontWeight,
                    fontSize: `${facultyFontCqw}cqw`,
                    color: '#102018',
                    lineHeight: 1.15,
                    ...metaHaloRule,
                  }}
                  className="truncate max-w-full"
                >
                  {displayFacultyOrClass}
                </p>
              </div>

              {/* 3. MSV value right beside printed "MSV:" label */}
              <div
                style={{
                  left: `${61.4 + style.metaOffsetX}%`,
                  top: `${50.7 + style.metaOffsetY}%`,
                  width: '21.5%',
                  transform: 'translateY(-50%)',
                }}
                className="absolute flex items-center pointer-events-none"
              >
                <p
                  data-testid="certificate-msv-text"
                  style={{
                    fontFamily: metaFontStack,
                    fontWeight: metaFontWeight,
                    fontSize: `${msvFontCqw}cqw`,
                    color: '#102018',
                    lineHeight: 1.15,
                    letterSpacing: '0.02em',
                    ...metaHaloRule,
                  }}
                  className="truncate max-w-full"
                >
                  {displayStudentId}
                </p>
              </div>

              {/* 4. Optional BTC uploaded signature & signer name beside the round red stamp */}
              {(certificateConfig.signatureDataUrl || certificateConfig.signerName) && (
                <div className="absolute left-[70.6%] top-[77.2%] w-[16.5%] flex flex-col items-center text-center pointer-events-none">
                  {certificateConfig.signatureDataUrl && (
                    <img
                      data-testid="certificate-signature-img"
                      src={certificateConfig.signatureDataUrl}
                      alt="Chữ ký Ban Tổ Chức"
                      className="max-h-[5.5cqw] max-w-[13.5cqw] object-contain"
                    />
                  )}
                  {certificateConfig.signerName && (
                    <p
                      style={{
                        fontFamily: metaFontStack,
                        fontSize: '1.12cqw',
                        ...metaHaloRule,
                      }}
                      className="font-bold text-[#102018] uppercase leading-tight mt-[0.3cqw]"
                    >
                      {certificateConfig.signerName}
                    </p>
                  )}
                  {certificateConfig.signerRole && (
                    <p
                      style={{
                        fontFamily: metaFontStack,
                        fontSize: '0.9cqw',
                      }}
                      className="font-semibold text-[#3B4D42] uppercase leading-tight"
                    >
                      {certificateConfig.signerRole}
                    </p>
                  )}
                </div>
              )}

              {/* 5. Crisp verification & contribution value cleanly clear of corner flourishes */}
              <div className="absolute left-[46%] right-[19%] bottom-[7.4%] text-center pointer-events-none">
                <p
                  style={{
                    fontFamily: metaFontStack,
                    fontSize: '1.08cqw',
                    ...metaHaloRule,
                  }}
                  className="font-bold text-[#2F4036] tracking-tight whitespace-nowrap"
                >
                  Giá trị đóng góp:{' '}
                  <span className="font-mono font-bold text-[#0B462B] tabular-nums">
                    {formatVnd(contribution.amount)}
                  </span>{' '}
                  · Mã đối chiếu:{' '}
                  <span
                    data-testid="certificate-pickup-code"
                    className="font-mono font-bold text-[#102018]"
                  >
                    {contribution.pickupCode}
                  </span>
                </p>
              </div>
            </div>

            <p className="text-[11px] text-[#5E7065] text-center sm:text-left">
              Bản xem trước hiển thị đúng tỉ lệ nét chữ xuất ra tệp PNG 2336×1752px.
            </p>
          </div>

          {/* Right: Customization & Student MSV Library Panel */}
          <aside className="rounded-xl border border-[#DCE5DC] bg-[#F8FAF7] p-3.5 space-y-3.5">
            {/* Switch between Calibration vs Student Library */}
            <div
              role="tablist"
              aria-label="Công cụ tùy chỉnh chứng nhận"
              className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#E9EFE8]"
            >
              <button
                type="button"
                role="tab"
                data-testid="cert-tab-align"
                aria-selected={activeTab === 'align'}
                onClick={() => setActiveTab('align')}
                className={`inline-flex items-center justify-center gap-1.5 py-2 px-2.5 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                  activeTab === 'align'
                    ? 'bg-white text-[#0F6A4A] shadow-xs'
                    : 'text-[#4B5D52] hover:text-[#15221B]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Căn chỉnh & Nét chữ
              </button>
              <button
                type="button"
                role="tab"
                data-testid="cert-tab-library"
                aria-selected={activeTab === 'library'}
                onClick={() => setActiveTab('library')}
                className={`inline-flex items-center justify-center gap-1.5 py-2 px-2.5 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                  activeTab === 'library'
                    ? 'bg-white text-[#0F6A4A] shadow-xs'
                    : 'text-[#4B5D52] hover:text-[#15221B]'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                Thư viện SV ({students.length})
              </button>
            </div>

            {activeTab === 'align' ? (
              <div className="space-y-3">
                {/* Editable Text Inputs */}
                <div className="space-y-2">
                  <div>
                    <label
                      htmlFor="cert-custom-name"
                      className="block text-[11px] font-bold text-[#2D4035] mb-1"
                    >
                      Họ và tên trên chứng nhận
                    </label>
                    <input
                      id="cert-custom-name"
                      data-testid="cert-custom-name-input"
                      type="text"
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      placeholder="Nhập họ tên..."
                      className="w-full px-3 py-1.5 text-xs font-semibold bg-white border border-[#CFDAD0] rounded-lg text-[#15221B] focus:outline-none focus:border-[#0F6A4A]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label
                        htmlFor="cert-custom-class"
                        className="block text-[11px] font-bold text-[#2D4035] mb-1"
                      >
                        Khoa / Viện / Lớp
                      </label>
                      <input
                        id="cert-custom-class"
                        data-testid="cert-custom-class-input"
                        type="text"
                        value={customClassName}
                        onChange={(e) => setCustomClassName(e.target.value)}
                        placeholder="Khoa Kinh tế"
                        className="w-full px-2.5 py-1.5 text-xs font-semibold bg-white border border-[#CFDAD0] rounded-lg text-[#15221B] focus:outline-none focus:border-[#0F6A4A]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="cert-custom-msv"
                        className="block text-[11px] font-bold text-[#2D4035] mb-1"
                      >
                        Mã sinh viên (MSV)
                      </label>
                      <input
                        id="cert-custom-msv"
                        data-testid="cert-custom-msv-input"
                        type="text"
                        value={customStudentId}
                        onChange={(e) => setCustomStudentId(e.target.value)}
                        placeholder="VD: 71731011001"
                        className="w-full px-2.5 py-1.5 text-xs font-mono font-semibold bg-white border border-[#CFDAD0] rounded-lg text-[#15221B] focus:outline-none focus:border-[#0F6A4A]"
                      />
                    </div>
                  </div>
                </div>

                {/* Font Style & Stroke Sharpness */}
                <div className="pt-2 border-t border-[#E3EBE3] space-y-2">
                  <span className="block text-[11px] font-bold text-[#2D4035]">
                    Kiểu chữ & Độ sắc nét
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {fontPresets.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        data-testid={`cert-font-${preset.id}`}
                        onClick={() => updateStyle({ fontPreset: preset.id })}
                        style={{ fontFamily: preset.sampleFont }}
                        className={`px-2 py-1.5 text-[11px] font-bold rounded-lg border text-center transition-colors cursor-pointer ${
                          style.fontPreset === preset.id
                            ? 'bg-[#0F6A4A] text-white border-[#0F6A4A]'
                            : 'bg-white text-[#15221B] border-[#D3DDD4] hover:border-[#0F6A4A]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  <label className="flex items-center gap-2 text-xs font-semibold text-[#23352B] cursor-pointer pt-0.5">
                    <input
                      type="checkbox"
                      data-testid="cert-stroke-enhance-checkbox"
                      checked={style.strokeEnhance}
                      onChange={(e) => updateStyle({ strokeEnhance: e.target.checked })}
                      className="rounded border-[#9FB3A6] text-[#0F6A4A] focus:ring-[#0F6A4A]"
                    />
                    Tô viền nền sáng chống mất nét chữ
                  </label>
                </div>

                {/* Name Alignment & Coordinates */}
                <div className="pt-2 border-t border-[#E3EBE3] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#2D4035]">
                      Căn chỉnh Tên nhà hảo tâm
                    </span>
                    <div className="flex items-center gap-1 bg-white border border-[#D3DDD4] rounded-lg p-0.5">
                      {(
                        [
                          { id: 'left', icon: AlignLeft, label: 'Căn trái' },
                          { id: 'center', icon: AlignCenter, label: 'Căn giữa' },
                          { id: 'right', icon: AlignRight, label: 'Căn phải' },
                        ] as const
                      ).map((opt) => {
                        const Icon = opt.icon;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            aria-label={opt.label}
                            title={opt.label}
                            data-testid={`cert-align-${opt.id}`}
                            onClick={() => updateStyle({ nameAlign: opt.id })}
                            className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                              style.nameAlign === opt.id
                                ? 'bg-[#0F6A4A] text-white'
                                : 'text-[#4B5D52] hover:bg-[#F1F4F0]'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] font-semibold text-[#4B5D52] mb-0.5">
                      <span>Cỡ chữ Tên</span>
                      <span className="font-mono tabular-nums text-[#15221B]">
                        {Math.round(style.nameScale * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.72}
                      max={1.38}
                      step={0.02}
                      aria-label="Cỡ chữ Tên"
                      data-testid="cert-name-scale-slider"
                      value={style.nameScale}
                      onChange={(e) => updateStyle({ nameScale: Number(e.target.value) })}
                      className="w-full accent-[#0F6A4A]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <div className="flex justify-between text-[11px] font-semibold text-[#4B5D52] mb-0.5">
                        <span>Ngang (X)</span>
                        <span className="font-mono tabular-nums text-[#15221B]">
                          {style.nameOffsetX > 0 ? `+${style.nameOffsetX}` : style.nameOffsetX}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={-14}
                        max={14}
                        step={0.5}
                        aria-label="Vị trí ngang tên"
                        data-testid="cert-name-offset-x"
                        value={style.nameOffsetX}
                        onChange={(e) => updateStyle({ nameOffsetX: Number(e.target.value) })}
                        className="w-full accent-[#0F6A4A]"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] font-semibold text-[#4B5D52] mb-0.5">
                        <span>Dọc (Y)</span>
                        <span className="font-mono tabular-nums text-[#15221B]">
                          {style.nameOffsetY > 0 ? `+${style.nameOffsetY}` : style.nameOffsetY}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={-7}
                        max={7}
                        step={0.25}
                        aria-label="Vị trí dọc tên"
                        data-testid="cert-name-offset-y"
                        value={style.nameOffsetY}
                        onChange={(e) => updateStyle({ nameOffsetY: Number(e.target.value) })}
                        className="w-full accent-[#0F6A4A]"
                      />
                    </div>
                  </div>

                  {/* Quick 4-direction nudge buttons */}
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[11px] text-[#5E7065]">Đẩy từng bước:</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="Đẩy tên sang trái"
                        onClick={() => updateStyle({ nameOffsetX: style.nameOffsetX - 0.5 })}
                        className="p-1.5 rounded-md bg-white border border-[#D3DDD4] hover:border-[#0F6A4A] text-[#2D4035] cursor-pointer"
                      >
                        <ArrowLeft className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        aria-label="Đẩy tên lên trên"
                        onClick={() => updateStyle({ nameOffsetY: style.nameOffsetY - 0.5 })}
                        className="p-1.5 rounded-md bg-white border border-[#D3DDD4] hover:border-[#0F6A4A] text-[#2D4035] cursor-pointer"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        aria-label="Đẩy tên xuống dưới"
                        onClick={() => updateStyle({ nameOffsetY: style.nameOffsetY + 0.5 })}
                        className="p-1.5 rounded-md bg-white border border-[#D3DDD4] hover:border-[#0F6A4A] text-[#2D4035] cursor-pointer"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        aria-label="Đẩy tên sang phải"
                        onClick={() => updateStyle({ nameOffsetX: style.nameOffsetX + 0.5 })}
                        className="p-1.5 rounded-md bg-white border border-[#D3DDD4] hover:border-[#0F6A4A] text-[#2D4035] cursor-pointer"
                      >
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Khoa/Viện & MSV Sizing & Vertical Calibration */}
                <div className="pt-2 border-t border-[#E3EBE3] space-y-2">
                  <span className="block text-[11px] font-bold text-[#2D4035]">
                    Căn chỉnh dòng Khoa/Viện & MSV
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <div className="flex justify-between text-[11px] font-semibold text-[#4B5D52] mb-0.5">
                        <span>Cỡ chữ Khoa/MSV</span>
                        <span className="font-mono tabular-nums text-[#15221B]">
                          {Math.round(style.metaScale * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.8}
                        max={1.35}
                        step={0.05}
                        aria-label="Cỡ chữ Khoa và MSV"
                        value={style.metaScale}
                        onChange={(e) => updateStyle({ metaScale: Number(e.target.value) })}
                        className="w-full accent-[#0F6A4A]"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] font-semibold text-[#4B5D52] mb-0.5">
                        <span>Cao/Thấp (Y)</span>
                        <span className="font-mono tabular-nums text-[#15221B]">
                          {style.metaOffsetY > 0 ? `+${style.metaOffsetY}` : style.metaOffsetY}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={-5}
                        max={5}
                        step={0.25}
                        aria-label="Vị trí dọc Khoa và MSV"
                        value={style.metaOffsetY}
                        onChange={(e) => updateStyle({ metaOffsetY: Number(e.target.value) })}
                        className="w-full accent-[#0F6A4A]"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-1 flex justify-end">
                  <button
                    type="button"
                    data-testid="cert-reset-style-btn"
                    onClick={handleResetAll}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4B5D52] hover:text-[#0F6A4A] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Đặt lại mặc định
                  </button>
                </div>
              </div>
            ) : (
              /* Tab 2: Student Name & MSV Directory Library */
              <div className="space-y-2.5">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#5E7065] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    data-testid="cert-library-search-input"
                    value={libraryQuery}
                    onChange={(e) => setLibraryQuery(e.target.value)}
                    placeholder="Nhập MSV, họ tên hoặc lớp (VD: 71731011001)..."
                    className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-[#CFDAD0] rounded-lg text-[#15221B] placeholder:text-[#7A8A80] focus:outline-none focus:border-[#0F6A4A]"
                  />
                </div>

                {/* Format toggle for Khoa/Viện slot */}
                <div className="space-y-1">
                  <span className="block text-[11px] font-semibold text-[#4B5D52]">
                    Hiển thị ô Khoa/Viện khi chọn sinh viên:
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'class-faculty', label: 'Lớp · Khoa' },
                        { id: 'class-only', label: 'Chỉ Lớp' },
                        { id: 'faculty-only', label: 'Khoa Kinh tế' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleChangeFacultyMode(opt.id)}
                        className={`py-1 px-1.5 text-[11px] font-semibold rounded-md border transition-colors cursor-pointer ${
                          facultyMode === opt.id
                            ? 'bg-[#EDF5F0] text-[#0F6A4A] border-[#99CDB2]'
                            : 'bg-white text-[#4B5D52] border-[#DCE4DC]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {cloudSearching && (
                  <p className="text-[11px] text-[#0F6A4A]">
                    Đang tra cứu MSV trên dữ liệu đám mây...
                  </p>
                )}

                <div
                  data-testid="cert-library-list"
                  className="max-h-[285px] overflow-y-auto space-y-1.5 pr-0.5"
                >
                  {displayedStudents.length === 0 ? (
                    <div className="rounded-lg bg-white border border-[#E2E8E1] p-3 text-center text-xs text-[#5E7065]">
                      Không tìm thấy sinh viên khớp &ldquo;{libraryQuery}&rdquo;. Bạn có thể chuyển
                      sang tab <strong>Căn chỉnh & Nét chữ</strong> để nhập tên thủ công.
                    </div>
                  ) : (
                    displayedStudents.map((student) => {
                      const isSelected =
                        normalizeStudentId(selectedStudentId || '') ===
                        normalizeStudentId(student.studentId);
                      return (
                        <button
                          key={student.studentId}
                          type="button"
                          data-testid={`cert-library-item-${student.studentId}`}
                          onClick={() => handleApplyStudent(student)}
                          className={`w-full text-left rounded-lg border px-3 py-2 transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                            isSelected
                              ? 'bg-[#EAF5EE] border-[#0F6A4A]'
                              : 'bg-white border-[#E1E8E0] hover:border-[#78B696]'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#15221B] truncate">
                              {student.fullName}
                            </p>
                            <p className="text-[11px] text-[#4B5D52] truncate">
                              <span className="font-mono font-semibold text-[#0F6A4A]">
                                {student.studentId}
                              </span>{' '}
                              · {[student.className, student.faculty].filter(Boolean).join(' · ')}
                            </p>
                          </div>
                          <UserCheck
                            className={`w-4 h-4 shrink-0 ${
                              isSelected ? 'text-[#0F6A4A]' : 'text-[#8FA195]'
                            }`}
                          />
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </aside>
        </div>

        {/* Bottom Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EDF1EC]">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleCopyCode()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#15221B] bg-[#F1F4F0] rounded-lg hover:bg-[#E2E7E0] transition-colors cursor-pointer"
            >
              {copiedCode ? (
                <Check className="w-4 h-4 text-[#0F6A4A]" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
              {copiedCode
                ? `Đã sao chép ${contribution.pickupCode}`
                : `Sao chép mã ${contribution.pickupCode}`}
            </button>

            {onOpenAdminSignature && (
              <button
                type="button"
                onClick={onOpenAdminSignature}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-[#0F6A4A] bg-[#EDF5F0] rounded-lg hover:bg-[#DCECE3] transition-colors cursor-pointer"
              >
                <PenLine className="w-3.5 h-3.5" />
                {certificateConfig.signatureDataUrl ? 'Đổi chữ ký BTC' : 'Tải chữ ký BTC (Quản trị)'}
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-semibold text-[#4B5D52] hover:text-[#15221B] cursor-pointer"
            >
              Đóng
            </button>
            <button
              type="button"
              data-testid="cert-download-png-btn"
              disabled={downloading}
              onClick={() => void handleDownload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0F6A4A] rounded-lg hover:bg-[#0B5339] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              {downloading ? 'Đang xuất ảnh PNG...' : 'Tải chứng nhận (PNG)'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
