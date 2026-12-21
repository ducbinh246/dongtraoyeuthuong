import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  DEFAULT_CERTIFICATE_CONFIG,
  DEFAULT_PAYMENT_QR_CONFIG,
  SEED_CONTRIBUTIONS,
  SEED_STUDENTS,
} from '../data/campaignData';
import type {
  AdminUserRecord,
  CertificateConfig,
  ContributionRecord,
  ParsedDirectBuyerRow,
  PaymentQrConfig,
  PickupStatus,
  ProofCategory,
  ProofPhotoRecord,
  StudentRecord,
} from '../types/campaign';
import {
  canRevokeAdminEmail,
  generatePickupCode,
  isEmailAuthorizedAdmin,
  isValidAdminEmail,
  MIN_CONTRIBUTION_VND,
  normalizeEmail,
  normalizeStudentId,
} from '../utils/campaignLogic';

const LOCAL_CONTRIBUTIONS_KEY = 'dtyt_local_contributions_v3';
const LOCAL_STUDENTS_KEY = 'dtyt_local_students_v3';
const LOCAL_STATUS_OVERRIDES_KEY = 'dtyt_local_pickup_overrides_v3';
const LOCAL_CERTIFICATE_CONFIG_KEY = 'dtyt_local_certificate_config_v2';
const LOCAL_PAYMENT_QR_KEY = 'dtyt_local_payment_qr_v1';
const LOCAL_DELEGATED_ADMINS_KEY = 'dtyt_local_delegated_admins_v1';
const LOCAL_PROOFS_KEY = 'dtyt_local_proofs_v1';
const LOCAL_HIDDEN_SEED_KEY = 'dtyt_hidden_seed_contributions_v1';

export function isCurrentUserAdmin(delegatedAdmins: AdminUserRecord[] = []): boolean {
  const user = auth.currentUser;
  if (!user) return false;
  return isEmailAuthorizedAdmin(user.email, user.emailVerified, delegatedAdmins);
}

