import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  CAMPAIGN_GOAL_VND,
  MEAL_COST_VND,
  PICKUP_CODE_PREFIX,
} from '../data/campaignData';
import type {
  AdminUserRecord,
  CampaignProduct,
  CampaignStats,
  CartItem,
  CartItemPricing,
  CartPricingSummary,
  CertificateFontPreset,
  CertificateStyleOptions,
  CertificateTextAlign,
  ContributionRecord,
  DirectBuyerImportResult,
  DirectBuyerPaymentChannel,
  DirectBuyerSkippedRow,
  LeaderboardEntry,
  LookupResult,
  MenuAdminState,
  ParsedDirectBuyerRow,
  StudentCertificateLookupResult,
  StudentRecord,
} from '../types/campaign';

const STUDENT_ID_REGEX = /^[A-Za-z0-9_-]*$/;
const VALID_PICKUP_REGEX = /^[A-Z0-9-]+$/;
const VALID_EMAIL_REGEX = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;

export const MIN_CONTRIBUTION_VND = 1_000;
export const CERTIFICATE_THRESHOLD_VND = 50_000;

export function isEligibleForCertificate(amount: number): boolean {
  return Number.isFinite(amount) && amount >= CERTIFICATE_THRESHOLD_VND;
}

export function getAmountRemainingForCertificate(amount: number): number {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return Math.max(0, CERTIFICATE_THRESHOLD_VND - safe);
}

export function calculateCartItemPricing(
  product: CampaignProduct,
  quantity: number,
): CartItemPricing {
  const safeQty = Number.isFinite(quantity) && quantity > 0 ? Math.floor(quantity) : 0;
  const unitPrice = Number.isFinite(product.price) && product.price > 0 ? Math.round(product.price) : 0;
  const regularTotal = unitPrice * safeQty;

  const hasValidPairCombo =
    typeof product.pairComboPrice === 'number' &&
    Number.isFinite(product.pairComboPrice) &&
    product.pairComboPrice > 0 &&
    product.pairComboPrice < unitPrice * 2;

  if (!hasValidPairCombo || safeQty < 2) {
    return {
      unitPrice,
      quantity: safeQty,
      regularTotal,
      effectiveTotal: regularTotal,
      savings: 0,
      pairComboCount: 0,
      remainderCount: safeQty,
      pairComboPrice: hasValidPairCombo ? Math.round(product.pairComboPrice!) : null,
    };
  }

  const pairComboPrice = Math.round(product.pairComboPrice!);
  const pairComboCount = Math.floor(safeQty / 2);
  const remainderCount = safeQty % 2;
  const effectiveTotal = pairComboCount * pairComboPrice + remainderCount * unitPrice;

  return {
    unitPrice,
    quantity: safeQty,
    regularTotal,
    effectiveTotal,
    savings: Math.max(0, regularTotal - effectiveTotal),
    pairComboCount,
    remainderCount,
    pairComboPrice,
  };
}

export function calculateCartTotals(cart: CartItem[]): CartPricingSummary {
  let subtotal = 0;
  let regularSubtotal = 0;
  let totalSavings = 0;
  let itemCount = 0;

  for (const item of cart) {
    const pricing = calculateCartItemPricing(item.product, item.quantity);
    subtotal += pricing.effectiveTotal;
    regularSubtotal += pricing.regularTotal;
    totalSavings += pricing.savings;
    itemCount += pricing.quantity;
  }

  return {
    subtotal,
    regularSubtotal,
    totalSavings,
    itemCount,
  };
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidAdminEmail(raw: string): boolean {
  const email = normalizeEmail(raw);
  return email.length >= 5 && email.length <= 120 && VALID_EMAIL_REGEX.test(email);
}

export function isEmailAuthorizedAdmin(
  email: string | null | undefined,
  emailVerified: boolean | undefined,
  delegatedAdmins: AdminUserRecord[],
): boolean {
  if (!email || !emailVerified) return false;
  const normalized = normalizeEmail(email);
  if (normalized === normalizeEmail(BOOTSTRAPPED_ADMIN_EMAIL)) return true;
  return delegatedAdmins.some((admin) => normalizeEmail(admin.email) === normalized);
}

export function canRevokeAdminEmail(targetEmail: string): boolean {
  return normalizeEmail(targetEmail) !== normalizeEmail(BOOTSTRAPPED_ADMIN_EMAIL);
}

export function formatVnd(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `${safe.toLocaleString('vi-VN')} đ`;
}

export function formatVietnameseDate(date: Date = new Date()): string {
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const day = safeDate.getDate();
  const month = safeDate.getMonth() + 1;
  const year = safeDate.getFullYear();
  return `Hà Nội, ngày ${day} tháng ${month} năm ${year}`;
}

export function calculateMealsFromAmount(amount: number): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return Math.max(1, Math.floor(amount / MEAL_COST_VND));
}

