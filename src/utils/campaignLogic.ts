import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  CAMPAIGN_GOAL_VND,
  MEAL_COST_VND,
  PICKUP_CODE_PREFIX,
} from '../data/campaignData';
import type {
  AdminUserRecord,
  AiExtractedContributionItem,
  CampaignStats,
  CertificateFontPreset,
  CertificateLookupCandidate,
  CertificateQueryLookupResult,
  CertificateStyleOptions,
  CertificateTextAlign,
  ContributionRecord,
  DirectBuyerImportResult,
  DirectBuyerPaymentChannel,
  DirectBuyerSkippedRow,
  LeaderboardEntry,
  LookupResult,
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
            itemsSummary: `Tổng hợp ${contributionCount} lượt ủng hộ & đóng góp`,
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

function buildLookupCandidateFromContributions(
  key: string,
  studentId: string,
  donorName: string,
  className: string,
  matchedStudent: StudentRecord | null,
  matchedContributions: ContributionRecord[],
): CertificateLookupCandidate {
  const sorted = [...matchedContributions].sort((a, b) =>
    b.createdAtIso.localeCompare(a.createdAtIso),
  );
  const totalAmount = sorted.reduce(
    (sum, item) => sum + (Number.isFinite(item.amount) ? Math.max(0, item.amount) : 0),
    0,
  );
  const contributionCount = sorted.length;
  const isEligible = isEligibleForCertificate(totalAmount);
  const remainingAmount = getAmountRemainingForCertificate(totalAmount);
  const progressPct = Math.min(
    100,
    Math.round((Math.max(0, totalAmount) / CERTIFICATE_THRESHOLD_VND) * 100),
  );

  const latest = sorted[0] || null;
  const resolvedName =
    matchedStudent?.fullName?.trim() ||
    donorName.trim() ||
    latest?.donorName?.trim() ||
    (studentId ? `Sinh viên ${studentId}` : 'Nhà hảo tâm');
  const resolvedClass =
    className.trim() ||
    latest?.className?.trim() ||
    [matchedStudent?.className, matchedStudent?.faculty].filter(Boolean).join(' · ');

  let certificateRecord: ContributionRecord | null = null;
  if (isEligible && latest) {
    certificateRecord =
      sorted.length === 1
        ? {
            ...latest,
            donorName: resolvedName,
            studentId,
            className: resolvedClass,
            amount: totalAmount,
          }
        : {
            ...latest,
            id: `cert_${studentId || stripVietnameseForSearch(resolvedName).replace(/\s+/g, '_')}_${totalAmount}`,
            donorName: resolvedName,
            studentId,
            className: resolvedClass,
            amount: totalAmount,
            itemsSummary: `Tổng hợp ${contributionCount} lượt ủng hộ & đóng góp`,
          };
  }

  return {
    key,
    donorName: resolvedName,
    studentId,
    className: resolvedClass,
    totalAmount,
    contributionCount,
    latestSummary: latest?.itemsSummary || '',
    latestDateIso: latest?.createdAtIso || '',
    pickupCodes: sorted.map((item) => item.pickupCode).filter(Boolean),
    isEligible,
    lookupResult: {
      studentId,
      matchedStudent,
      matchedContributions: sorted,
      totalAmount,
      contributionCount,
      isEligible,
      remainingAmount,
      progressPct,
      certificateRecord,
    },
  };
}

/**
 * Supports searching on Vinh danh by exact/partial MSV OR Vietnamese full name
 * (accent-insensitive). When multiple distinct people share the same or matching
 * name, returns all matching candidates with distinguishing fields (MSV, class,
 * total amount, count, pickup code, latest summary/date) so users can pick the
 * right person without exposing the full donor roster publicly.
 */
export function lookupCertificatesByQuery(
  rawQuery: string,
  students: StudentRecord[],
  contributions: ContributionRecord[],
  maxCandidates = 25,
): CertificateQueryLookupResult {
  const trimmed = rawQuery.trim();
  const plainQuery = stripVietnameseForSearch(trimmed);
  const normalizedMsvQuery = normalizeStudentId(trimmed);
  const isMsvQuery = /^[A-Za-z0-9_-]{3,}$/.test(trimmed.replace(/\s+/g, '')) && /\d{3,}/.test(trimmed);

  if (plainQuery.length < 2 && (!isMsvQuery || normalizedMsvQuery.length < 3)) {
    return {
      query: trimmed,
      isMsvQuery,
      tooShort: true,
      exactMatch: null,
      candidates: [],
    };
  }

  const studentByMssv = new Map<string, StudentRecord>();
  for (const st of students) {
    const norm = normalizeStudentId(st.studentId);
    if (norm) studentByMssv.set(norm, st);
  }

  // Exact MSV lookup takes priority
  if (isMsvQuery && normalizedMsvQuery.length >= 3) {
    const exact = lookupCertificateByStudentId(normalizedMsvQuery, students, contributions);
    if (exact.matchedStudent || exact.matchedContributions.length > 0) {
      const candidate = buildLookupCandidateFromContributions(
        `msv:${normalizedMsvQuery}`,
        normalizedMsvQuery,
        exact.matchedStudent?.fullName || exact.matchedContributions[0]?.donorName || '',
        exact.matchedContributions[0]?.className ||
          [exact.matchedStudent?.className, exact.matchedStudent?.faculty].filter(Boolean).join(' · '),
        exact.matchedStudent,
        exact.matchedContributions,
      );
      return {
        query: trimmed,
        isMsvQuery: true,
        tooShort: false,
        exactMatch: candidate,
        candidates: [candidate],
      };
    }

    // Check pickup code exact match as a helpful fallback
    const byPickup = contributions.filter(
      (c) => normalizeStudentId(c.pickupCode) === normalizedMsvQuery,
    );
    if (byPickup.length > 0) {
      const linkedMsv = normalizeStudentId(byPickup[0].studentId || '');
      const linkedStudent = linkedMsv ? studentByMssv.get(linkedMsv) || null : null;
      const candidate = buildLookupCandidateFromContributions(
        linkedMsv ? `msv:${linkedMsv}` : `pickup:${normalizedMsvQuery}`,
        linkedMsv,
        linkedStudent?.fullName || byPickup[0].donorName,
        byPickup[0].className ||
          [linkedStudent?.className, linkedStudent?.faculty].filter(Boolean).join(' · '),
        linkedStudent,
        byPickup,
      );
      return {
        query: trimmed,
        isMsvQuery: true,
        tooShort: false,
        exactMatch: candidate,
        candidates: [candidate],
      };
    }

    return {
      query: trimmed,
      isMsvQuery: true,
      tooShort: false,
      exactMatch: null,
      candidates: [],
    };
  }

  // Group all contributions by person identity (MSV if present, else normalized name + class)
  const grouped = new Map<
    string,
    {
      studentId: string;
      donorName: string;
      className: string;
      contributions: ContributionRecord[];
    }
  >();

  for (const item of contributions) {
    const msv = normalizeStudentId(item.studentId || '');
    const namePlain = stripVietnameseForSearch(item.donorName || '');
    const classPlain = stripVietnameseForSearch(item.className || '');
    const key = msv.length >= 3 ? `msv:${msv}` : `name:${namePlain}|class:${classPlain}`;
    const existing = grouped.get(key);
    if (!existing) {
      grouped.set(key, {
        studentId: msv.length >= 3 ? msv : '',
        donorName: item.donorName || '',
        className: item.className || '',
        contributions: [item],
      });
    } else {
      existing.contributions.push(item);
      if (!existing.className && item.className) {
        existing.className = item.className;
      }
      if (!existing.donorName && item.donorName) {
        existing.donorName = item.donorName;
      }
    }
  }

  const queryTokens = plainQuery.split(' ').filter(Boolean);
  const scored: { candidate: CertificateLookupCandidate; score: number }[] = [];
  const includedMsvs = new Set<string>();

  for (const [key, group] of grouped.entries()) {
    const matchedStudent = group.studentId ? studentByMssv.get(group.studentId) || null : null;
    const displayName = matchedStudent?.fullName?.trim() || group.donorName.trim();
    const namePlain = stripVietnameseForSearch(displayName);
    const msvMatch = Boolean(group.studentId && normalizedMsvQuery.length >= 2 && group.studentId.includes(normalizedMsvQuery));
    const exactName = namePlain === plainQuery;
    const endsWithToken = queryTokens.length === 1 && namePlain.split(' ').slice(-1)[0] === plainQuery;
    const allTokensMatch = queryTokens.length > 0 && queryTokens.every((tok) => namePlain.includes(tok));
    const substringMatch = namePlain.includes(plainQuery);

    let score = 0;
    if (exactName) score = 1000;
    else if (substringMatch && namePlain.startsWith(plainQuery)) score = 750;
    else if (endsWithToken) score = 700;
    else if (substringMatch) score = 600;
    else if (allTokensMatch) score = 500;
    else if (msvMatch) score = 400;

    if (score > 0) {
      if (group.studentId) includedMsvs.add(group.studentId);
      const candidate = buildLookupCandidateFromContributions(
        key,
        group.studentId,
        displayName,
        group.className,
        matchedStudent,
        group.contributions,
      );
      scored.push({ candidate, score });
    }
  }

  // Also include matching directory profiles with 0 đ when exact name matches
  // or when no contributions matched yet, so users see their profile wasn't recorded.
  const hasContributedMatches = scored.length > 0;
  for (const student of students) {
    const msv = normalizeStudentId(student.studentId);
    if (!msv || includedMsvs.has(msv)) continue;
    const namePlain = stripVietnameseForSearch(student.fullName);
    const exactName = namePlain === plainQuery;
    const substringMatch = namePlain.includes(plainQuery);
    const allTokensMatch = queryTokens.length > 0 && queryTokens.every((tok) => namePlain.includes(tok));
    const shouldInclude = exactName || (!hasContributedMatches && (substringMatch || allTokensMatch));
    if (!shouldInclude) continue;

    const candidate = buildLookupCandidateFromContributions(
      `msv:${msv}`,
      msv,
      student.fullName,
      [student.className, student.faculty].filter(Boolean).join(' · '),
      student,
      [],
    );
    scored.push({ candidate, score: exactName ? 300 : 150 });
    includedMsvs.add(msv);
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.candidate.totalAmount !== a.candidate.totalAmount) {
      return b.candidate.totalAmount - a.candidate.totalAmount;
    }
    return a.candidate.donorName.localeCompare(b.candidate.donorName, 'vi');
  });

  const candidates = scored.slice(0, Math.max(1, maxCandidates)).map((entry) => entry.candidate);
  return {
    query: trimmed,
    isMsvQuery: false,
    tooShort: false,
    exactMatch: candidates.length === 1 ? candidates[0] : null,
    candidates,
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
    if (!Number.isFinite(raw)) return 0;
    return raw > 0 && raw < 500 && Number.isInteger(raw)
      ? Math.round(raw * 1000)
      : Math.round(raw);
  }
  const text = String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[()[\]]/g, '');
  if (!text) return 0;

  // Support shorthand like "1.5tr", "1,2 triệu", "2 trieu"
  const trMatch = text.match(/^(\d+(?:[.,]\d+)?)\s*(?:tr|triệu|trieu)\b/);
  if (trMatch) {
    const numeric = Number(trMatch[1].replace(',', '.'));
    return Number.isFinite(numeric) ? Math.round(numeric * 1_000_000) : 0;
  }

  // Support shorthand like "55k", "55.5k", "51k)", "55 nghìn", "55 ngàn"
  const kMatch = text.match(/^(\d+(?:[.,]\d+)?)\s*(?:k|nghìn|nghin|ngàn|ngan)\b/);
  if (kMatch) {
    const numeric = Number(kMatch[1].replace(',', '.'));
    return Number.isFinite(numeric) ? Math.round(numeric * 1000) : 0;
  }

  const hasCurrencyUnit = /vn[dđ]|[dđ]/.test(text);
  // Strip VND labels, separators (dots/commas/spaces) and extract digits
  const digitsOnly = text
    .replace(/vn[dđ]|[dđ]/g, '')
    .replace(/[^\d-]/g, '');
  if (!digitsOnly || digitsOnly === '-') return 0;
  const parsed = Number(digitsOnly);
  if (!Number.isFinite(parsed)) return 0;
  // Vietnamese booth spreadsheets often omit "k" for amounts like 50, 52, 63, 150 -> thousands VND
  if (!hasCurrencyUnit && parsed >= 10 && parsed < 500 && !/[.,]/.test(text)) {
    return Math.round(parsed * 1000);
  }
  return Math.round(parsed);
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

