import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Award, Check, Copy, Download, Info, Minus, Plus, QrCode, X } from 'lucide-react';
import {
  BANK_TRANSFER_INFO,
  CAMPAIGN_LOCATION,
  CAMPAIGN_NAME,
  PICKUP_CODE_PREFIX,
} from '../data/campaignData';
import type {
  CartItem,
  ContributionRecord,
  ContributionType,
  PaymentMethod,
  PaymentQrConfig,
  StudentRecord,
} from '../types/campaign';
import {
  calculateCartItemPricing,
  calculateCartTotals,
  calculateMealsFromAmount,
  CERTIFICATE_THRESHOLD_VND,
  formatVnd,
  generatePickupCode,
  getAmountRemainingForCertificate,
  isEligibleForCertificate,
  MIN_CONTRIBUTION_VND,
  normalizeStudentId,
  validateCheckoutInput,
} from '../utils/campaignLogic';

interface CheckoutDrawerProps {
  isOpen: boolean;
  initialMode: ContributionType;
  initialDirectAmount: number;
  cart: CartItem[];
  students: StudentRecord[];
  paymentQrConfig: PaymentQrConfig;
  onClose: () => void;
  onUpdateCartQuantity: (productId: string, delta: number) => void;
  onSubmitContribution: (payload: {
    donorName: string;
    studentId: string;
    className: string;
    amount: number;
    type: ContributionType;
    itemsSummary: string;
    pickupCode: string;
    paymentMethod: PaymentMethod;
    message: string;
  }) => Promise<ContributionRecord>;
}

const DIRECT_PRESETS = [30_000, 50_000, 100_000, 200_000];

function buildQrMatrix(seedText: string): boolean[][] {
  const size = 25;
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i += 1) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const matrix: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const drawFinder = (ox: number, oy: number) => {
    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < 7; c += 1) {
        const border = r === 0 || r === 6 || c === 0 || c === 6;
        const center = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        matrix[oy + r][ox + c] = border || center;
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(size - 7, 0);
  drawFinder(0, size - 7);

  let state = hash >>> 0;
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= size - 8;
      const inBottomLeft = r >= size - 8 && c < 8;
      if (inTopLeft || inTopRight || inBottomLeft) continue;
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      matrix[r][c] = (state & 3) === 0 || (state & 5) === 1;
    }
  }
  return matrix;
}

function PaymentQrMatrix({ seedText }: { seedText: string }) {
  const { size, pathD } = useMemo(() => {
    const cells = buildQrMatrix(seedText);
    const parts: string[] = [];
    for (let r = 0; r < cells.length; r += 1) {
      for (let c = 0; c < cells[r].length; c += 1) {
        if (cells[r][c]) {
          parts.push(`M${c} ${r}h1v1h-1z`);
        }
      }
    }
    return { size: cells.length, pathD: parts.join('') };
  }, [seedText]);

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="w-36 h-36 shrink-0 bg-white p-2.5 rounded-xl border border-[#D4DCD2] shadow-2xs"
      role="img"
      aria-label={`Mã QR thanh toán cho mã giao dịch ${seedText}`}
    >
      <path d={pathD} fill="#0F241A" />
    </svg>
  );
}