export function normalizeStudentId(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(/[^A-Z0-9_-]/g, '');
}

export function generatePickupCode(
  prefix = PICKUP_CODE_PREFIX,
  rng: () => number = Math.random,
): string {
  const cleanPrefix = prefix.toUpperCase().replace(/[^A-Z0-9]/g, '') || PICKUP_CODE_PREFIX;
  let digits = '';
  for (let i = 0; i < 6; i += 1) {
    digits += Math.floor(rng() * 10).toString();
  }
  const code = `${cleanPrefix}-${digits}`;
  return VALID_PICKUP_REGEX.test(code) ? code : `${PICKUP_CODE_PREFIX}-102938`;
}

export function applyMenuAdminState(
  baseProducts: CampaignProduct[],
  adminState: MenuAdminState,
): CampaignProduct[] {
  const updatedBase = baseProducts.map((product) => {
    const override = adminState.overrides[product.id];
    if (!override) return product;
    const safePrice =
      Number.isFinite(override.price) && override.price >= MIN_CONTRIBUTION_VND
        ? Math.round(override.price)
        : product.price;
    return {
      ...product,
      price: safePrice,
      inStock: typeof override.inStock === 'boolean' ? override.inStock : product.inStock,
      comboNote: override.comboNote !== undefined ? override.comboNote : product.comboNote,
    };
  });

  const existingIds = new Set(updatedBase.map((p) => p.id));
  const safeCustom = (adminState.customProducts || [])
    .filter((item) => item && item.id && !existingIds.has(item.id))
    .map((item) => {
      const override = adminState.overrides[item.id];
      if (!override) return item;
      const safePrice =
        Number.isFinite(override.price) && override.price >= MIN_CONTRIBUTION_VND
          ? Math.round(override.price)
          : item.price;
      return {
        ...item,
        price: safePrice,
        inStock: typeof override.inStock === 'boolean' ? override.inStock : item.inStock,
        comboNote: override.comboNote !== undefined ? override.comboNote : item.comboNote,
      };
    });

  return [...updatedBase, ...safeCustom];
}

export function pickRandomTrackIndex(
  total: number,
  excludeIndex?: number,
  rng: () => number = Math.random,
): number {
  if (total <= 1) return 0;
  let candidate = Math.floor(rng() * total);
  if (candidate >= total) candidate = total - 1;
  if (excludeIndex !== undefined && candidate === excludeIndex) {
    candidate = (candidate + 1) % total;
  }
  return candidate;
}

export function computeCampaignStats(
  contributions: ContributionRecord[],
  goalAmount: number = CAMPAIGN_GOAL_VND,
): CampaignStats {
  const raisedAmount = contributions.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const donorCount = contributions.length;
  const orderCount = contributions.filter((item) => item.type === 'preorder').length;
  const mealsCount = contributions.reduce(
    (sum, item) => sum + calculateMealsFromAmount(Number(item.amount) || 0),
    0,
  );
  const safeGoal = goalAmount > 0 ? goalAmount : CAMPAIGN_GOAL_VND;
  const percentComplete = Math.min(100, Math.round((raisedAmount / safeGoal) * 1000) / 10);

  return {
    raisedAmount,
    goalAmount: safeGoal,
    donorCount,
    mealsCount,
    orderCount,
    percentComplete,
  };
}

export function buildLeaderboard(
  contributions: ContributionRecord[],
  filter: 'all' | 'preorder' | 'donation' = 'all',
): LeaderboardEntry[] {
  const filtered =
    filter === 'all' ? contributions : contributions.filter((item) => item.type === filter);

  const grouped = new Map<string, LeaderboardEntry>();

  for (const item of filtered) {
    const normalizedId = normalizeStudentId(item.studentId || '');
    const key = normalizedId ? `mssv:${normalizedId}` : `name:${item.donorName.trim().toLowerCase()}`;
    const existing = grouped.get(key);

    if (!existing) {
      grouped.set(key, {
        key,
        rank: 0,
        donorName: item.donorName,
        studentId: normalizedId,
        className: item.className,
        totalAmount: item.amount,
        contributionCount: 1,
        mealsFunded: calculateMealsFromAmount(item.amount),
        latestMessage: item.message,
        latestContribution: item,
      });
    } else {
      const nextTotal = existing.totalAmount + item.amount;
      const isNewer = item.createdAtIso > existing.latestContribution.createdAtIso;
      grouped.set(key, {
        ...existing,
        totalAmount: nextTotal,
        contributionCount: existing.contributionCount + 1,
        mealsFunded: calculateMealsFromAmount(nextTotal),
        className: existing.className || item.className,
        latestMessage: isNewer && item.message ? item.message : existing.latestMessage,
        latestContribution: isNewer ? item : existing.latestContribution,
      });
    }
  }

  return Array.from(grouped.values())
    .sort((a, b) => b.totalAmount - a.totalAmount)
    .map((entry, idx) => ({
      ...entry,
      rank: idx + 1,
    }));
}