function isExplicitPaymentChannelCell(raw: string): boolean {
  const norm = normalizeHeaderCell(raw);
  if (!norm || norm.length > 32) return false;
  return /^(ck|tm|qr|cash|bank|momo|vnpay|chuyen khoan|tien mat|vietqr|ck qr|chuyen khoan qr|tien mat tai quay|ck tai quay)$/.test(
    norm,
  );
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

function isLikelyAmountCell(raw: string): boolean {
  const text = raw.trim().toLowerCase().replace(/[()[\]]/g, '');
  if (!text) return false;
  if (/^\d+(?:[.,]\d+)?\s*(?:k|nghìn|nghin|ngàn|ngan|tr|triệu|trieu)\b/.test(text)) {
    return true;
  }
  if (/^\d{1,3}(?:[.,\s]\d{3})+(?:\s*(?:vn[dđ]|[dđ]))?$/.test(text)) {
    return true;
  }
  if (/^\d{4,9}\s*(?:vn[dđ]|[dđ])?$/.test(text)) {
    return true;
  }
  if (/^\d{2,3}\s*(?:vn[dđ]|[dđ])?$/.test(text)) {
    const val = Number(text.replace(/[^\d]/g, ''));
    return val >= 10 && val < 500;
  }
  return false;
}

function isLikelyMsvCell(raw: string, studentByMssv: Map<string, StudentRecord>): boolean {
  const norm = normalizeStudentId(raw);
  if (!norm || norm.length < 3 || norm.length > 16) return false;
  if (studentByMssv.has(norm)) return true;
  // Student IDs are usually 7 to 12 digits (not ending with k/d/vnd)
  const rawLower = raw.trim().toLowerCase();
  if (/(?:k|đ|vnd|tr|nghìn|nghin|ngàn)$/.test(rawLower)) return false;
  if (/^\d{7,12}$/.test(norm)) return true;
  if (/^[A-Z]{1,3}\d{6,10}$/.test(norm)) return true;
  return false;
}

function isLikelyDateCell(raw: string): boolean {
  const trimmed = raw.trim();
  return /^\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?$/.test(trimmed) || /^\d{4}-\d{2}-\d{2}/.test(trimmed);
}

function isLikelyClassCell(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 42) return false;
  const norm = normalizeHeaderCell(trimmed);
  if (/(?:dauthau|ktnnl|ketoan|ktdt|tmqt|qlc|lkt|tcnh|ktql|qtkt|ngon ngu|tai chinh|kinh te|luat)/.test(norm)) {
    return true;
  }
  // Compact class codes like K17A, KT17B, DATH17A, TC15C, QLC15B
  return /^[A-Za-zÀ-ỹ]{2,12}\s?\d{2}[A-Za-z]{0,2}(?:\s*[-·]\s*[A-Za-zÀ-ỹ0-9\s]{2,20})?$/.test(
    trimmed,
  );
}

