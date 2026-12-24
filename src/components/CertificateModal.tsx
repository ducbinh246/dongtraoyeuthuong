import { useEffect, useState, type CSSProperties } from 'react';
import {
  Check,
  Copy,
  Download,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  CAMPAIGN_ASSETS,
  CAMPAIGN_NAME,
} from '../data/campaignData';
import type {
  CertificateConfig,
  CertificateRenderOptions,
  ContributionRecord,
} from '../types/campaign';
import {
  DEFAULT_CERTIFICATE_STYLE,
  formatVnd,
} from '../utils/campaignLogic';
import {
  downloadCertificatePng,
  getCertificateFontFamily,
} from '../utils/certificateCanvas';

interface CertificateModalProps {
  contribution: ContributionRecord | null;
  certificateConfig: CertificateConfig;
  onClose: () => void;
}

export function CertificateModal({
  contribution,
  certificateConfig,
  onClose,
}: CertificateModalProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [customName, setCustomName] = useState('');

  useEffect(() => {
    if (!contribution) return;
    setCustomName(contribution.donorName);
  }, [contribution]);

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

  if (!contribution) return null;

  const today = new Date();
  const displayDonorName = customName.trim() || contribution.donorName.trim() || 'Nhà hảo tâm';

  const { nameFontStack, nameFontWeight, metaFontStack, baseNameCqw } =
    getCertificateFontFamily();
  const goldInk = '#A37633';

  // Match exact auto-fit curve from certificateCanvas.ts (in cqw where 100cqw = certificate width)
  const nameCharLen = displayDonorName.length;
  const lengthScale =
    nameCharLen > 28
      ? 0.68
      : nameCharLen > 22
        ? 0.78
        : nameCharLen > 17
          ? 0.88
          : 1;
  const nameFontCqw = Math.max(2.5, Math.min(9.4, baseNameCqw * lengthScale));

  const goldStrokeRule: CSSProperties = {
    WebkitTextStroke: `0.06cqw ${goldInk}`,
  };

  const nameBoxStyle: CSSProperties = {
    left: '16%',
    right: '13.2%',
    top: '47.6%',
    transform: 'translateY(-50%)',
    justifyContent: 'center',
    textAlign: 'center',
  };

  const renderOptions: CertificateRenderOptions = {
    overrideName: displayDonorName,
    style: DEFAULT_CERTIFICATE_STYLE,
  };

  const handleResetAll = () => {
    setCustomName(contribution.donorName);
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="certificate-modal-title"
      className="fixed inset-0 z-50 bg-[#0D1912]/74 flex items-center justify-center p-2 sm:p-3.5"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-[min(96vw,1260px)] 2xl:max-w-[1440px] w-full max-h-[95vh] overflow-y-auto border border-[#DDE4DB] p-3.5 sm:p-5 space-y-3 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#EDF1EC] pb-2.5">
          <div>
            <h2
              id="certificate-modal-title"
              className="font-display text-lg sm:text-xl font-semibold text-[#15221B]"
            >
              Giấy Chứng Nhận Nhà Hảo Tâm — {CAMPAIGN_NAME}
            </h2>
            <p className="text-xs text-[#4B5D52] mt-0.5">
              Mẫu chuẩn {CAMPAIGN_NAME} 2026 (2400×1697px · A4 ngang) · Chỉ hiển thị họ và tên người đóng góp.
            </p>
          </div>
          <button
            type="button"
            aria-label="Đóng chứng nhận"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#4B5D52] hover:bg-[#F1F4F0] hover:text-[#15221B] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main Split Layout: Crisp Native-DPI Certificate Preview + Calibration / Library Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-3.5 lg:gap-4 items-start">
          {/* Left: A4 Landscape Certificate Sheet using @container cqw (ZERO transform blur!) */}
          <div className="space-y-2">
            <div
              data-testid="charity-certificate-sheet"
              style={{ containerType: 'inline-size' }}
              className="relative w-full aspect-[2400/1697] overflow-hidden rounded-xl shadow-md border border-[#D4DCD2] bg-white"
            >
              <img
                src={CAMPAIGN_ASSETS.certificateTemplate}
                alt={`Mẫu Giấy Chứng Nhận Nhà Hảo Tâm ${CAMPAIGN_NAME} 2026`}
                className="w-full h-full object-cover select-none pointer-events-none"
              />

              {/* Donor Full Name only in Antique Gold (class and MSV intentionally omitted) */}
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
                    color: goldInk,
                    lineHeight: 1.35,
                    ...goldStrokeRule,
                  }}
                  className="max-w-full whitespace-nowrap overflow-visible"
                >
                  {displayDonorName}
                </p>
              </div>

              {/* 4. Optional Admin-Uploaded Replacement Signature (built-in Bùi Thanh Ngọc signature is kept by default) */}
              {certificateConfig.signatureDataUrl && (
                <div className="absolute left-[52%] top-[78.5%] w-[22%] h-[8.8%] bg-white flex items-center justify-center pointer-events-none">
                  <img
                    data-testid="certificate-signature-img"
                    src={certificateConfig.signatureDataUrl}
                    alt="Chữ ký Ban Tổ Chức"
                    className="max-h-full max-w-[90%] object-contain"
                  />
                </div>
              )}

              {/* 5. Crisp verification & contribution value centered cleanly on the bottom meadow strip */}
              <div className="absolute left-[51.4%] top-[95.7%] -translate-x-1/2 -translate-y-1/2 text-center pointer-events-none">
                <p
                  style={{
                    fontFamily: metaFontStack,
                    fontSize: '1.16cqw',
                  }}
                  className="font-bold text-[#1F3D13] tracking-tight whitespace-nowrap"
                >
                  Giá trị đóng góp:{' '}
                  <span className="font-mono font-bold text-[#142D0A] tabular-nums">
                    {formatVnd(contribution.amount)}
                  </span>{' '}
                  · Mã đối chiếu:{' '}
                  <span
                    data-testid="certificate-pickup-code"
                    className="font-mono font-bold text-[#142D0A]"
                  >
                    {contribution.pickupCode}
                  </span>
                </p>
              </div>
            </div>

            <p className="text-[11px] text-[#5E7065] text-center sm:text-left">
              Bản xem trước hiển thị đúng tỉ lệ nét chữ xuất ra tệp PNG 2400×1697px (khổ A4 ngang).
            </p>
          </div>

          {/* Right: Donor Name Panel (student library removed to protect user privacy) */}
          <aside className="rounded-xl border border-[#DCE5DC] bg-[#F8FAF7] p-4 space-y-3">
            <div className="space-y-2.5">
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
                  className="w-full px-3 py-2 text-xs font-semibold bg-white border border-[#CFDAD0] rounded-lg text-[#15221B] focus:outline-none focus:border-[#0F6A4A]"
                />
              </div>
            </div>

            <p className="text-[11px] leading-relaxed text-[#4B5D52] bg-white border border-[#E3EBE3] rounded-lg px-3 py-2.5">
              Chứng nhận chỉ hiển thị <strong>duy nhất họ và tên</strong> theo kiểu chữ ký vàng gốc căn giữa (không hiển thị tên lớp và mã sinh viên).
            </p>

            <div className="pt-0.5 flex justify-end">
              <button
                type="button"
                data-testid="cert-reset-info-btn"
                onClick={handleResetAll}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4B5D52] hover:text-[#0F6A4A] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Khôi phục thông tin gốc
              </button>
            </div>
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