function splitDelimitedLine(line: string): string[] {
  const delimiter = line.includes('\t') ? '\t' : line.includes(';') && !line.includes(',') ? ';' : ',';
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseStudentDirectoryText(rawText: string): {
  records: StudentRecord[];
  skippedRows: number;
} {
  const cleaned = rawText.replace(/^\uFEFF/, '');
  const lines = cleaned
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const byId = new Map<string, StudentRecord>();
  let skippedRows = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const cols = splitDelimitedLine(lines[i]);
    if (cols.length < 2) {
      skippedRows += 1;
      continue;
    }

    const firstLower = cols[0].toLowerCase();
    const secondLower = cols[1].toLowerCase();
    if (
      i === 0 &&
      (firstLower.includes('mssv') ||
        firstLower.includes('msv') ||
        firstLower.includes('mã sinh viên') ||
        firstLower.includes('ma sinh vien') ||
        firstLower.includes('student') ||
        secondLower.includes('họ') ||
        secondLower.includes('ho ten') ||
        secondLower.includes('name'))
    ) {
      continue;
    }

    const studentId = normalizeStudentId(cols[0]);
    const fullName = cols[1].trim().slice(0, 100);
    const className = (cols[2] || '').trim().slice(0, 80);
    const faculty = (cols[3] || '').trim().slice(0, 100);

    if (studentId.length < 3 || studentId.length > 32 || fullName.length < 2) {
      skippedRows += 1;
      continue;
    }

    byId.set(studentId, {
      studentId,
      fullName,
      className,
      faculty,
      updatedAtIso: new Date().toISOString(),
    });
  }

  return {
    records: Array.from(byId.values()),
    skippedRows,
  };
}

export function lookupByStudentOrCode(
  rawQuery: string,
  students: StudentRecord[],
  contributions: ContributionRecord[],
): LookupResult {
  const trimmed = rawQuery.trim();
  if (!trimmed) {
    return { query: '', matchedStudent: null, matchedContributions: [] };
  }

  const normalizedQuery = normalizeStudentId(trimmed);
  const lowerQuery = trimmed.toLowerCase();

  // 1. Exact match on pickupCode first
  const byPickup = contributions.filter(
    (c) => normalizeStudentId(c.pickupCode) === normalizedQuery,
  );
  if (byPickup.length > 0) {
    const linkedMssv = normalizeStudentId(byPickup[0].studentId || '');
    const linkedStudent = linkedMssv
      ? students.find((s) => normalizeStudentId(s.studentId) === linkedMssv) || null
      : null;
    return {
      query: trimmed,
      matchedStudent: linkedStudent,
      matchedContributions: byPickup,
    };
  }

  // 2. Exact match on studentId (MSSV)
  const exactStudent =
    students.find((s) => normalizeStudentId(s.studentId) === normalizedQuery) || null;
  if (exactStudent) {
    const studentContribs = contributions.filter(
      (c) => normalizeStudentId(c.studentId || '') === normalizedQuery,
    );
    return {
      query: trimmed,
      matchedStudent: exactStudent,
      matchedContributions: studentContribs,
    };
  }

  // 3. Direct match in contributions by MSSV even if not in uploaded student list
  const contribsByMssv = contributions.filter(
    (c) => normalizedQuery.length >= 3 && normalizeStudentId(c.studentId || '') === normalizedQuery,
  );
  if (contribsByMssv.length > 0) {
    return {
      query: trimmed,
      matchedStudent: {
        studentId: normalizedQuery,
        fullName: contribsByMssv[0].donorName,
        className: contribsByMssv[0].className,
        faculty: '',
      },
      matchedContributions: contribsByMssv,
    };
  }

  // 4. Fallback partial match by student name or partial pickup code
  const partialStudent =
    students.find((s) => s.fullName.toLowerCase().includes(lowerQuery)) || null;
  const partialContribs = contributions.filter(
    (c) =>
      c.donorName.toLowerCase().includes(lowerQuery) ||
      c.pickupCode.toLowerCase().includes(lowerQuery) ||
      (c.studentId && c.studentId.toLowerCase().includes(lowerQuery)),
  );

  return {
    query: trimmed,
    matchedStudent: partialStudent,
    matchedContributions: partialContribs,
  };
}