function isLikelyVietnameseNameCell(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.length < 3 || trimmed.length > 80) return false;
  if (/\d/.test(trimmed)) return false;
  const norm = normalizeHeaderCell(trimmed);
  if (/^(tong|tong cong|tong ket|stt|ghi chu|chuyen khoan|tien mat|khach|mua|ung ho|don|combo|lop|khoa)/.test(norm)) {
    return false;
  }
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length < 2 || words.length > 7) return false;
  return /^[A-Za-zÀ-ỹ\s'.-]+$/.test(trimmed);
}

function isSummaryOrTotalRow(cells: string[]): boolean {
  const joined = normalizeHeaderCell(cells.filter(Boolean).join(' '));
  if (!joined) return true;
  if (/^(tong|tong cong|tong ket|tong tien|sum|total)\b/.test(joined)) return true;
  return false;
}

interface InferredDirectBuyerFields {
  studentId: string;
  donorName: string;
  className: string;
  amountRaw: string;
  itemsSummary: string;
  paymentChannelRaw: string;
}

/**
 * Classifies each cell in a row regardless of column order so spreadsheets with
 * shuffled, missing, or inconsistent column positions still parse accurately.
 */
function inferDirectBuyerRowFields(
  cells: string[],
  studentByMssv: Map<string, StudentRecord>,
): InferredDirectBuyerFields {
  const cleaned = cells.map((c) => c.trim()).filter(Boolean);
  const used = new Set<number>();

  let studentId = '';
  let donorName = '';
  let className = '';
  let amountRaw = '';
  let paymentChannelRaw = '';
  const notes: string[] = [];

  // Pass 1: MSV (exact student directory match first, then 7-12 digit student ID pattern)
  for (let i = 0; i < cleaned.length; i += 1) {
    const norm = normalizeStudentId(cleaned[i]);
    if (studentByMssv.has(norm)) {
      studentId = norm;
      used.add(i);
      break;
    }
  }
  if (!studentId) {
    for (let i = 0; i < cleaned.length; i += 1) {
      if (used.has(i)) continue;
      if (isLikelyMsvCell(cleaned[i], studentByMssv)) {
        studentId = normalizeStudentId(cleaned[i]);
        used.add(i);
        break;
      }
    }
  }

  // Pass 2: Payment channel (standalone cell first, or trailing shorthand like "KTNNL17A ck")
  for (let i = 0; i < cleaned.length; i += 1) {
    if (used.has(i)) continue;
    if (isExplicitPaymentChannelCell(cleaned[i])) {
      paymentChannelRaw = cleaned[i];
      used.add(i);
      break;
    }
  }
  if (!paymentChannelRaw) {
    for (let i = 0; i < cleaned.length; i += 1) {
      if (used.has(i)) continue;
      const tailMatch = cleaned[i].match(
        /^(.*)\s+(chuyển khoản|chuyen khoan|tiền mặt|tien mat|vietqr|momo|vnpay|ck|tm|qr)$/i,
      );
      if (tailMatch && tailMatch[1].trim().length > 0) {
        paymentChannelRaw = tailMatch[2];
        cleaned[i] = tailMatch[1].trim();
        break;
      }
    }
  }

  // Pass 3: Date tokens -> attach as note so they don't get confused with amount
  for (let i = 0; i < cleaned.length; i += 1) {
    if (used.has(i)) continue;
    if (isLikelyDateCell(cleaned[i])) {
      notes.push(`Ngày ${cleaned[i]}`);
      used.add(i);
    }
  }

  // Pass 4: Amount (prefer explicit currency/unit cells first, then formatted numbers, then 2-3 digit shorthand)
  const amountCandidates: { idx: number; priority: number }[] = [];
  for (let i = 0; i < cleaned.length; i += 1) {
    if (used.has(i)) continue;
    const raw = cleaned[i];
    if (!isLikelyAmountCell(raw)) continue;
    const lower = raw.toLowerCase();
    const parsed = parseDirectBuyerAmount(raw);
    if (parsed < MIN_CONTRIBUTION_VND || parsed > 500_000_000) continue;
    let priority = 1;
    if (/(?:k|nghìn|nghin|ngàn|ngan|tr|triệu|trieu|vn[dđ]|[dđ])\b/.test(lower)) priority = 4;
    else if (/[.,]/.test(raw)) priority = 3;
    else if (parsed >= 10_000) priority = 2;
    amountCandidates.push({ idx: i, priority });
  }
  if (amountCandidates.length > 0) {
    amountCandidates.sort((a, b) => b.priority - a.priority);
    const chosen = amountCandidates[0];
    amountRaw = cleaned[chosen.idx];
    used.add(chosen.idx);
  } else {
    // Allow explicit small numeric error cell (e.g. "500") to surface proper skip reason
    for (let i = 0; i < cleaned.length; i += 1) {
      if (used.has(i)) continue;
      if (/^\d{1,3}$/.test(cleaned[i]) && Number(cleaned[i]) > 0 && Number(cleaned[i]) < 1000) {
        // Ignore leading row numbers (STT like 1..9) when there are already 3+ other cells
        if (i === 0 && cleaned.length >= 4 && Number(cleaned[i]) <= 300) continue;
        amountRaw = cleaned[i];
        used.add(i);
        break;
      }
    }
  }

  // Pass 5: Ignore small standalone STT index cell at start
  if (cleaned.length >= 3 && !used.has(0) && /^\d{1,4}$/.test(cleaned[0]) && Number(cleaned[0]) < 1000) {
    used.add(0);
  }

  // Pass 6: Class code
  for (let i = 0; i < cleaned.length; i += 1) {
    if (used.has(i)) continue;
    if (isLikelyClassCell(cleaned[i])) {
      className = cleaned[i];
      used.add(i);
      break;
    }
  }

  // Pass 7: Vietnamese full name
  for (let i = 0; i < cleaned.length; i += 1) {
    if (used.has(i)) continue;
    if (isLikelyVietnameseNameCell(cleaned[i])) {
      donorName = cleaned[i];
      used.add(i);
      break;
    }
  }

  // Pass 8: Remaining descriptive cells become note/summary
  for (let i = 0; i < cleaned.length; i += 1) {
    if (used.has(i)) continue;
    if (/^\d{1,4}$/.test(cleaned[i])) continue; // leftover STT
    if (!donorName && !/\d/.test(cleaned[i]) && cleaned[i].length >= 2) {
      donorName = cleaned[i];
    } else if (!className && isLikelyClassCell(cleaned[i])) {
      className = cleaned[i];
    } else {
      notes.push(cleaned[i]);
    }
  }

  return {
    studentId,
    donorName,
    className,
    amountRaw,
    itemsSummary: notes.join(' · '),
    paymentChannelRaw,
  };
}