export function loadLocalContributions(): ContributionRecord[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_CONTRIBUTIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalContribution(record: ContributionRecord): void {
  const current = loadLocalContributions().filter((item) => item.id !== record.id);
  const next = [record, ...current].slice(0, 100);
  try {
    window.localStorage.setItem(LOCAL_CONTRIBUTIONS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function removeLocalContribution(id: string): void {
  const next = loadLocalContributions().filter((item) => item.id !== id);
  try {
    window.localStorage.setItem(LOCAL_CONTRIBUTIONS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadHiddenContributionIds(): string[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_HIDDEN_SEED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveHiddenContributionId(id: string): string[] {
  const next = Array.from(new Set([...loadHiddenContributionIds(), id]));
  try {
    window.localStorage.setItem(LOCAL_HIDDEN_SEED_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function loadLocalStatusOverrides(): Record<string, PickupStatus> {
  try {
    const raw = window.localStorage.getItem(LOCAL_STATUS_OVERRIDES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveLocalStatusOverride(id: string, status: PickupStatus): void {
  const current = loadLocalStatusOverrides();
  current[id] = status;
  try {
    window.localStorage.setItem(LOCAL_STATUS_OVERRIDES_KEY, JSON.stringify(current));
  } catch {
    // Ignore
  }
}

export function loadLocalStudents(): StudentRecord[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_STUDENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalStudents(records: StudentRecord[]): StudentRecord[] {
  const merged = mergeStudents(loadLocalStudents(), records);
  try {
    window.localStorage.setItem(LOCAL_STUDENTS_KEY, JSON.stringify(merged));
  } catch {
    // Ignore
  }
  return merged;
}


export function loadLocalCertificateConfig(): CertificateConfig {
  try {
    const raw = window.localStorage.getItem(LOCAL_CERTIFICATE_CONFIG_KEY);
    if (!raw) return DEFAULT_CERTIFICATE_CONFIG;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return DEFAULT_CERTIFICATE_CONFIG;
    return {
      signatureDataUrl: typeof parsed.signatureDataUrl === 'string' ? parsed.signatureDataUrl : '',
      signerName: typeof parsed.signerName === 'string' ? parsed.signerName : '',
      signerRole: typeof parsed.signerRole === 'string' ? parsed.signerRole : '',
      updatedAtIso: typeof parsed.updatedAtIso === 'string' ? parsed.updatedAtIso : undefined,
    };
  } catch {
    return DEFAULT_CERTIFICATE_CONFIG;
  }
}

export function saveLocalCertificateConfig(config: CertificateConfig): void {
  try {
    window.localStorage.setItem(LOCAL_CERTIFICATE_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLocalPaymentQrConfig(): PaymentQrConfig {
  try {
    const raw = window.localStorage.getItem(LOCAL_PAYMENT_QR_KEY);
    if (!raw) return DEFAULT_PAYMENT_QR_CONFIG;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return DEFAULT_PAYMENT_QR_CONFIG;
    return {
      qrImageDataUrl: typeof parsed.qrImageDataUrl === 'string' ? parsed.qrImageDataUrl : '',
      bankName:
        typeof parsed.bankName === 'string' && parsed.bankName.trim()
          ? parsed.bankName
          : DEFAULT_PAYMENT_QR_CONFIG.bankName,
      accountNumber:
        typeof parsed.accountNumber === 'string' && parsed.accountNumber.trim()
          ? parsed.accountNumber
          : DEFAULT_PAYMENT_QR_CONFIG.accountNumber,
      accountHolder:
        typeof parsed.accountHolder === 'string' && parsed.accountHolder.trim()
          ? parsed.accountHolder
          : DEFAULT_PAYMENT_QR_CONFIG.accountHolder,
      updatedAtIso: typeof parsed.updatedAtIso === 'string' ? parsed.updatedAtIso : undefined,
    };
  } catch {
    return DEFAULT_PAYMENT_QR_CONFIG;
  }
}

export function saveLocalPaymentQrConfig(config: PaymentQrConfig): void {
  try {
    window.localStorage.setItem(LOCAL_PAYMENT_QR_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLocalDelegatedAdmins(): AdminUserRecord[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_DELEGATED_ADMINS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalDelegatedAdmins(admins: AdminUserRecord[]): void {
  try {
    window.localStorage.setItem(LOCAL_DELEGATED_ADMINS_KEY, JSON.stringify(admins));
  } catch {
    // Ignore storage quota errors
  }
}

export function mergeAdmins(
  remoteAdmins: AdminUserRecord[],
  localAdmins: AdminUserRecord[],
): AdminUserRecord[] {
  const byEmail = new Map<string, AdminUserRecord>();
  const superEmail = normalizeEmail(BOOTSTRAPPED_ADMIN_EMAIL);

  byEmail.set(superEmail, {
    email: superEmail,
    displayName: 'Quản trị viên chính (Ban Tổ Chức)',
    isSuperAdmin: true,
    createdAtIso: '2026-12-01T00:00:00.000Z',
    source: 'bootstrap',
  });

  for (const item of localAdmins) {
    const email = normalizeEmail(item.email);
    if (email && email !== superEmail) {
      byEmail.set(email, { ...item, email, isSuperAdmin: false });
    }
  }

  for (const item of remoteAdmins) {
    const email = normalizeEmail(item.email);
    if (email && email !== superEmail) {
      byEmail.set(email, { ...item, email, isSuperAdmin: false, source: 'firestore' });
    }
  }

  return Array.from(byEmail.values()).sort((a, b) => {
    if (a.isSuperAdmin) return -1;
    if (b.isSuperAdmin) return 1;
    return b.createdAtIso.localeCompare(a.createdAtIso);
  });
}

export function mergeStudents(
  baseList: StudentRecord[],
  incoming: StudentRecord[],
): StudentRecord[] {
  const map = new Map<string, StudentRecord>();
  for (const s of baseList) {
    map.set(normalizeStudentId(s.studentId), s);
  }
  for (const s of incoming) {
    map.set(normalizeStudentId(s.studentId), s);
  }
  return Array.from(map.values());
}

export function mergeContributions(
  firestoreItems: ContributionRecord[],
  localItems: ContributionRecord[],
  statusOverrides: Record<string, PickupStatus>,
  hiddenIds: string[] = [],
): ContributionRecord[] {
  const hiddenSet = new Set(hiddenIds);
  const byId = new Map<string, ContributionRecord>();
  const existingMsvs = new Set<string>();

  for (const local of localItems) {
    if (hiddenSet.has(local.id)) continue;
    byId.set(local.id, local);
    const norm = normalizeStudentId(local.studentId);
    if (norm) existingMsvs.add(norm);
  }
  for (const remote of firestoreItems) {
    if (hiddenSet.has(remote.id)) continue;
    byId.set(remote.id, remote);
    const norm = normalizeStudentId(remote.studentId);
    if (norm) existingMsvs.add(norm);
  }
  for (const seed of SEED_CONTRIBUTIONS) {
    if (hiddenSet.has(seed.id)) continue;
    const norm = normalizeStudentId(seed.studentId);
    if (norm && existingMsvs.has(norm)) continue;
    if (!byId.has(seed.id)) {
      byId.set(seed.id, seed);
    }
  }

  return Array.from(byId.values())
    .map((item) => {
      const override = statusOverrides[item.id];
      return override && item.source !== 'firestore'
        ? { ...item, pickupStatus: override }
        : item;
    })
    .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
}

function timestampToIso(val: unknown): string {
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as Timestamp).toDate === 'function') {
    return (val as Timestamp).toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export function subscribePublicContributions(
  onData: (records: ContributionRecord[]) => void,
  onSyncError?: (message: string) => void,
): () => void {
  const path = 'contributions';
  const liveQuery = query(
    collection(db, path),
    where('isPublic', '==', true),
    limit(500),
  );

  return onSnapshot(
    liveQuery,
    (snapshot) => {
      const records: ContributionRecord[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          donorName: String(data.donorName || ''),
          studentId: String(data.studentId || ''),
          className: String(data.className || ''),
          amount: Number(data.amount || 0),
          type: data.type === 'preorder' ? 'preorder' : 'donation',
          itemsSummary: String(data.itemsSummary || ''),
          pickupCode: String(data.pickupCode || ''),
          pickupStatus:
            data.pickupStatus === 'picked_up' || data.pickupStatus === 'direct_donation'
              ? data.pickupStatus
              : 'paid_waiting_pickup',
          paymentMethod:
            data.paymentMethod === 'momo' || data.paymentMethod === 'vnpay'
              ? data.paymentMethod
              : 'vietqr',
          message: String(data.message || ''),
          isPublic: Boolean(data.isPublic),
          ownerUid: String(data.ownerUid || ''),
          createdAtIso: timestampToIso(data.createdAt),
          source: 'firestore',
        };
      });
      onData(records);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onSyncError) {
          onSyncError(wrapped instanceof Error ? wrapped.message : String(wrapped));
        }
      }
    },
  );
}

export function subscribeCampaignSetting<T>(
  settingId: 'certificate' | 'payment',
  onData: (payload: T) => void,
): () => void {
  const docRef = doc(db, 'settings', settingId);
  return onSnapshot(
    docRef,
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      if (typeof data.payloadJson !== 'string') return;
      try {
        const parsed = JSON.parse(data.payloadJson) as T;
        onData(parsed);
      } catch {
        // Ignore malformed cloud JSON
      }
    },
    () => {
      // Gracefully fall back to local storage when offline
    },
  );
}

export async function checkCurrentUserCloudAdminDoc(email: string): Promise<boolean> {
  const normalized = normalizeEmail(email);
  if (!isValidAdminEmail(normalized)) return false;
  if (normalized === normalizeEmail(BOOTSTRAPPED_ADMIN_EMAIL)) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', normalized));
    return snap.exists();
  } catch {
    return false;
  }
}

export function subscribeDelegatedAdmins(
  onData: (admins: AdminUserRecord[]) => void,
): () => void {
  const adminsQuery = query(collection(db, 'admins'), limit(100));
  return onSnapshot(
    adminsQuery,
    (snapshot) => {
      const records: AdminUserRecord[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          email: normalizeEmail(String(data.email || docSnap.id)),
          displayName: String(data.displayName || ''),
          addedBy: String(data.addedBy || ''),
          isSuperAdmin: false,
          createdAtIso: timestampToIso(data.createdAt),
          source: 'firestore',
        };
      });
      onData(records);
    },
    () => {
      // Only authorized admins can list /admins; ignore permission errors for standard users
    },
  );
}

export async function grantAdminRole(
  rawEmail: string,
  displayName: string,
  delegatedAdmins: AdminUserRecord[],
): Promise<{ record: AdminUserRecord; syncedToCloud: boolean }> {
  const email = normalizeEmail(rawEmail);
  if (!isValidAdminEmail(email)) {
    throw new Error('Email không hợp lệ. Vui lòng nhập đúng định dạng email tài khoản.');
  }

  const cleanName = displayName.trim().slice(0, 100) || 'Quản trị viên Ban Tổ Chức';
  const nowIso = new Date().toISOString();
  const user = auth.currentUser;

  const nextRecord: AdminUserRecord = {
    email,
    displayName: cleanName,
    addedBy: user?.uid || 'local-admin',
    isSuperAdmin: false,
    createdAtIso: nowIso,
    source: 'local',
  };

  if (user && isCurrentUserAdmin(delegatedAdmins)) {
    const path = `admins/${email}`;
    try {
      await setDoc(doc(db, 'admins', email), {
        email,
        displayName: cleanName,
        addedBy: user.uid,
        createdAt: serverTimestamp(),
      });
      return {
        record: { ...nextRecord, source: 'firestore' },
        syncedToCloud: true,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  const currentLocal = loadLocalDelegatedAdmins().filter((a) => normalizeEmail(a.email) !== email);
  saveLocalDelegatedAdmins([nextRecord, ...currentLocal]);
  return { record: nextRecord, syncedToCloud: false };
}

export async function revokeAdminRole(
  rawEmail: string,
  delegatedAdmins: AdminUserRecord[],
): Promise<{ syncedToCloud: boolean }> {
  const email = normalizeEmail(rawEmail);
  if (!canRevokeAdminEmail(email)) {
    throw new Error('Không thể hủy bỏ tư cách của Quản trị viên chính mặc định.');
  }

  const currentLocal = loadLocalDelegatedAdmins().filter((a) => normalizeEmail(a.email) !== email);
  saveLocalDelegatedAdmins(currentLocal);

  const user = auth.currentUser;
  if (user && isCurrentUserAdmin(delegatedAdmins)) {
    const path = `admins/${email}`;
    try {
      await deleteDoc(doc(db, 'admins', email));
      return { syncedToCloud: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  return { syncedToCloud: false };
}


export async function saveCertificateConfig(
  nextConfig: CertificateConfig,
  delegatedAdmins: AdminUserRecord[] = [],
): Promise<{ syncedToCloud: boolean }> {
  const sanitized: CertificateConfig = {
    signatureDataUrl: nextConfig.signatureDataUrl.slice(0, 150_000),
    signerName: nextConfig.signerName.trim().slice(0, 80),
    signerRole: nextConfig.signerRole.trim().slice(0, 100),
    updatedAtIso: new Date().toISOString(),
  };
  saveLocalCertificateConfig(sanitized);

  const user = auth.currentUser;
  if (user && isCurrentUserAdmin(delegatedAdmins)) {
    const serialized = JSON.stringify(sanitized);
    if (serialized.length <= 440_000) {
      const path = 'settings/certificate';
      try {
        await setDoc(doc(db, 'settings', 'certificate'), {
          kind: 'certificate',
          payloadJson: serialized,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        });
        return { syncedToCloud: true };
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    }
  }
  return { syncedToCloud: false };
}

export async function savePaymentQrConfig(
  nextConfig: PaymentQrConfig,
  delegatedAdmins: AdminUserRecord[] = [],
): Promise<{ syncedToCloud: boolean }> {
  const sanitized: PaymentQrConfig = {
    qrImageDataUrl: nextConfig.qrImageDataUrl.slice(0, 400_000),
    bankName: nextConfig.bankName.trim().slice(0, 120) || DEFAULT_PAYMENT_QR_CONFIG.bankName,
    accountNumber:
      nextConfig.accountNumber.trim().slice(0, 40) || DEFAULT_PAYMENT_QR_CONFIG.accountNumber,
    accountHolder:
      nextConfig.accountHolder.trim().slice(0, 100) || DEFAULT_PAYMENT_QR_CONFIG.accountHolder,
    updatedAtIso: new Date().toISOString(),
  };
  saveLocalPaymentQrConfig(sanitized);

  const user = auth.currentUser;
  if (user && isCurrentUserAdmin(delegatedAdmins)) {
    const serialized = JSON.stringify(sanitized);
    if (serialized.length <= 440_000) {
      const path = 'settings/payment';
      try {
        await setDoc(doc(db, 'settings', 'payment'), {
          kind: 'payment',
          payloadJson: serialized,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        });
        return { syncedToCloud: true };
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    }
  }
  return { syncedToCloud: false };
}

export async function processPaymentQrImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh QR.'));
    reader.onload = () => {
      const rawUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('Tệp ảnh QR không hợp lệ.'));
      img.onload = () => {
        const maxSide = 760;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const width = Math.max(120, Math.round(img.width * scale));
        const height = Math.max(120, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.88);
        resolve(compressed);
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

export async function createContributionRecord(
  record: Omit<ContributionRecord, 'id' | 'ownerUid' | 'createdAtIso' | 'source'>,
): Promise<{ savedRecord: ContributionRecord; syncedToCloud: boolean }> {
  const docId = `contrib_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const user = auth.currentUser;
  const nowIso = new Date().toISOString();

  const sanitizedStudentId = normalizeStudentId(record.studentId).slice(0, 32);
  const sanitizedDonorName = record.donorName.trim().slice(0, 100);
  const sanitizedClassName = record.className.trim().slice(0, 80);
  const sanitizedItemsSummary = record.itemsSummary.trim().slice(0, 240);
  const sanitizedMessage = record.message.trim().slice(0, 240);
  const sanitizedPickupCode = record.pickupCode.trim().toUpperCase().slice(0, 24);
  const sanitizedAmount = Math.min(500_000_000, Math.max(MIN_CONTRIBUTION_VND, Math.round(record.amount)));

  if (user && user.emailVerified) {
    const path = `contributions/${docId}`;
    try {
      await setDoc(doc(db, 'contributions', docId), {
        donorName: sanitizedDonorName,
        studentId: sanitizedStudentId,
        className: sanitizedClassName,
        amount: sanitizedAmount,
        type: record.type,
        itemsSummary: sanitizedItemsSummary,
        pickupCode: sanitizedPickupCode,
        pickupStatus: record.type === 'preorder' ? 'paid_waiting_pickup' : 'direct_donation',
        paymentMethod: record.paymentMethod,
        message: sanitizedMessage,
        isPublic: true,
        ownerUid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const savedRecord: ContributionRecord = {
        ...record,
        id: docId,
        donorName: sanitizedDonorName,
        studentId: sanitizedStudentId,
        className: sanitizedClassName,
        amount: sanitizedAmount,
        itemsSummary: sanitizedItemsSummary,
        pickupCode: sanitizedPickupCode,
        pickupStatus: record.type === 'preorder' ? 'paid_waiting_pickup' : 'direct_donation',
        message: sanitizedMessage,
        isPublic: true,
        ownerUid: user.uid,
        createdAtIso: nowIso,
        source: 'firestore',
      };
      return { savedRecord, syncedToCloud: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  const localRecord: ContributionRecord = {
    ...record,
    id: docId,
    donorName: sanitizedDonorName,
    studentId: sanitizedStudentId,
    className: sanitizedClassName,
    amount: sanitizedAmount,
    itemsSummary: sanitizedItemsSummary,
    pickupCode: sanitizedPickupCode,
    pickupStatus: record.type === 'preorder' ? 'paid_waiting_pickup' : 'direct_donation',
    message: sanitizedMessage,
    isPublic: true,
    ownerUid: 'guest',
    createdAtIso: nowIso,
    source: 'local',
  };
  saveLocalContribution(localRecord);
  return { savedRecord: localRecord, syncedToCloud: false };
}

/**
 * Records an in-person direct booth purchase by an authorized Admin/volunteer.
 * Complies with existing Firestore create rules (starts as paid_waiting_pickup,
 * then immediately marks picked_up since items are handed over in person).
 */
export async function recordDirectBoothPurchase(
  record: Omit<ContributionRecord, 'id' | 'ownerUid' | 'createdAtIso' | 'source' | 'pickupStatus' | 'isPublic'>,
  delegatedAdmins: AdminUserRecord[] = [],
): Promise<{ savedRecord: ContributionRecord; syncedToCloud: boolean }> {
  const { savedRecord, syncedToCloud } = await createContributionRecord({
    ...record,
    pickupStatus: record.type === 'preorder' ? 'paid_waiting_pickup' : 'direct_donation',
    isPublic: true,
  });

  if (record.type === 'preorder') {
    if (syncedToCloud && isCurrentUserAdmin(delegatedAdmins)) {
      try {
        await updateDoc(doc(db, 'contributions', savedRecord.id), {
          pickupStatus: 'picked_up',
          updatedAt: serverTimestamp(),
        });
        return {
          savedRecord: { ...savedRecord, pickupStatus: 'picked_up' },
          syncedToCloud: true,
        };
      } catch {
        // Record is still safely saved in cloud as paid_waiting_pickup
        return { savedRecord, syncedToCloud: true };
      }
    }
    const pickedUpLocal: ContributionRecord = { ...savedRecord, pickupStatus: 'picked_up' };
    saveLocalContribution(pickedUpLocal);
    return { savedRecord: pickedUpLocal, syncedToCloud: false };
  }

  return { savedRecord, syncedToCloud };
}

export async function markOrderPickedUp(
  contribution: ContributionRecord,
  delegatedAdmins: AdminUserRecord[] = [],
): Promise<{ syncedToCloud: boolean }> {
  if (contribution.source === 'firestore' && isCurrentUserAdmin(delegatedAdmins)) {
    const path = `contributions/${contribution.id}`;
    try {
      await updateDoc(doc(db, 'contributions', contribution.id), {
        pickupStatus: 'picked_up',
        updatedAt: serverTimestamp(),
      });
      return { syncedToCloud: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  saveLocalStatusOverride(contribution.id, 'picked_up');
  return { syncedToCloud: false };
}

export async function deleteContributionRecord(
  contribution: ContributionRecord,
  delegatedAdmins: AdminUserRecord[] = [],
): Promise<{ syncedToCloud: boolean; hiddenLocally: boolean }> {
  if (!isCurrentUserAdmin(delegatedAdmins)) {
    throw new Error('Chỉ Quản trị viên mới có quyền xóa người trong danh sách ủng hộ.');
  }

  if (contribution.source === 'firestore') {
    const path = `contributions/${contribution.id}`;
    try {
      await deleteDoc(doc(db, 'contributions', contribution.id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
    removeLocalContribution(contribution.id);
    return { syncedToCloud: true, hiddenLocally: false };
  }

  if (contribution.source === 'local') {
    removeLocalContribution(contribution.id);
    return { syncedToCloud: false, hiddenLocally: false };
  }

  saveHiddenContributionId(contribution.id);
  return { syncedToCloud: false, hiddenLocally: true };
}

export async function fetchStudentFromCloudByMssv(
  rawMssv: string,
): Promise<StudentRecord | null> {
  const normalized = normalizeStudentId(rawMssv);
  if (normalized.length < 3 || normalized.length > 32) return null;
  const path = `students/${normalized}`;
  try {
    const snap = await getDoc(doc(db, 'students', normalized));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      studentId: String(data.studentId || normalized),
      fullName: String(data.fullName || ''),
      className: String(data.className || ''),
      faculty: String(data.faculty || ''),
      updatedAtIso: timestampToIso(data.updatedAt),
      source: 'firestore',
    };
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.GET, path);
    } catch {
      return null;
    }
  }
}

export async function uploadStudentsDirectory(
  records: StudentRecord[],
  delegatedAdmins: AdminUserRecord[] = [],
): Promise<{ count: number; syncedToCloud: boolean }> {
  const sanitized = records.map((s) => ({
    studentId: normalizeStudentId(s.studentId).slice(0, 32),
    fullName: s.fullName.trim().slice(0, 100),
    className: s.className.trim().slice(0, 80),
    faculty: s.faculty.trim().slice(0, 100),
    updatedAtIso: new Date().toISOString(),
  }));

  if (isCurrentUserAdmin(delegatedAdmins) && sanitized.length > 0) {
    const path = 'students';
    try {
      for (let i = 0; i < sanitized.length; i += 400) {
        const batch = writeBatch(db);
        const chunk = sanitized.slice(i, i + 400);
        for (const student of chunk) {
          batch.set(doc(db, 'students', student.studentId), {
            studentId: student.studentId,
            fullName: student.fullName,
            className: student.className,
            faculty: student.faculty,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }
      saveLocalStudents(sanitized.map((s) => ({ ...s, source: 'firestore' })));
      return { count: sanitized.length, syncedToCloud: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  saveLocalStudents(sanitized.map((s) => ({ ...s, source: 'local' })));
  return { count: sanitized.length, syncedToCloud: false };
}

export function getInitialStudents(): StudentRecord[] {
  return mergeStudents(SEED_STUDENTS, loadLocalStudents());
}

/**
 * Batch-imports parsed direct booth buyer rows (from Excel/CSV upload).
 * Commits via Firestore writeBatch when signed in as verified admin,
 * otherwise stores cleanly in localStorage fallback.
 */
export async function batchRecordDirectBoothPurchases(
  rows: ParsedDirectBuyerRow[],
  delegatedAdmins: AdminUserRecord[] = [],
): Promise<{ savedRecords: ContributionRecord[]; count: number; syncedToCloud: boolean }> {
  if (rows.length === 0) {
    return { savedRecords: [], count: 0, syncedToCloud: false };
  }

  const user = auth.currentUser;
  const nowIso = new Date().toISOString();
  const baseStamp = Date.now();
  const isCloudAdmin = Boolean(user && user.emailVerified && isCurrentUserAdmin(delegatedAdmins));

  const prepared: ContributionRecord[] = rows.map((row, index) => {
    const docId = `direct_${baseStamp}_${index}_${Math.random().toString(36).slice(2, 7)}`;
    const pickupCode = generatePickupCode('DTYT');
    return {
      id: docId,
      donorName: row.donorName.trim().slice(0, 100),
      studentId: normalizeStudentId(row.studentId).slice(0, 32),
      className: row.className.trim().slice(0, 80),
      amount: Math.min(500_000_000, Math.max(MIN_CONTRIBUTION_VND, Math.round(row.amount))),
      type: 'preorder',
      itemsSummary: row.itemsSummary.trim().slice(0, 240) || 'Mua trực tiếp tại gian hàng Sảnh Tòa C',
      pickupCode,
      pickupStatus: 'picked_up',
      paymentMethod: 'vietqr',
      message: 'Mua trực tiếp tại gian hàng Đông trao yêu thương (nhập từ danh sách)',
      isPublic: true,
      ownerUid: isCloudAdmin && user ? user.uid : 'local-admin',
      createdAtIso: nowIso,
      source: isCloudAdmin ? 'firestore' : 'local',
    };
  });

  if (isCloudAdmin && user) {
    const path = 'contributions';
    try {
      for (let i = 0; i < prepared.length; i += 400) {
        const batch = writeBatch(db);
        const chunk = prepared.slice(i, i + 400);
        for (const item of chunk) {
          batch.set(doc(db, 'contributions', item.id), {
            donorName: item.donorName,
            studentId: item.studentId,
            className: item.className,
            amount: item.amount,
            type: 'preorder',
            itemsSummary: item.itemsSummary,
            pickupCode: item.pickupCode,
            pickupStatus: 'picked_up',
            paymentMethod: item.paymentMethod,
            message: item.message,
            isPublic: true,
            ownerUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }
      return { savedRecords: prepared, count: prepared.length, syncedToCloud: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  const existingLocal = loadLocalContributions();
  const nextLocal = [...prepared, ...existingLocal].slice(0, 500);
  try {
    window.localStorage.setItem(LOCAL_CONTRIBUTIONS_KEY, JSON.stringify(nextLocal));
  } catch {
    // Ignore storage quota errors
  }

  return { savedRecords: prepared, count: prepared.length, syncedToCloud: false };
}

export function loadLocalProofPhotos(): ProofPhotoRecord[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_PROOFS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalProofPhotos(proofs: ProofPhotoRecord[]): void {
  try {
    window.localStorage.setItem(LOCAL_PROOFS_KEY, JSON.stringify(proofs.slice(0, 40)));
  } catch {
    // Ignore storage quota errors
  }
}

export function mergeProofPhotos(
  remoteProofs: ProofPhotoRecord[],
  localProofs: ProofPhotoRecord[],
): ProofPhotoRecord[] {
  const byId = new Map<string, ProofPhotoRecord>();
  for (const local of localProofs) {
    byId.set(local.id, local);
  }
  for (const remote of remoteProofs) {
    byId.set(remote.id, remote);
  }
  return Array.from(byId.values()).sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
}

export function subscribeProofPhotos(
  onData: (proofs: ProofPhotoRecord[]) => void,
  onSyncError?: (message: string) => void,
): () => void {
  const path = 'proofs';
  const liveQuery = query(
    collection(db, path),
    where('isPublic', '==', true),
    limit(100),
  );

  return onSnapshot(
    liveQuery,
    (snapshot) => {
      const records: ProofPhotoRecord[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        const cat = data.category;
        const category: ProofCategory =
          cat === 'handover' || cat === 'finance' || cat === 'booth' ? cat : 'other';
        return {
          id: docSnap.id,
          title: String(data.title || ''),
          caption: String(data.caption || ''),
          category,
          dateLabel: String(data.dateLabel || ''),
          amountLabel: String(data.amountLabel || ''),
          imageDataUrl: String(data.imageDataUrl || ''),
          isPublic: Boolean(data.isPublic),
          uploadedBy: String(data.uploadedBy || ''),
          createdAtIso: timestampToIso(data.createdAt),
          source: 'firestore',
        };
      });
      onData(records);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onSyncError) {
          onSyncError(wrapped instanceof Error ? wrapped.message : String(wrapped));
        }
      }
    },
  );
}

export async function createProofPhotoRecord(
  input: {
    title: string;
    caption: string;
    category: ProofCategory;
    dateLabel: string;
    amountLabel: string;
    imageDataUrl: string;
  },
  delegatedAdmins: AdminUserRecord[] = [],
): Promise<{ savedRecord: ProofPhotoRecord; syncedToCloud: boolean }> {
  const docId = `proof_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const nowIso = new Date().toISOString();
  const user = auth.currentUser;

  const cleanTitle = input.title.trim().slice(0, 120);
  if (cleanTitle.length < 2) {
    throw new Error('Vui lòng nhập tiêu đề ảnh minh chứng (tối thiểu 2 ký tự).');
  }
  if (!input.imageDataUrl || input.imageDataUrl.length < 20 || input.imageDataUrl.length > 440_000) {
    throw new Error('Ảnh minh chứng chưa hợp lệ hoặc dung lượng quá lớn.');
  }

  const cleanCaption = input.caption.trim().slice(0, 320);
  const cleanDate = input.dateLabel.trim().slice(0, 60);
  const cleanAmount = input.amountLabel.trim().slice(0, 60);

  if (user && user.emailVerified && isCurrentUserAdmin(delegatedAdmins)) {
    const path = `proofs/${docId}`;
    try {
      await setDoc(doc(db, 'proofs', docId), {
        title: cleanTitle,
        caption: cleanCaption,
        category: input.category,
        dateLabel: cleanDate,
        amountLabel: cleanAmount,
        imageDataUrl: input.imageDataUrl,
        isPublic: true,
        uploadedBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      return {
        savedRecord: {
          id: docId,
          title: cleanTitle,
          caption: cleanCaption,
          category: input.category,
          dateLabel: cleanDate,
          amountLabel: cleanAmount,
          imageDataUrl: input.imageDataUrl,
          isPublic: true,
          uploadedBy: user.uid,
          createdAtIso: nowIso,
          source: 'firestore',
        },
        syncedToCloud: true,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  const localRecord: ProofPhotoRecord = {
    id: docId,
    title: cleanTitle,
    caption: cleanCaption,
    category: input.category,
    dateLabel: cleanDate,
    amountLabel: cleanAmount,
    imageDataUrl: input.imageDataUrl,
    isPublic: true,
    uploadedBy: user?.uid || 'local-admin',
    createdAtIso: nowIso,
    source: 'local',
  };
  const current = loadLocalProofPhotos().filter((p) => p.id !== docId);
  saveLocalProofPhotos([localRecord, ...current]);
  return { savedRecord: localRecord, syncedToCloud: false };
}

export async function deleteProofPhotoRecord(
  proof: ProofPhotoRecord,
  delegatedAdmins: AdminUserRecord[] = [],
): Promise<{ syncedToCloud: boolean }> {
  const remainingLocal = loadLocalProofPhotos().filter((p) => p.id !== proof.id);
  saveLocalProofPhotos(remainingLocal);

  if (proof.source === 'firestore' && isCurrentUserAdmin(delegatedAdmins)) {
    const path = `proofs/${proof.id}`;
    try {
      await deleteDoc(doc(db, 'proofs', proof.id));
      return { syncedToCloud: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
  return { syncedToCloud: false };
}