/**
 * Exact student-ID (MSV) certificate lookup for students who purchased directly
 * at the physical booth or online. Accumulates all contributions for that exact
 * MSV so multiple purchases totaling >= 50,000 VND unlock their Certificate.
 */
export function lookupCertificateByStudentId(
  rawStudentId: string,
  students: StudentRecord[],
  contributions: ContributionRecord[],
): StudentCertificateLookupResult {
  const normalizedMssv = normalizeStudentId(rawStudentId);
  if (normalizedMssv.length < 3) {
    return {
      studentId: normalizedMssv,
      matchedStudent: null,
      matchedContributions: [],
      totalAmount: 0,
      contributionCount: 0,
      isEligible: false,
      remainingAmount: CERTIFICATE_THRESHOLD_VND,
      progressPct: 0,
      certificateRecord: null,
    };
  }

  const matchedStudent =
    students.find((s) => normalizeStudentId(s.studentId) === normalizedMssv) || null;

  const matchedContributions = contributions
    .filter((c) => normalizeStudentId(c.studentId || '') === normalizedMssv)
    .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));

  const totalAmount = matchedContributions.reduce(
    (sum, item) => sum + (Number.isFinite(item.amount) ? Math.max(0, item.amount) : 0),
    0,
  );
  const contributionCount = matchedContributions.length;
  const isEligible = isEligibleForCertificate(totalAmount);
  const remainingAmount = getAmountRemainingForCertificate(totalAmount);
  const progressPct = Math.min(
    100,
    Math.round((Math.max(0, totalAmount) / CERTIFICATE_THRESHOLD_VND) * 100),
  );

  let certificateRecord: ContributionRecord | null = null;
  if (isEligible && matchedContributions.length > 0) {
    const latest = matchedContributions[0];
    const resolvedName =
      matchedStudent?.fullName?.trim() || latest.donorName || `Sinh viên ${normalizedMssv}`;
    const resolvedClass =
      latest.className ||
      [matchedStudent?.className, matchedStudent?.faculty].filter(Boolean).join(' · ');

    certificateRecord =
      matchedContributions.length === 1
        ? {
            ...latest,
            donorName: resolvedName,
            studentId: normalizedMssv,
            className: resolvedClass,
            amount: totalAmount,
          }
        : {
            ...latest,
            id: `cert_${normalizedMssv}_${totalAmount}`,
            donorName: resolvedName,
            studentId: normalizedMssv,
            className: resolvedClass,
            amount: totalAmount,
            itemsSummary: `Tổng hợp ${contributionCount} lượt ủng hộ / mua trực tiếp tại gian hàng`,
          };
  }

  return {
    studentId: normalizedMssv,
    matchedStudent,
    matchedContributions,
    totalAmount,
    contributionCount,
    isEligible,
    remainingAmount,
    progressPct,
    certificateRecord,
  };
}

export interface CheckoutValidationInput {
  donorName: string;
  studentId: string;
  className: string;
  amount: number;
  message: string;
}

export interface CheckoutValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export function validateCheckoutInput(input: CheckoutValidationInput): CheckoutValidationResult {
  const errors: Record<string, string> = {};
  const trimmedName = input.donorName.trim();
  const normalizedMssv = input.studentId.trim();

  if (trimmedName.length < 2) {
    errors.donorName = 'Vui lòng nhập họ và tên đầy đủ (tối thiểu 2 ký tự).';
  } else if (trimmedName.length > 100) {
    errors.donorName = 'Họ và tên không được vượt quá 100 ký tự.';
  }

  if (normalizedMssv.length > 32) {
    errors.studentId = 'Mã số sinh viên tối đa 32 ký tự.';
  } else if (normalizedMssv.length > 0 && !STUDENT_ID_REGEX.test(normalizedMssv)) {
    errors.studentId = 'MSSV chỉ gồm chữ cái, số, dấu gạch ngang hoặc gạch dưới.';
  }

  if (input.className.trim().length > 80) {
    errors.className = 'Tên lớp / khoa không được vượt quá 80 ký tự.';
  }

  if (!Number.isFinite(input.amount) || input.amount < MIN_CONTRIBUTION_VND) {
    errors.amount = 'Số tiền đóng góp tối thiểu là 1.000 đ.';
  } else if (input.amount > 500_000_000) {
    errors.amount = 'Số tiền vượt quá giới hạn giao dịch trực tuyến.';
  }

  if (input.message.trim().length > 240) {
    errors.message = 'Lời nhắn gửi tối đa 240 ký tự.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function parseDirectBuyerAmount(raw: unknown): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? Math.round(raw) : 0;
  }
  const text = String(raw ?? '')
    .trim()
    .toLowerCase();
  if (!text) return 0;