/**
 * Splits a single free-form pasted line (no CSV/TSV delimiter) into tokens that
 * inferDirectBuyerRowFields can classify regardless of order.
 */
function splitFreeFormContributionLine(line: string): string[] {
  if (/[\t;]/.test(line) || line.includes(',')) {
    return splitDelimitedLine(line);
  }
  if (line.includes('|')) {
    return line.split('|').map((s) => s.trim()).filter(Boolean);
  }
  if (/\s+[-–—]\s+/.test(line)) {
    return line.split(/\s+[-–—]\s+/).map((s) => s.trim()).filter(Boolean);
  }
  // Free-form space-separated line: extract structured tokens (MSV, amount, date, channel, class) and leave name
  let working = ` ${line.trim()} `;
  const extracted: string[] = [];

  const pullRegex = (regex: RegExp) => {
    working = working.replace(regex, (match) => {
      const token = match.trim();
      if (token) extracted.push(token);
      return ' ';
    });
  };

  // MSV (7-12 digits)
  pullRegex(/(?:^|\s)(\d{7,12})(?=\s|$)/g);
  // Date dd/mm(/yyyy)
  pullRegex(/(?:^|\s)(\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?)(?=\s|$)/g);
  // Amount with unit or separators
  pullRegex(
    /(?:^|\s)(\d+(?:[.,]\d+)?\s*(?:k|nghìn|nghin|ngàn|ngan|tr|triệu|trieu|vn[dđ]|[dđ])|\d{1,3}(?:[.,]\d{3})+)(?=[)\s]|$)/gi,
  );
  // Payment channel shorthand
  pullRegex(/(?:^|\s)(chuyển khoản|tiền mặt|chuyen khoan|tien mat|vietqr|momo|vnpay|ck|tm|qr)(?=\s|$)/gi);
  // Class code (e.g., KTNNL17A, DAUTHAU17A, TMQT16B, K17A)
  pullRegex(/(?:^|\s)([A-Za-zÀ-ỹ]{2,12}\d{2}[A-Za-z]{0,2})(?=\s|$)/g);
  // Remaining shorthand amount (2-3 digits like "60" or "52")
  pullRegex(/(?:^|\s)(\d{2,3})(?=\s|$)/g);

  const leftover = working.replace(/\s+/g, ' ').trim();
  if (leftover) {
    extracted.unshift(leftover);
  }
  return extracted.length > 0 ? extracted : [line.trim()];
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
  const amount = findIndex([
    'so tien',
    'thanh tien',
    'tong tien',
    'tien',
    'bill',
    'hoa don',
    'gia',
    'amount',
    'vnd',
  ]);
  const itemsSummary = findIndex(['mon', 'san pham', 'noi dung', 'chi tiet', 'ghi chu', 'combo', 'items', 'note']);
  const paymentChannel = findIndex(['hinh thuc', 'phuong thuc', 'kenh', 'thanh toan', 'payment', 'method']);

  const matchedHeaderCount = [studentId, donorName, amount, className, itemsSummary, paymentChannel].filter(
    (idx) => idx >= 0,
  ).length;

  if (matchedHeaderCount >= 2 || (studentId >= 0 && amount >= 0)) {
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

  return {
    studentId: -1,
    donorName: -1,
    className: -1,
    amount: -1,
    itemsSummary: -1,
    paymentChannel: -1,
    hasHeader: false,
  };
}