async function exportPaymentQrPng(options: {
  customQrDataUrl: string;
  paymentMethod: PaymentMethod;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  pickupCode: string;
  amount: number;
}): Promise<void> {
  const canvas = document.createElement('canvas');
  canvas.width = 760;
  canvas.height = 980;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Clean cream-white card background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Top emerald accent header
  ctx.fillStyle = '#0F6A4A';
  ctx.fillRect(0, 0, canvas.width, 130);

  ctx.fillStyle = '#FEF3C7';
  ctx.font = '600 20px "Nunito", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CHIẾN DỊCH THIỆN NGUYỆN KHOA KINH TẾ — APD', canvas.width / 2, 50);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 34px "Lora", Georgia, serif';
  ctx.fillText(CAMPAIGN_NAME.toUpperCase(), canvas.width / 2, 98);

  // QR Container Frame
  const qrBoxX = 140;
  const qrBoxY = 170;
  const qrBoxSize = 480;
  ctx.fillStyle = '#F9FAF8';
  ctx.strokeStyle = '#CBE4D6';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 24);
  ctx.fill();
  ctx.stroke();

  if (options.paymentMethod === 'vietqr' && options.customQrDataUrl) {
    await new Promise<void>((resolve) => {
      const img = new Image();
      img.onload = () => {
        const pad = 22;
        const maxW = qrBoxSize - pad * 2;
        const maxH = qrBoxSize - pad * 2;
        const scale = Math.min(maxW / img.width, maxH / img.height);
        const drawW = img.width * scale;
        const drawH = img.height * scale;
        const drawX = qrBoxX + (qrBoxSize - drawW) / 2;
        const drawY = qrBoxY + (qrBoxSize - drawH) / 2;
        ctx.drawImage(img, drawX, drawY, drawW, drawH);
        resolve();
      };
      img.onerror = () => resolve();
      img.src = options.customQrDataUrl;
    });
  } else {
    const seed = `${options.paymentMethod}-${options.accountNumber}-${options.pickupCode}-${options.amount}`;
    const matrix = buildQrMatrix(seed);
    const pad = 42;
    const cellSize = (qrBoxSize - pad * 2) / matrix.length;
    ctx.fillStyle = '#0F241A';
    for (let r = 0; r < matrix.length; r += 1) {
      for (let c = 0; c < matrix[r].length; c += 1) {
        if (matrix[r][c]) {
          ctx.fillRect(
            qrBoxX + pad + c * cellSize,
            qrBoxY + pad + r * cellSize,
            Math.ceil(cellSize),
            Math.ceil(cellSize),
          );
        }
      }
    }
  }

  // Payment details below QR
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0F6A4A';
  ctx.font = '700 32px "JetBrains Mono", monospace';
  ctx.fillText(formatVnd(options.amount), canvas.width / 2, 706);

  ctx.fillStyle = '#15221B';
  ctx.font = '700 22px "Nunito", sans-serif';
  const methodLabel =
    options.paymentMethod === 'vietqr'
      ? options.bankName
      : options.paymentMethod === 'momo'
        ? `Ví MoMo: ${BANK_TRANSFER_INFO.momoPhone}`
        : `VNPay QR: ${BANK_TRANSFER_INFO.vnpayMerchant}`;
  ctx.fillText(methodLabel, canvas.width / 2, 756);

  if (options.paymentMethod === 'vietqr') {
    ctx.fillStyle = '#37463D';
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText(`STK: ${options.accountNumber}`, canvas.width / 2, 794);
    ctx.font = '600 20px "Nunito", sans-serif';
    ctx.fillText(`Chủ TK: ${options.accountHolder}`, canvas.width / 2, 828);
  }

  // Transfer reference box
  ctx.fillStyle = '#EDF5F0';
  ctx.beginPath();
  ctx.roundRect(120, 862, 520, 74, 14);
  ctx.fill();

  ctx.fillStyle = '#4B5D52';
  ctx.font = '600 16px "Nunito", sans-serif';
  ctx.fillText('NỘI DUNG CHUYỂN KHOẢN / MÃ ĐỐI CHIẾU', canvas.width / 2, 890);

  ctx.fillStyle = '#0F6A4A';
  ctx.font = '700 26px "JetBrains Mono", monospace';
  ctx.fillText(options.pickupCode, canvas.width / 2, 922);

  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `QR-Dong-Trao-Yeu-Thuong-${options.pickupCode}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function CheckoutDrawer({
  isOpen,
  initialMode,
  initialDirectAmount,
  cart,
  students,
  paymentQrConfig,
  onClose,
  onUpdateCartQuantity,
  onSubmitContribution,
}: CheckoutDrawerProps) {
  const [mode, setMode] = useState<ContributionType>(initialMode);
  const [directAmount, setDirectAmount] = useState<number>(initialDirectAmount || 60_000);
  const [studentId, setStudentId] = useState('');
  const [donorName, setDonorName] = useState('');
  const [className, setClassName] = useState('');
  const [message, setMessage] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('vietqr');
  const [pickupCode, setPickupCode] = useState(() => generatePickupCode(PICKUP_CODE_PREFIX));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [autoMatchedStudent, setAutoMatchedStudent] = useState<StudentRecord | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [downloadingQr, setDownloadingQr] = useState(false);
  const [qrDownloadSuccess, setQrDownloadSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      if (initialDirectAmount >= MIN_CONTRIBUTION_VND) {
        setDirectAmount(initialDirectAmount);
      }
      setPickupCode(generatePickupCode(PICKUP_CODE_PREFIX));
      setErrors({});
      setQrDownloadSuccess(false);
    }
  }, [isOpen, initialMode, initialDirectAmount]);

  const cartPricing = useMemo(() => calculateCartTotals(cart), [cart]);

  const effectiveAmount = mode === 'preorder' ? cartPricing.subtotal : directAmount;
  const qualifiesForCertificate = isEligibleForCertificate(effectiveAmount);
  const missingForCertificate = getAmountRemainingForCertificate(effectiveAmount);
  const certificateProgressPct = Math.min(
    100,
    Math.round((Math.max(0, effectiveAmount) / CERTIFICATE_THRESHOLD_VND) * 100),
  );

  const itemsSummary = useMemo(() => {
    if (mode === 'donation') {
      return `Ủng hộ trực tiếp quỹ Đông trao yêu thương (${calculateMealsFromAmount(effectiveAmount)} suất cơm)`;
    }
    if (cart.length === 0) return '';
    return `Mua hàng tại gian hàng · ${cart.map((item) => `${item.quantity}× ${item.product.name}`).join(', ')}`;
  }, [mode, cart, effectiveAmount]);

  const handleStudentIdChange = (rawVal: string) => {
    setStudentId(rawVal);
    const normalized = normalizeStudentId(rawVal);
    if (normalized.length >= 3) {
      const match = students.find((s) => normalizeStudentId(s.studentId) === normalized) || null;
      setAutoMatchedStudent(match);
      if (match) {
        setDonorName(match.fullName);
        setClassName(match.faculty || match.className);
      }
    } else {
      setAutoMatchedStudent(null);
    }
  };

  const handleCopy = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(label);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Ignore clipboard failures in restricted frames
    }
  };

  const handleDownloadQr = async () => {
    setDownloadingQr(true);
    try {
      await exportPaymentQrPng({
        customQrDataUrl: paymentQrConfig.qrImageDataUrl,
        paymentMethod,
        bankName: paymentQrConfig.bankName || BANK_TRANSFER_INFO.bankName,
        accountNumber: paymentQrConfig.accountNumber || BANK_TRANSFER_INFO.accountNumber,
        accountHolder: paymentQrConfig.accountHolder || BANK_TRANSFER_INFO.accountHolder,
        pickupCode,
        amount: effectiveAmount,
      });
      setQrDownloadSuccess(true);
      window.setTimeout(() => setQrDownloadSuccess(false), 2600);
    } finally {
      setDownloadingQr(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateCheckoutInput({
      donorName,
      studentId,
      className,
      amount: effectiveAmount,
      message,
    });

    if (mode === 'preorder' && cart.length === 0) {
      validation.valid = false;
      validation.errors.amount =
        'Giỏ đặt trước đang trống. Hãy chọn ít nhất 1 món tại gian hàng hoặc chuyển sang Ủng hộ trực tiếp.';
    }

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      await onSubmitContribution({
        donorName: donorName.trim(),
        studentId: normalizeStudentId(studentId),
        className: className.trim(),
        amount: effectiveAmount,
        type: mode,
        itemsSummary,
        pickupCode,
        paymentMethod,
        message: message.trim(),
      });
      setStudentId('');
      setDonorName('');
      setClassName('');
      setMessage('');
      setAutoMatchedStudent(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="checkout-drawer-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-[#0D1912]/68 flex justify-end"
          onClick={onClose}
        >
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-xl bg-white h-full flex flex-col border-l border-[#E2E7E0] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-[#E2E7E0] flex items-center justify-between gap-4 shrink-0 bg-white">
              <div>
                <h2 id="checkout-drawer-title" className="font-display text-2xl font-bold text-[#15221B]">
                  Thanh toán & Đối chiếu đơn hàng
                </h2>
                <p className="text-xs text-[#4B5D52] mt-0.5">
                  Nhận đồ tại {CAMPAIGN_LOCATION} bằng mã đối chiếu ngẫu nhiên
                </p>
              </div>
              <button
                type="button"
                aria-label="Đóng cửa sổ thanh toán"
                onClick={onClose}
                className="p-2 rounded-lg text-[#4B5D52] hover:bg-[#F1F4F0] hover:text-[#15221B] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col flex-1 min-h-0">
              <div className="p-6 space-y-5 overflow-y-auto flex-1">
                {/* Mode Switch */}
                <div
                  role="tablist"
                  aria-label="Hình thức đóng góp"
                  className="grid grid-cols-2 gap-1 p-1 bg-[#EDF2ED] rounded-lg"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'preorder'}
                    onClick={() => {
                      setMode('preorder');
                      setErrors({});
                    }}
                    className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      mode === 'preorder'
                        ? 'bg-white text-[#15221B] shadow-xs'
                        : 'text-[#4B5D52] hover:text-[#15221B]'
                    }`}
                  >
                    Đặt món gian hàng ({cart.reduce((s, i) => s + i.quantity, 0)})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'donation'}
                    onClick={() => {
                      setMode('donation');
                      setErrors({});
                    }}
                    className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      mode === 'donation'
                        ? 'bg-white text-[#15221B] shadow-xs'
                        : 'text-[#4B5D52] hover:text-[#15221B]'
                    }`}
                  >
                    Ủng hộ trực tiếp
                  </button>
                </div>

                {/* Order Items OR Direct Amount Selector */}
                {mode === 'preorder' ? (
                  <div className="space-y-3">
                    {cart.length === 0 ? (
                      <div className="p-5 bg-[#F9FAF8] border border-[#E2E7E0] rounded-xl text-center space-y-2">
                        <p className="text-sm font-medium text-[#15221B]">
                          Chưa có món nào trong giỏ đặt trước
                        </p>
                        <p className="text-xs text-[#4B5D52]">
                          Chọn đồ ăn vặt, đồ uống hoặc quà tặng ở Menu gian hàng, hoặc chuyển sang tab Ủng hộ trực tiếp.
                        </p>
                      </div>
                    ) : (
                      <div className="divide-y divide-[#EDF2ED] border border-[#E2E7E0] rounded-xl overflow-hidden">
                        {cart.map((item) => {
                          const pricing = calculateCartItemPricing(item.product, item.quantity);
                          return (
                            <div
                              key={item.product.id}
                              data-testid={`cart-item-row-${item.product.id}`}
                              className="p-3.5 bg-[#F9FAF8] flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-[#15221B] truncate">
                                  {item.product.name}
                                </p>
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                                  <span
                                    data-testid={`cart-item-total-${item.product.id}`}
                                    className="text-xs font-mono font-bold text-[#0F6A4A] tabular-nums"
                                  >
                                    {formatVnd(pricing.effectiveTotal)}
                                  </span>
                                  {pricing.savings > 0 ? (
                                    <>
                                      <span className="text-[11px] font-mono text-[#7A8A80] line-through tabular-nums">
                                        {formatVnd(pricing.regularTotal)}
                                      </span>
                                      <span className="text-[11px] font-semibold text-[#B45309] bg-[#FEF3C7] px-1.5 py-0.5 rounded">
                                        Combo 2 gói ({pricing.pairComboCount}×{formatVnd(pricing.pairComboPrice || 0)}
                                        {pricing.remainderCount > 0
                                          ? ` + ${pricing.remainderCount}×${formatVnd(pricing.unitPrice)}`
                                          : ''}
                                        )
                                      </span>
                                    </>
                                  ) : (
                                    <span className="text-xs font-mono text-[#5E7065] tabular-nums">
                                      ({formatVnd(pricing.unitPrice)} × {item.quantity})
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  aria-label={`Giảm ${item.product.name}`}
                                  onClick={() => onUpdateCartQuantity(item.product.id, -1)}
                                  className="w-7 h-7 flex items-center justify-center rounded border border-[#D4DCD2] bg-white text-[#15221B] hover:bg-[#F1F4F0] cursor-pointer"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <span className="w-6 text-center font-mono text-xs font-semibold tabular-nums">
                                  {item.quantity}
                                </span>
                                <button
                                  type="button"
                                  aria-label={`Tăng ${item.product.name}`}
                                  onClick={() => onUpdateCartQuantity(item.product.id, 1)}
                                  className="w-7 h-7 flex items-center justify-center rounded border border-[#D4DCD2] bg-white text-[#15221B] hover:bg-[#F1F4F0] cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-xs font-semibold text-[#15221B]">Chọn mức ủng hộ (VND)</p>
                    <div className="grid grid-cols-4 gap-2">
                      {DIRECT_PRESETS.map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setDirectAmount(amt)}
                          className={`py-2 text-xs font-mono font-semibold rounded-lg border transition-colors cursor-pointer tabular-nums ${
                            directAmount === amt
                              ? 'bg-[#0F6A4A] text-white border-[#0F6A4A]'
                              : 'bg-white text-[#15221B] border-[#D4DCD2] hover:border-[#0F6A4A]'
                          }`}
                        >
                          {(amt / 1000).toLocaleString('vi-VN')}k
                        </button>
                      ))}
                    </div>
                    <div>
                      <label htmlFor="custom-amount-input" className="block text-xs text-[#4B5D52] mb-1">
                        Hoặc nhập số tiền tùy chọn (tối thiểu 1.000 đ)
                      </label>
                      <input
                        id="custom-amount-input"
                        type="number"
                        min={MIN_CONTRIBUTION_VND}
                        step={1000}
                        value={directAmount}
                        onChange={(e) => setDirectAmount(Number(e.target.value))}
                        className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-[#D4DCD2] rounded-lg focus:outline-none focus:border-[#0F6A4A] tabular-nums"
                      />
                    </div>
                  </div>
                )}

                {/* Smart 50,000 VND Certificate Progress Bar & Guidance */}
                <div
                  data-testid="certificate-eligibility-banner"
                  className={`rounded-xl px-4 py-3.5 border text-xs space-y-2.5 ${
                    qualifiesForCertificate
                      ? 'bg-[#EDF5F0] border-[#B7DEC9] text-[#0F5239]'
                      : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {qualifiesForCertificate ? (
                      <Award className="w-4 h-4 text-[#0F6A4A] shrink-0 mt-0.5" />
                    ) : (
                      <Info className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
                    )}
                    <div className="flex-1 space-y-0.5">
                      {qualifiesForCertificate ? (
                        <p className="font-bold text-xs sm:text-[13px] leading-snug">
                          Chúc mừng! Đơn hàng của bạn đã đủ điều kiện nhận Giấy Chứng Nhận
                        </p>
                      ) : (
                        <p className="font-bold text-xs sm:text-[13px] leading-snug">
                          Mua thêm {formatVnd(missingForCertificate)} nữa để nhận Giấy Chứng Nhận Nhà Hảo Tâm
                        </p>
                      )}
                      <p className="opacity-90 text-[11px]">
                        {qualifiesForCertificate
                          ? 'Đơn từ 50.000 đ trở lên nhận ngay Giấy Chứng Nhận Nhà Hảo Tâm bản ngang sau khi xác nhận.'
                          : 'Áp dụng cho đơn từ 50.000 đ trở lên. Đơn hiện tại vẫn nhận đầy đủ mã đối chiếu nhận hàng.'}
                      </p>
                    </div>
                  </div>

                  {/* Animated Smart Progress Bar */}
                  <div className="space-y-1">
                    <div
                      role="progressbar"
                      aria-label="Tiến độ đạt mốc Giấy Chứng Nhận 50.000 đ"
                      aria-valuenow={Math.min(effectiveAmount, CERTIFICATE_THRESHOLD_VND)}
                      aria-valuemin={0}
                      aria-valuemax={CERTIFICATE_THRESHOLD_VND}
                      className={`h-2 w-full rounded-full overflow-hidden ${
                        qualifiesForCertificate ? 'bg-[#CBE4D6]' : 'bg-[#FDE68A]/70'
                      }`}
                    >
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          qualifiesForCertificate ? 'bg-[#0F6A4A]' : 'bg-[#D97706]'
                        }`}
                        style={{ width: `${certificateProgressPct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums opacity-85">
                      <span>{formatVnd(effectiveAmount)}</span>
                      <span>Mốc chứng nhận: {formatVnd(CERTIFICATE_THRESHOLD_VND)} ({certificateProgressPct}%)</span>
                    </div>
                  </div>
                </div>

                {errors.amount && (
                  <p role="alert" className="text-xs font-medium text-[#B91C1C]">
                    {errors.amount}
                  </p>
                )}

                {/* Supporter Info */}
                <div className="space-y-4 pt-2 border-t border-[#E2E7E0]">
                  <h3 className="text-sm font-semibold text-[#15221B]">
                    Thông tin người đóng góp
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="checkout-mssv" className="block text-xs font-medium text-[#4B5D52] mb-1">
                        Mã số sinh viên (MSV)
                      </label>
                      <input
                        id="checkout-mssv"
                        type="text"
                        value={studentId}
                        onChange={(e) => handleStudentIdChange(e.target.value)}
                        placeholder="VD: 71731011001"
                        className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-[#D4DCD2] rounded-lg focus:outline-none focus:border-[#0F6A4A]"
                      />
                      {autoMatchedStudent && (
                        <p className="text-xs text-[#0F6A4A] mt-1">
                          Đã tự điền theo danh bạ: {autoMatchedStudent.fullName}
                        </p>
                      )}
                      {errors.studentId && (
                        <p role="alert" className="text-xs text-[#B91C1C] mt-1">
                          {errors.studentId}
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="checkout-class" className="block text-xs font-medium text-[#4B5D52] mb-1">
                        Khoa / Viện / Lớp
                      </label>
                      <input
                        id="checkout-class"
                        type="text"
                        value={className}
                        onChange={(e) => setClassName(e.target.value)}
                        placeholder="VD: Khoa Kinh tế"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D4DCD2] rounded-lg focus:outline-none focus:border-[#0F6A4A]"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="checkout-name" className="block text-xs font-medium text-[#4B5D52] mb-1">
                      Họ và tên đầy đủ *
                    </label>
                    <input
                      id="checkout-name"
                      type="text"
                      required
                      value={donorName}
                      onChange={(e) => setDonorName(e.target.value)}
                      placeholder="Nhập họ và tên đầy đủ của bạn"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D4DCD2] rounded-lg focus:outline-none focus:border-[#0F6A4A]"
                    />
                    {errors.donorName && (
                      <p role="alert" className="text-xs text-[#B91C1C] mt-1">
                        {errors.donorName}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="checkout-message" className="block text-xs font-medium text-[#4B5D52] mb-1">
                      Lời nhắn gửi chiến dịch (tùy chọn)
                    </label>
                    <input
                      id="checkout-message"
                      type="text"
                      maxLength={240}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="VD: Chúc Đông trao yêu thương 2026 thật nhiều yêu thương!"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D4DCD2] rounded-lg focus:outline-none focus:border-[#0F6A4A]"
                    />
                    {errors.message && (
                      <p role="alert" className="text-xs text-[#B91C1C] mt-1">
                        {errors.message}
                      </p>
                    )}
                  </div>
                </div>

                {/* Online Payment Gateway with Downloadable QR Code */}
                <div className="space-y-4 pt-2 border-t border-[#E2E7E0]">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[#15221B] inline-flex items-center gap-1.5">
                      <QrCode className="w-4 h-4 text-[#0F6A4A]" />
                      Cổng thanh toán & Mã QR
                    </h3>
                    <span className="font-mono text-sm font-semibold text-[#0F6A4A] tabular-nums">
                      {formatVnd(effectiveAmount)}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'vietqr', label: 'VietQR Ngân hàng' },
                        { id: 'momo', label: 'Ví MoMo' },
                        { id: 'vnpay', label: 'VNPay QR' },
                      ] as const
                    ).map((gw) => (
                      <button
                        key={gw.id}
                        type="button"
                        onClick={() => setPaymentMethod(gw.id)}
                        className={`py-2 px-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                          paymentMethod === gw.id
                            ? 'bg-[#EDF5F0] text-[#0F6A4A] border-[#0F6A4A]'
                            : 'bg-white text-[#4B5D52] border-[#D4DCD2] hover:border-[#0F6A4A]'
                        }`}
                      >
                        {gw.label}
                      </button>
                    ))}
                  </div>

                  <div className="p-4 bg-[#F9FAF8] border border-[#E2E7E0] rounded-xl flex flex-col sm:flex-row items-center sm:items-start gap-4">
                    <div className="flex flex-col items-center gap-2 shrink-0">
                      {paymentMethod === 'vietqr' && paymentQrConfig.qrImageDataUrl ? (
                        <img
                          data-testid="checkout-custom-qr-img"
                          src={paymentQrConfig.qrImageDataUrl}
                          alt="Mã QR chuyển khoản chính thức chiến dịch Đông trao yêu thương"
                          className="w-36 h-36 rounded-xl border border-[#D4DCD2] bg-white p-1.5 object-contain shadow-2xs"
                        />
                      ) : (
                        <PaymentQrMatrix
                          seedText={`${paymentMethod}-${paymentQrConfig.accountNumber}-${pickupCode}-${effectiveAmount}`}
                        />
                      )}

                      <button
                        type="button"
                        data-testid="download-qr-btn"
                        data-downloaded={qrDownloadSuccess ? 'true' : 'false'}
                        disabled={downloadingQr}
                        onClick={() => void handleDownloadQr()}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F6A4A] bg-white border border-[#B7DEC9] rounded-lg hover:bg-[#EDF5F0] active:scale-[0.97] transition-all cursor-pointer"
                      >
                        {qrDownloadSuccess ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            Đã tải mã QR
                          </>
                        ) : (
                          <>
                            <Download className="w-3.5 h-3.5" />
                            {downloadingQr ? 'Đang xuất...' : 'Tải mã QR (PNG)'}
                          </>
                        )}
                      </button>
                    </div>

                    <div className="flex-1 space-y-2 text-xs w-full">
                      {paymentMethod === 'vietqr' && (
                        <>
                          <p className="text-[#4B5D52]">
                            Ngân hàng:{' '}
                            <strong className="text-[#15221B]">
                              {paymentQrConfig.bankName || BANK_TRANSFER_INFO.bankName}
                            </strong>
                          </p>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#4B5D52]">
                              Số TK:{' '}
                              <strong className="font-mono text-[#15221B]">
                                {paymentQrConfig.accountNumber || BANK_TRANSFER_INFO.accountNumber}
                              </strong>
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopy(
                                  'stk',
                                  (paymentQrConfig.accountNumber || BANK_TRANSFER_INFO.accountNumber).replace(
                                    /\s+/g,
                                    '',
                                  ),
                                )
                              }
                              className="inline-flex items-center gap-1 text-[#0F6A4A] font-semibold cursor-pointer"
                            >
                              {copiedField === 'stk' ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                              {copiedField === 'stk' ? 'Đã chép' : 'Sao chép'}
                            </button>
                          </div>
                          <p className="text-[#4B5D52]">
                            Chủ TK:{' '}
                            <strong className="text-[#15221B]">
                              {paymentQrConfig.accountHolder || BANK_TRANSFER_INFO.accountHolder}
                            </strong>
                          </p>
                        </>
                      )}
                      {paymentMethod === 'momo' && (
                        <>
                          <p className="text-[#4B5D52]">
                            Ví MoMo chiến dịch:{' '}
                            <strong className="font-mono text-[#15221B]">
                              {BANK_TRANSFER_INFO.momoPhone}
                            </strong>
                          </p>
                          <p className="text-[#4B5D52]">
                            Quét mã hoặc nhấn “Tải mã QR (PNG)” để mở bằng ứng dụng MoMo.
                          </p>
                        </>
                      )}
                      {paymentMethod === 'vnpay' && (
                        <>
                          <p className="text-[#4B5D52]">
                            Cổng VNPay QR:{' '}
                            <strong className="font-mono text-[#15221B]">
                              {BANK_TRANSFER_INFO.vnpayMerchant}
                            </strong>
                          </p>
                          <p className="text-[#4B5D52]">
                            Hỗ trợ hơn 40 ngân hàng nội địa qua ứng dụng Mobile Banking.
                          </p>
                        </>
                      )}

                      <div className="pt-2 border-t border-[#E2E7E0] flex items-center justify-between gap-2">
                        <div>
                          <p className="text-[11px] text-[#5E7065]">Nội dung CK / Mã đối chiếu ngẫu nhiên</p>
                          <p
                            data-testid="checkout-pickup-code"
                            className="font-mono text-sm font-bold text-[#0F6A4A]"
                          >
                            {pickupCode}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleCopy('code', pickupCode)}
                          className="inline-flex items-center gap-1 text-[#0F6A4A] font-semibold cursor-pointer"
                        >
                          {copiedField === 'code' ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {copiedField === 'code' ? 'Đã chép' : 'Chép mã'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Sticky Submit Footer */}
              <div className="px-6 py-4 bg-white border-t border-[#E2E7E0] space-y-2 shrink-0">
                {mode === 'preorder' && cartPricing.totalSavings > 0 && (
                  <div className="flex items-center justify-between text-xs text-[#0F6A4A] font-semibold">
                    <span>Đã tự động giảm ưu đãi combo 2 gói</span>
                    <span className="font-mono tabular-nums">-{formatVnd(cartPricing.totalSavings)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#4B5D52]">Tổng đóng góp</span>
                  <span
                    data-testid="checkout-total-amount"
                    className="font-mono font-bold text-[#15221B] tabular-nums"
                  >
                    {formatVnd(effectiveAmount)}
                  </span>
                </div>
                <motion.button
                  type="submit"
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.98 }}
                  disabled={submitting}
                  className="w-full py-3 px-5 text-sm font-semibold text-white bg-[#0F6A4A] rounded-lg hover:bg-[#0B5339] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {submitting
                    ? 'Đang xác nhận giao dịch...'
                    : qualifiesForCertificate
                      ? 'Xác nhận đã thanh toán & Nhận Giấy Chứng Nhận'
                      : 'Xác nhận đã thanh toán & Nhận mã đối chiếu'}
                </motion.button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