  // Support shorthand like "55k" or "55.5k"
  const kMatch = text.match(/^(\d+(?:[.,]\d+)?)\s*k\b/);
  if (kMatch) {
    const numeric = Number(kMatch[1].replace(',', '.'));
    return Number.isFinite(numeric) ? Math.round(numeric * 1000) : 0;
  }

  // Strip VND labels, separators (dots/commas/spaces) and extract digits
  const digitsOnly = text
    .replace(/vn[dđ]|[dđ]/g, '')
    .replace(/[^\d-]/g, '');
  if (!digitsOnly || digitsOnly === '-') return 0;
  const parsed = Number(digitsOnly);
  return Number.isFinite(parsed) ? Math.round(parsed) : 0;
}

function normalizeHeaderCell(raw: unknown): string {
  return String(raw ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ');
}

function detectDirectBuyerPaymentChannel(raw: unknown): DirectBuyerPaymentChannel {
  const norm = normalizeHeaderCell(raw);
  if (
    norm.includes('qr') ||
    norm.includes('ck') ||
    norm.includes('chuyen khoan') ||
    norm.includes('bank') ||
    norm.includes('momo') ||
    norm.includes('vnpay')
  ) {
    return 'vietqr';
  }
  return 'cash';
}

interface DirectBuyerColumnMap {
  studentId: number;
  donorName: number;
  className: number;
  amount: number;
  itemsSummary: number;
  paymentChannel: number;
  hasHeader: boolean;
}

function detectDirectBuyerColumns(firstRow: string[]): DirectBuyerColumnMap {
  const normalized = firstRow.map(normalizeHeaderCell);

  const findIndex = (patterns: string[], exclude: string[] = []): number => {
    for (const pattern of patterns) {
      const idx = normalized.findIndex(
        (cell) =>
          cell.length > 0 &&
          cell.includes(pattern) &&
          !exclude.some((ex) => cell.includes(ex)),
      );
      if (idx >= 0) return idx;
    }
    return -1;
  };

  const studentId = findIndex(['msv', 'mssv', 'ma sv', 'ma sinh vien', 'student']);
  const className = findIndex(['lop', 'khoa', 'class', 'faculty']);
  const donorName = findIndex(
    ['ho va ten', 'ho ten', 'nguoi mua', 'khach hang', 'donor', 'name', 'ten'],
    ['lop', 'khoa', 'mon', 'san pham'],
  );
  const amount = findIndex(['so tien', 'thanh tien', 'tong tien', 'tien', 'gia', 'amount', 'vnd']);
  const itemsSummary = findIndex(['mon', 'san pham', 'noi dung', 'chi tiet', 'ghi chu', 'combo', 'items', 'note']);
  const paymentChannel = findIndex(['hinh thuc', 'phuong thuc', 'kenh', 'thanh toan', 'payment', 'method']);

  const matchedHeaderCount = [studentId, donorName, amount, className, itemsSummary, paymentChannel].filter(
    (idx) => idx >= 0,
  ).length;

  if (matchedHeaderCount >= 2 || studentId >= 0 || amount >= 0) {
    return {
      studentId,
      donorName,
      className,
      amount,
      itemsSummary,
      paymentChannel,
      hasHeader: true,
    };
  }

  // Fallback positional layout when no header row exists
  return {
    studentId: 0,
    donorName: 1,
    className: 2,
    amount: 3,
    itemsSummary: 4,
    paymentChannel: 5,
    hasHeader: false,
  };
}

export function parseDirectBuyersMatrix(
  rawMatrix: unknown[][],
  students: StudentRecord[] = [],
  existingContributions: ContributionRecord[] = [],
): DirectBuyerImportResult {
  const rows = rawMatrix
    .map((row) => (Array.isArray(row) ? row.map((cell) => String(cell ?? '').trim()) : []))
    .filter((row) => row.some((cell) => cell.length > 0));

  if (rows.length === 0) {
    return {
      validRows: [],
      skippedRows: [],
      totalAmount: 0,
      uniqueStudentCount: 0,
      certificateEligibleCount: 0,
    };
  }

  const colMap = detectDirectBuyerColumns(rows[0]);
  const startIdx = colMap.hasHeader ? 1 : 0;

  const studentByMssv = new Map<string, StudentRecord>();
  for (const st of students) {
    const norm = normalizeStudentId(st.studentId);
    if (norm) studentByMssv.set(norm, st);
  }

  const existingAmountByMssv = new Map<string, number>();
  for (const contrib of existingContributions) {
    const norm = normalizeStudentId(contrib.studentId || '');
    if (norm.length >= 3) {
      existingAmountByMssv.set(
        norm,
        (existingAmountByMssv.get(norm) || 0) + (Number(contrib.amount) || 0),
      );
    }
  }

  const batchAccumulatedByMssv = new Map<string, number>();
  const validRows: ParsedDirectBuyerRow[] = [];
  const skippedRows: DirectBuyerSkippedRow[] = [];

  for (let i = startIdx; i < rows.length; i += 1) {
    const cols = rows[i];
    const rowNumber = i + 1;
    const rawPreview = cols.filter(Boolean).join(' | ').slice(0, 120);

    let rawMsv = colMap.studentId >= 0 ? cols[colMap.studentId] || '' : '';
    let rawName = colMap.donorName >= 0 ? cols[colMap.donorName] || '' : '';
    let rawClass = colMap.className >= 0 ? cols[colMap.className] || '' : '';
    let rawAmount = colMap.amount >= 0 ? cols[colMap.amount] || '' : '';
    let rawSummary = colMap.itemsSummary >= 0 ? cols[colMap.itemsSummary] || '' : '';
    let rawChannel = colMap.paymentChannel >= 0 ? cols[colMap.paymentChannel] || '' : '';

    // Smart positional support for compact 3-column headerless rows: [MSV, HoTen, SoTien]
    if (!colMap.hasHeader && cols.length <= 4 && parseDirectBuyerAmount(cols[2]) >= MIN_CONTRIBUTION_VND && !cols[3]) {
      rawMsv = cols[0] || '';
      rawName = cols[1] || '';
      rawClass = '';
      rawAmount = cols[2] || '';
      rawSummary = cols[3] || '';
    } else if (!colMap.hasHeader && cols.length === 2) {
      // Ultra-compact 2-column format: [MSV, SoTien]
      rawMsv = cols[0] || '';
      rawName = '';
      rawClass = '';
      rawAmount = cols[1] || '';
      rawSummary = '';
    }

    const studentId = normalizeStudentId(rawMsv).slice(0, 32);
    const matchedStudent = studentId.length >= 3 ? studentByMssv.get(studentId) || null : null;

    const resolvedName = (rawName.trim() || matchedStudent?.fullName || '').slice(0, 100);
    const resolvedClass = (
      rawClass.trim() ||
      [matchedStudent?.className, matchedStudent?.faculty].filter(Boolean).join(' · ')
    ).slice(0, 80);

    const amount = parseDirectBuyerAmount(rawAmount);
    const paymentChannel = detectDirectBuyerPaymentChannel(rawChannel);
    const channelLabel = paymentChannel === 'vietqr' ? 'VietQR tại quầy' : 'Tiền mặt tại quầy';
    const baseSummary = rawSummary.trim() || 'Mua trực tiếp tại gian hàng Sảnh Tòa C';
    const itemsSummary = baseSummary.startsWith('Mua trực tiếp')
      ? baseSummary.slice(0, 240)
      : `Mua trực tiếp (${channelLabel}): ${baseSummary}`.slice(0, 240);

    if (studentId.length > 0 && studentId.length < 3) {
      skippedRows.push({
        rowNumber,
        rawPreview,
        reason: 'Mã số sinh viên (MSV) quá ngắn (cần tối thiểu 3 ký tự).',
      });
      continue;
    }

    if (resolvedName.length < 2) {
      skippedRows.push({
        rowNumber,
        rawPreview,
        reason: 'Thiếu Họ và tên (và MSV chưa có trong danh bạ sinh viên).',
      });
      continue;
    }

    if (!Number.isFinite(amount) || amount < MIN_CONTRIBUTION_VND || amount > 500_000_000) {
      skippedRows.push({
        rowNumber,
        rawPreview,
        reason: 'Số tiền không hợp lệ (cần từ 1.000 đ đến 500.000.000 đ).',
      });
      continue;
    }

    let projectedTotalForStudent = amount;
    if (studentId.length >= 3) {
      const priorExisting = existingAmountByMssv.get(studentId) || 0;
      const priorInBatch = batchAccumulatedByMssv.get(studentId) || 0;
      projectedTotalForStudent = priorExisting + priorInBatch + amount;
      batchAccumulatedByMssv.set(studentId, priorInBatch + amount);
    }

    validRows.push({
      rowId: `direct_row_${rowNumber}_${studentId || 'guest'}`,
      rowNumber,
      studentId,
      donorName: resolvedName,
      className: resolvedClass,
      amount,
      itemsSummary,
      paymentChannel,
      matchedFromDirectory: Boolean(matchedStudent),
      projectedTotalForStudent,
      willUnlockCertificate: isEligibleForCertificate(projectedTotalForStudent),
    });
  }

  const eligibleKeys = new Set<string>();
  const uniqueKeys = new Set<string>();
  let totalAmount = 0;

  for (const row of validRows) {
    totalAmount += row.amount;
    const key = row.studentId ? `msv:${row.studentId}` : `name:${row.donorName.toLowerCase()}`;
    uniqueKeys.add(key);
    if (row.willUnlockCertificate) {
      eligibleKeys.add(key);
    }
  }

  return {
    validRows,
    skippedRows,
    totalAmount,
    uniqueStudentCount: uniqueKeys.size,
    certificateEligibleCount: eligibleKeys.size,
  };
}

export function parseDirectBuyersText(
  rawText: string,
  students: StudentRecord[] = [],
  existingContributions: ContributionRecord[] = [],
): DirectBuyerImportResult {
  const cleaned = rawText.replace(/^\uFEFF/, '');
  const lines = cleaned
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const matrix = lines.map((line) => splitDelimitedLine(line));
  return parseDirectBuyersMatrix(matrix, students, existingContributions);
}

export const DEFAULT_CERTIFICATE_STYLE: CertificateStyleOptions = {
  fontPreset: 'serif-crisp',
  nameScale: 1,
  nameAlign: 'center',
  nameOffsetX: 0,
  nameOffsetY: 0,
  metaScale: 1,
  metaOffsetX: 0,
  metaOffsetY: 0,
  strokeEnhance: true,
};

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value * 100) / 100));
}