function finalizeDirectBuyerImportRows(
  candidates: {
    rowNumber: number;
    rawPreview: string;
    studentId: string;
    donorName: string;
    className: string;
    amount: number;
    itemsSummary: string;
    paymentChannelRaw: string;
  }[],
  students: StudentRecord[] = [],
  existingContributions: ContributionRecord[] = [],
): DirectBuyerImportResult {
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

  for (const cand of candidates) {
    const studentId = normalizeStudentId(cand.studentId).slice(0, 32);
    const matchedStudent = studentId.length >= 3 ? studentByMssv.get(studentId) || null : null;

    const resolvedName = (cand.donorName.trim() || matchedStudent?.fullName || '').slice(0, 100);
    const resolvedClass = (
      cand.className.trim() ||
      [matchedStudent?.className, matchedStudent?.faculty].filter(Boolean).join(' · ')
    ).slice(0, 80);

    const amount = cand.amount;
    const paymentChannel = detectDirectBuyerPaymentChannel(cand.paymentChannelRaw);
    const channelLabel = paymentChannel === 'vietqr' ? 'Chuyển khoản' : 'Tiền mặt tại quầy';
    const baseSummary = cand.itemsSummary.trim() || 'Ủng hộ trực tiếp tại Sảnh Tòa C';
    const itemsSummary = baseSummary.startsWith('Mua trực tiếp') || baseSummary.startsWith('Ghi nhận trực tiếp')
      ? baseSummary.slice(0, 240)
      : `Mua trực tiếp (${channelLabel}): ${baseSummary}`.slice(0, 240);

    if (studentId.length > 0 && studentId.length < 3) {
      skippedRows.push({
        rowNumber: cand.rowNumber,
        rawPreview: cand.rawPreview,
        reason: 'Mã số sinh viên (MSV) quá ngắn (cần tối thiểu 3 ký tự).',
      });
      continue;
    }

    if (resolvedName.length < 2) {
      skippedRows.push({
        rowNumber: cand.rowNumber,
        rawPreview: cand.rawPreview,
        reason: 'Thiếu Họ và tên (và MSV chưa có trong danh bạ sinh viên).',
      });
      continue;
    }

    if (!Number.isFinite(amount) || amount < MIN_CONTRIBUTION_VND || amount > 500_000_000) {
      skippedRows.push({
        rowNumber: cand.rowNumber,
        rawPreview: cand.rawPreview,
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
      rowId: `direct_row_${cand.rowNumber}_${studentId || 'guest'}`,
      rowNumber: cand.rowNumber,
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

  let colMap = detectDirectBuyerColumns(rows[0]);
  let startIdx = colMap.hasHeader ? 1 : 0;
  // Support spreadsheets that put a title banner row above the real header row
  if (!colMap.hasHeader && rows.length > 1) {
    for (let h = 1; h < Math.min(rows.length, 6); h += 1) {
      const candidate = detectDirectBuyerColumns(rows[h]);
      if (candidate.hasHeader) {
        colMap = candidate;
        startIdx = h + 1;
        break;
      }
    }
  }

  const studentByMssv = new Map<string, StudentRecord>();
  for (const st of students) {
    const norm = normalizeStudentId(st.studentId);
    if (norm) studentByMssv.set(norm, st);
  }

  const candidates: {
    rowNumber: number;
    rawPreview: string;
    studentId: string;
    donorName: string;
    className: string;
    amount: number;
    itemsSummary: string;
    paymentChannelRaw: string;
  }[] = [];

  for (let i = startIdx; i < rows.length; i += 1) {
    const cols = rows[i];
    const rowNumber = i + 1;
    const rawPreview = cols.filter(Boolean).join(' | ').slice(0, 120);

    if (isSummaryOrTotalRow(cols)) {
      continue;
    }

    let rawMsv = '';
    let rawName = '';
    let rawClass = '';
    let rawAmount = '';
    let rawSummary = '';
    let rawChannel = '';

    if (colMap.hasHeader) {
      rawMsv = colMap.studentId >= 0 ? cols[colMap.studentId] || '' : '';
      rawName = colMap.donorName >= 0 ? cols[colMap.donorName] || '' : '';
      rawClass = colMap.className >= 0 ? cols[colMap.className] || '' : '';
      rawAmount = colMap.amount >= 0 ? cols[colMap.amount] || '' : '';
      rawSummary = colMap.itemsSummary >= 0 ? cols[colMap.itemsSummary] || '' : '';
      rawChannel = colMap.paymentChannel >= 0 ? cols[colMap.paymentChannel] || '' : '';

      // If a row under a header is shifted/reordered (e.g., missing MSV or wrong amount cell),
      // fall back to order-independent per-row inference automatically.
      const mappedAmount = parseDirectBuyerAmount(rawAmount);
      const mappedMsvLooksWrong = rawMsv.trim().length > 0 && !isLikelyMsvCell(rawMsv, studentByMssv) && normalizeStudentId(rawMsv).length >= 3 && /\s/.test(rawMsv);
      const mappedNameLooksNumeric = /^\d+$/.test(rawName.trim()) && rawName.trim().length >= 2;
      if (mappedAmount === 0 || mappedMsvLooksWrong || mappedNameLooksNumeric) {
        const inferred = inferDirectBuyerRowFields(cols, studentByMssv);
        const inferredAmount = parseDirectBuyerAmount(inferred.amountRaw);
        if (inferredAmount >= MIN_CONTRIBUTION_VND || mappedMsvLooksWrong || mappedNameLooksNumeric) {
          rawMsv = inferred.studentId || rawMsv;
          rawName = inferred.donorName || (mappedNameLooksNumeric ? '' : rawName);
          rawClass = inferred.className || rawClass;
          rawAmount = inferred.amountRaw || rawAmount;
          rawSummary = inferred.itemsSummary || rawSummary;
          rawChannel = inferred.paymentChannelRaw || rawChannel;
        }
      }
    } else {
      // No header row: always infer every field independently of column order!
      const inferred = inferDirectBuyerRowFields(cols, studentByMssv);
      rawMsv = inferred.studentId;
      rawName = inferred.donorName;
      rawClass = inferred.className;
      rawAmount = inferred.amountRaw;
      rawSummary = inferred.itemsSummary;
      rawChannel = inferred.paymentChannelRaw;
    }

    candidates.push({
      rowNumber,
      rawPreview,
      studentId: rawMsv,
      donorName: rawName,
      className: rawClass,
      amount: parseDirectBuyerAmount(rawAmount),
      itemsSummary: rawSummary,
      paymentChannelRaw: rawChannel,
    });
  }

  return finalizeDirectBuyerImportRows(candidates, students, existingContributions);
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

  const matrix = lines.map((line) => splitFreeFormContributionLine(line));
  return parseDirectBuyersMatrix(matrix, students, existingContributions);
}

export function buildDirectBuyerRowsFromAiExtracted(
  items: AiExtractedContributionItem[],
  students: StudentRecord[] = [],
  existingContributions: ContributionRecord[] = [],
): DirectBuyerImportResult {
  const candidates = items.map((item, idx) => {
    const safeMsv = String(item?.studentId ?? '').trim();
    const safeName = String(item?.donorName ?? '').trim();
    const safeClass = String(item?.className ?? '').trim();
    const rawAmount = item?.amount;
    const safeAmount = typeof rawAmount === 'number' ? Math.round(rawAmount) : parseDirectBuyerAmount(rawAmount);
    const safeNote = String(item?.note ?? '').trim();
    const safeChannel = String(item?.paymentChannel ?? '').trim();
    return {
      rowNumber: idx + 1,
      rawPreview: [safeMsv, safeName, safeClass, safeAmount].filter(Boolean).join(' | ').slice(0, 120),
      studentId: safeMsv,
      donorName: safeName,
      className: safeClass,
      amount: safeAmount,
      itemsSummary: safeNote,
      paymentChannelRaw: safeChannel,
    };
  });

  return finalizeDirectBuyerImportRows(candidates, students, existingContributions);
}

export const DEFAULT_CERTIFICATE_STYLE: CertificateStyleOptions = {
  fontPreset: 'script-gold',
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
  const validFonts: CertificateFontPreset[] = ['script-gold', 'serif-crisp', 'serif-classic', 'sans-bold'];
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

export function formatCertificateClassLine(rawClassOrFaculty: string, fallbackFaculty: string): string {
  const trimmed = (rawClassOrFaculty.trim() || fallbackFaculty.trim()).normalize('NFC');
  if (!trimmed) return '';
  const upper = trimmed.toUpperCase();
  if (upper.startsWith('LỚP:') || upper.startsWith('LOP:')) {
    return upper.replace(/^LOP:/, 'LỚP:');
  }
  if (upper.startsWith('KHOA ') || upper.startsWith('VIỆN ') || upper.startsWith('KHOA/')) {
    return upper;
  }
  return `LỚP: ${upper}`;
}

export function formatCertificateMsvLine(rawStudentId: string): string {
  const trimmed = rawStudentId.trim().normalize('NFC');
  if (!trimmed || trimmed.toLowerCase() === 'khách ủng hộ') {
    return 'NHÀ HẢO TÂM';
  }
  const upper = trimmed.toUpperCase();
  if (upper.startsWith('MSV:')) {
    return upper;
  }
  return `MSV: ${upper}`;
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