export function clampCertificateStyleOptions(
  raw?: Partial<CertificateStyleOptions> | null,
): CertificateStyleOptions {
  const validFonts: CertificateFontPreset[] = ['serif-crisp', 'serif-classic', 'sans-bold'];
  const validAligns: CertificateTextAlign[] = ['left', 'center', 'right'];

  const fontPreset =
    raw?.fontPreset && validFonts.includes(raw.fontPreset)
      ? raw.fontPreset
      : DEFAULT_CERTIFICATE_STYLE.fontPreset;
  const nameAlign =
    raw?.nameAlign && validAligns.includes(raw.nameAlign)
      ? raw.nameAlign
      : DEFAULT_CERTIFICATE_STYLE.nameAlign;

  return {
    fontPreset,
    nameScale: clampNumber(raw?.nameScale, 0.72, 1.38, DEFAULT_CERTIFICATE_STYLE.nameScale),
    nameAlign,
    nameOffsetX: clampNumber(raw?.nameOffsetX, -14, 14, DEFAULT_CERTIFICATE_STYLE.nameOffsetX),
    nameOffsetY: clampNumber(raw?.nameOffsetY, -7, 7, DEFAULT_CERTIFICATE_STYLE.nameOffsetY),
    metaScale: clampNumber(raw?.metaScale, 0.8, 1.4, DEFAULT_CERTIFICATE_STYLE.metaScale),
    metaOffsetX: clampNumber(raw?.metaOffsetX, -8, 8, DEFAULT_CERTIFICATE_STYLE.metaOffsetX),
    metaOffsetY: clampNumber(raw?.metaOffsetY, -5, 5, DEFAULT_CERTIFICATE_STYLE.metaOffsetY),
    strokeEnhance:
      typeof raw?.strokeEnhance === 'boolean'
        ? raw.strokeEnhance
        : DEFAULT_CERTIFICATE_STYLE.strokeEnhance,
  };
}

export function formatStudentFacultyLabel(
  student: Pick<StudentRecord, 'className' | 'faculty'>,
  mode: 'class-faculty' | 'class-only' | 'faculty-only' = 'class-faculty',
): string {
  const cls = (student.className || '').trim();
  const fac = (student.faculty || '').trim();
  if (mode === 'class-only') return cls || fac;
  if (mode === 'faculty-only') return fac || cls;
  return [cls, fac].filter(Boolean).join(' · ');
}

function stripVietnameseForSearch(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ');
}

/**
 * Searches the built-in & uploaded student directory by MSV, full name (accent-insensitive),
 * or class name, ranking exact/prefix MSV hits first.
 */
export function searchStudentsLibrary(
  rawQuery: string,
  students: StudentRecord[],
  maxResults = 24,
): StudentRecord[] {
  const limit = Math.max(1, Math.min(100, Math.floor(maxResults)));
  const trimmed = rawQuery.trim();
  if (!trimmed) {
    return students.slice(0, limit);
  }

  const normalizedMsvQuery = normalizeStudentId(trimmed);
  const plainQuery = stripVietnameseForSearch(trimmed);

  const scored: { student: StudentRecord; score: number }[] = [];

  for (const student of students) {
    const msv = normalizeStudentId(student.studentId);
    const namePlain = stripVietnameseForSearch(student.fullName);
    const classPlain = stripVietnameseForSearch(student.className);
    const facultyPlain = stripVietnameseForSearch(student.faculty);

    let score = 0;
    if (normalizedMsvQuery && msv === normalizedMsvQuery) {
      score = 1000;
    } else if (normalizedMsvQuery && msv.startsWith(normalizedMsvQuery)) {
      score = 800;
    } else if (normalizedMsvQuery && normalizedMsvQuery.length >= 2 && msv.includes(normalizedMsvQuery)) {
      score = 600;
    } else if (namePlain === plainQuery) {
      score = 550;
    } else if (namePlain.startsWith(plainQuery)) {
      score = 450;
    } else if (namePlain.includes(plainQuery)) {
      score = 350;
    } else if (classPlain.includes(plainQuery)) {
      score = 250;
    } else if (facultyPlain.includes(plainQuery)) {
      score = 150;
    }

    if (score > 0) {
      scored.push({ student, score });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.student.studentId.localeCompare(b.student.studentId);
  });

  return scored.slice(0, limit).map((item) => item.student);
}

export type AuthFormMode = 'login' | 'register' | 'reset';

export interface AuthFormValidationResult {
  valid: boolean;
  error: string | null;
  normalizedEmail: string;
  cleanDisplayName: string;
}

export function validateAuthFormInput(input: {
  mode: AuthFormMode;
  displayName?: string;
  email: string;
  password?: string;
  confirmPassword?: string;
}): AuthFormValidationResult {
  const normalizedEmail = normalizeEmail(input.email || '');
  const cleanDisplayName = (input.displayName || '').trim().replace(/\s+/g, ' ');

  if (!isValidAdminEmail(normalizedEmail)) {
    return {
      valid: false,
      error: 'Vui lòng nhập địa chỉ email hợp lệ (VD: tenban@gmail.com).',
      normalizedEmail,
      cleanDisplayName,
    };
  }

  if (input.mode === 'reset') {
    return {
      valid: true,
      error: null,
      normalizedEmail,
      cleanDisplayName,
    };
  }

  if (input.mode === 'register' && cleanDisplayName.length < 2) {
    return {
      valid: false,
      error: 'Vui lòng nhập họ và tên đầy đủ (tối thiểu 2 ký tự).',
      normalizedEmail,
      cleanDisplayName,
    };
  }

  const password = input.password || '';
  if (password.length < 6) {
    return {
      valid: false,
      error: 'Mật khẩu cần tối thiểu 6 ký tự.',
      normalizedEmail,
      cleanDisplayName,
    };
  }

  if (input.mode === 'register' && password !== (input.confirmPassword || '')) {
    return {
      valid: false,
      error: 'Mật khẩu nhập lại chưa khớp. Vui lòng kiểm tra lại.',
      normalizedEmail,
      cleanDisplayName,
    };
  }

  return {
    valid: true,
    error: null,
    normalizedEmail,
    cleanDisplayName,
  };
}

export function mapFirebaseAuthError(
  errorCode: string | undefined,
  fallbackMessage?: string,
): { message: string; isEmailProviderDisabled: boolean } {
  switch (errorCode) {
    case 'auth/email-already-in-use':
      return {
        isEmailProviderDisabled: false,
        message: 'Email này đã có tài khoản. Vui lòng chuyển sang tab Đăng nhập hoặc dùng Quên mật khẩu.',
      };
    case 'auth/invalid-email':
      return {
        isEmailProviderDisabled: false,
        message: 'Địa chỉ email chưa đúng định dạng. Vui lòng kiểm tra lại.',
      };
    case 'auth/weak-password':
      return {
        isEmailProviderDisabled: false,
        message: 'Mật khẩu quá yếu. Vui lòng chọn mật khẩu từ 6 ký tự trở lên.',
      };
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return {
        isEmailProviderDisabled: false,
        message: 'Email hoặc mật khẩu chưa chính xác. Vui lòng thử lại.',
      };
    case 'auth/too-many-requests':
      return {
        isEmailProviderDisabled: false,
        message: 'Bạn thao tác quá nhanh. Vui lòng đợi ít phút rồi thử lại.',
      };
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return {
        isEmailProviderDisabled: false,
        message: 'Cửa sổ đăng nhập Google đã được đóng trước khi hoàn tất.',
      };
    case 'auth/operation-not-allowed':
    case 'auth/admin-restricted-operation':
      return {
        isEmailProviderDisabled: true,
        message:
          'Phương thức đăng ký/đăng nhập bằng Email & Mật khẩu chưa được bật trong Firebase Console của dự án.',
      };
    default:
      return {
        isEmailProviderDisabled: false,
        message: fallbackMessage || 'Không thể hoàn tất xác thực. Vui lòng thử lại.',
      };
  }
}

