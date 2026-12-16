import React, { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { motion } from 'motion/react';
import {
  Award,
  Camera,
  Check,
  Download,
  FileSpreadsheet,
  Lock,
  LogIn,
  LogOut,
  PenLine,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  BANK_TRANSFER_INFO,
  BOOTSTRAPPED_ADMIN_EMAIL,
  CAMPAIGN_ASSETS,
  CAMPAIGN_FACULTY,
  CAMPAIGN_NAME,
  CAMPAIGN_UNIVERSITY,
  DEFAULT_PAYMENT_QR_CONFIG,
} from '../data/campaignData';
import type {
  AdminUserRecord,
  AppRoleMode,
  CampaignProduct,
  CertificateConfig,
  ContributionRecord,
  MenuAdminState,
  MenuCategory,
  ParsedDirectBuyerRow,
  PaymentQrConfig,
  ProofCategory,
  ProofPhotoRecord,
  StudentRecord,
} from '../types/campaign';
import {
  canRevokeAdminEmail,
  CERTIFICATE_THRESHOLD_VND,
  formatVnd,
  getAmountRemainingForCertificate,
  isEligibleForCertificate,
  isValidAdminEmail,
  lookupByStudentOrCode,
  lookupCertificateByStudentId,
  MIN_CONTRIBUTION_VND,
  normalizeEmail,
  normalizeStudentId,
  parseDirectBuyersMatrix,
  parseDirectBuyersText,
  parseStudentDirectoryText,
} from '../utils/campaignLogic';
import { processProofImageFile, processSignatureImageFile } from '../utils/certificateCanvas';
import { fetchStudentFromCloudByMssv, processPaymentQrImageFile } from '../services/campaignStore';
import { PROOF_CATEGORY_LABELS } from './ProofGallerySection';

export type AdminSubTab = 'lookup' | 'direct_sale' | 'proofs' | 'menu' | 'qr_cert' | 'admins_students';

interface AdminPortalSectionProps {
  activeSubTab: AdminSubTab;
  onSubTabChange: (tab: AdminSubTab) => void;
  students: StudentRecord[];
  contributions: ContributionRecord[];
  products: CampaignProduct[];
  menuAdminState: MenuAdminState;
  certificateConfig: CertificateConfig;
  paymentQrConfig: PaymentQrConfig;
  adminRoster: AdminUserRecord[];
  currentUser: User | null;
  isAuthorizedAdmin: boolean;
  roleMode: AppRoleMode;
  authError: string | null;
  onSignInGoogle: () => void;
  onSignOut: () => void;
  onSwitchToUserMode: () => void;
  onUploadStudents: (records: StudentRecord[]) => Promise<{ count: number; syncedToCloud: boolean }>;
  onMarkPickedUp: (contribution: ContributionRecord) => Promise<void>;
  onViewCertificate: (contribution: ContributionRecord) => void;
  onSaveMenuAdminState: (nextState: MenuAdminState) => Promise<{ syncedToCloud: boolean }>;
  onSaveCertificateConfig: (nextConfig: CertificateConfig) => Promise<{ syncedToCloud: boolean }>;
  onSavePaymentQrConfig: (nextConfig: PaymentQrConfig) => Promise<{ syncedToCloud: boolean }>;
  onGrantAdmin: (email: string, displayName: string) => Promise<{ syncedToCloud: boolean }>;
  onRevokeAdmin: (email: string) => Promise<{ syncedToCloud: boolean }>;
  onRecordDirectPurchase: (payload: {
    donorName: string;
    studentId: string;
    className: string;
    amount: number;
    itemsSummary: string;
    paymentChannel: 'cash' | 'vietqr';
  }) => Promise<{ savedRecord: ContributionRecord; syncedToCloud: boolean }>;
  onBatchImportDirectBuyers: (
    rows: ParsedDirectBuyerRow[],
  ) => Promise<{ savedRecords: ContributionRecord[]; count: number; syncedToCloud: boolean }>;
  proofPhotos: ProofPhotoRecord[];
  onCreateProofPhoto: (input: {
    title: string;
    caption: string;
    category: ProofCategory;
    dateLabel: string;
    amountLabel: string;
    imageDataUrl: string;
  }) => Promise<{ savedRecord: ProofPhotoRecord; syncedToCloud: boolean }>;
  onDeleteProofPhoto: (proof: ProofPhotoRecord) => Promise<{ syncedToCloud: boolean }>;
}

const SAMPLE_CSV = [
  'MSV,Họ và tên,Lớp,Khoa',
  '7163101181,Hoàng Thị Bích Ngọc,K16-KT01,Khoa Kinh tế',
  '7163101025,Nguyễn Minh Anh,K16-KT02,Khoa Kinh tế',
  '7173101063,Vũ Khánh Linh,K17-KT01,Khoa Kinh tế',
].join('\n');

const SAMPLE_DIRECT_BUYERS_ROWS = [
  ['MSV', 'Họ và tên', 'Lớp', 'Số tiền', 'Món đã mua', 'Hình thức'],
  ['71731011001', 'Lê Bá Quang Anh', 'DAUTHAU17A', '55000', '1 Combo Ấm Áp', 'Tiền mặt'],
  ['71731011050', '', '', '30000', '2 Trà thái xanh', 'Chuyển khoản QR'],
  ['71731011100', 'Lê Thị Lan Anh', 'KTNNL17A', '65000', '1 Combo Ấm Áp + 2 Cá bò', 'Tiền mặt'],
];

const CATEGORY_LABELS: Record<MenuCategory, string> = {
  food: 'Đồ ăn',
  drink: 'Đồ uống',
  gift: 'Quà tặng',
};

export function AdminPortalSection({
  activeSubTab,
  onSubTabChange,
  students,
  contributions,
  products,
  menuAdminState,
  certificateConfig,
  paymentQrConfig,
  adminRoster,
  currentUser,
  isAuthorizedAdmin,
  authError,
  onSignInGoogle,
  onSignOut,
  onSwitchToUserMode,
  onUploadStudents,
  onMarkPickedUp,
  onViewCertificate,
  onSaveMenuAdminState,
  onSaveCertificateConfig,
  onSavePaymentQrConfig,
  onGrantAdmin,
  onRevokeAdmin,
  onRecordDirectPurchase,
  onBatchImportDirectBuyers,
  proofPhotos,
  onCreateProofPhoto,
  onDeleteProofPhoto,
}: AdminPortalSectionProps) {
  // Sub-tab 1: Admin Order & Student Lookup state
  const [queryText, setQueryText] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [cloudStudentMatch, setCloudStudentMatch] = useState<StudentRecord | null>(null);
  const [searchingCloud, setSearchingCloud] = useState(false);

  // Sub-tab 2: Direct Booth Purchase POS state (mua trực tiếp tại quầy -> lưu MSV để SV tra chứng nhận)
  const [directMsv, setDirectMsv] = useState('');
  const [directName, setDirectName] = useState('');
  const [directClass, setDirectClass] = useState('');
  const [directAmount, setDirectAmount] = useState('55000');
  const [directSummary, setDirectSummary] = useState('Combo Ấm Áp (1 Trà thái xanh + 1 Chân gà + 1 Xúc xích + 1 Lego)');
  const [directChannel, setDirectChannel] = useState<'cash' | 'vietqr'>('cash');
  const [savingDirect, setSavingDirect] = useState(false);
  const [directError, setDirectError] = useState<string | null>(null);
  const [directSuccess, setDirectSuccess] = useState<{
    record: ContributionRecord;
    accumulatedTotal: number;
    syncedToCloud: boolean;
  } | null>(null);

  // Batch File Import for Direct Buyers (.xlsx / .xls / .csv / paste)
  const [batchRawText, setBatchRawText] = useState('');
  const [batchMatrix, setBatchMatrix] = useState<unknown[][] | null>(null);
  const [batchFileName, setBatchFileName] = useState<string>('');
  const [excludedRowIds, setExcludedRowIds] = useState<Record<string, boolean>>({});
  const [batchImporting, setBatchImporting] = useState(false);
  const [batchImportError, setBatchImportError] = useState<string | null>(null);
  const [batchImportNotice, setBatchImportNotice] = useState<string | null>(null);

  // Sub-tab Proofs: Proof photo upload & management state
  const [proofTitle, setProofTitle] = useState('');
  const [proofCategory, setProofCategory] = useState<ProofCategory>('finance');
  const [proofDateLabel, setProofDateLabel] = useState(() => {
    const now = new Date();
    const d = String(now.getDate()).padStart(2, '0');
    const m = String(now.getMonth() + 1).padStart(2, '0');
    return `${d}/${m}/${now.getFullYear()}`;
  });
  const [proofAmountLabel, setProofAmountLabel] = useState('');
  const [proofCaption, setProofCaption] = useState('');
  const [proofImageDataUrl, setProofImageDataUrl] = useState('');
  const [proofFileName, setProofFileName] = useState('');
  const [savingProof, setSavingProof] = useState(false);
  const [proofError, setProofError] = useState<string | null>(null);
  const [proofNotice, setProofNotice] = useState<string | null>(null);
  const [pendingDeleteProofId, setPendingDeleteProofId] = useState<string | null>(null);

  // Sub-tab 2: Admin Menu Price Editor state
  const [priceDrafts, setPriceDrafts] = useState<
    Record<string, { price: string; comboNote: string; inStock: boolean }>
  >({});
  const [priceNotice, setPriceNotice] = useState<string | null>(null);
  const [savingPrices, setSavingPrices] = useState(false);
  const [newItemName, setNewItemName] = useState('');
  const [newItemCategory, setNewItemCategory] = useState<MenuCategory>('food');
  const [newItemPrice, setNewItemPrice] = useState('10000');
  const [newItemUnit, setNewItemUnit] = useState('1 phần');
  const [newItemCombo, setNewItemCombo] = useState('');

  // Sub-tab 3: Payment QR + Certificate Signature state
  const [draftQrDataUrl, setDraftQrDataUrl] = useState(paymentQrConfig.qrImageDataUrl);
  const [draftBankName, setDraftBankName] = useState(paymentQrConfig.bankName);
  const [draftAccountNumber, setDraftAccountNumber] = useState(paymentQrConfig.accountNumber);
  const [draftAccountHolder, setDraftAccountHolder] = useState(paymentQrConfig.accountHolder);
  const [qrNotice, setQrNotice] = useState<string | null>(null);
  const [savingQr, setSavingQr] = useState(false);

  const [draftSignatureUrl, setDraftSignatureUrl] = useState(certificateConfig.signatureDataUrl);
  const [draftSignerName, setDraftSignerName] = useState(certificateConfig.signerName);
  const [draftSignerRole, setDraftSignerRole] = useState(certificateConfig.signerRole);
  const [sigNotice, setSigNotice] = useState<string | null>(null);
  const [savingSig, setSavingSig] = useState(false);

  // Sub-tab 4: Admin Delegation & Revocation + Student CSV state
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [adminRoleNotice, setAdminRoleNotice] = useState<string | null>(null);
  const [adminRoleError, setAdminRoleError] = useState<string | null>(null);
  const [savingAdminRole, setSavingAdminRole] = useState(false);
  const [pendingRevokeEmail, setPendingRevokeEmail] = useState<string | null>(null);

  const [rawInputText, setRawInputText] = useState('');
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    setDraftQrDataUrl(paymentQrConfig.qrImageDataUrl);
    setDraftBankName(paymentQrConfig.bankName);
    setDraftAccountNumber(paymentQrConfig.accountNumber);
    setDraftAccountHolder(paymentQrConfig.accountHolder);
  }, [paymentQrConfig]);

  useEffect(() => {
    setDraftSignatureUrl(certificateConfig.signatureDataUrl);
    setDraftSignerName(certificateConfig.signerName);
    setDraftSignerRole(certificateConfig.signerRole);
  }, [certificateConfig]);

  useEffect(() => {
    const nextDrafts: Record<string, { price: string; comboNote: string; inStock: boolean }> = {};
    for (const product of products) {
      nextDrafts[product.id] = {
        price: String(product.price),
        comboNote: product.comboNote || '',
        inStock: product.inStock,
      };
    }
    setPriceDrafts(nextDrafts);
  }, [products]);

  const localLookup = useMemo(
    () => lookupByStudentOrCode(submittedQuery, students, contributions),
    [submittedQuery, students, contributions],
  );

  const effectiveStudent = localLookup.matchedStudent || cloudStudentMatch;

  const parsedPreview = useMemo(() => {
    if (!rawInputText.trim()) return { records: [], skippedRows: 0 };
    return parseStudentDirectoryText(rawInputText);
  }, [rawInputText]);

  const handleSearch = async (e?: React.FormEvent, overrideQuery?: string) => {
    if (e) e.preventDefault();
    const target = (overrideQuery ?? queryText).trim();
    setQueryText(target);
    setSubmittedQuery(target);
    setCloudStudentMatch(null);

    if (!target) return;
    const localHit = lookupByStudentOrCode(target, students, contributions);
    if (!localHit.matchedStudent) {
      setSearchingCloud(true);
      try {
        const remoteStudent = await fetchStudentFromCloudByMssv(target);
        if (remoteStudent) {
          setCloudStudentMatch(remoteStudent);
        }
      } finally {
        setSearchingCloud(false);
      }
    }
  };

  // Live MSV matching & accumulation preview for Direct Booth Purchase form
  const directMsvLookup = useMemo(
    () => lookupCertificateByStudentId(directMsv, students, contributions),
    [directMsv, students, contributions],
  );

  const handleDirectMsvChange = (rawValue: string) => {
    setDirectMsv(rawValue);
    setDirectError(null);
    const norm = normalizeStudentId(rawValue);
    if (norm.length >= 3) {
      const hit = students.find((s) => normalizeStudentId(s.studentId) === norm);
      if (hit) {
        setDirectName(hit.fullName);
        setDirectClass([hit.className, hit.faculty].filter(Boolean).join(' · '));
      }
    }
  };

  const handleApplyDirectPreset = (amount: number, summary: string) => {
    setDirectAmount(String(amount));
    setDirectSummary(summary);
    setDirectError(null);
  };

  const handleSubmitDirectPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    setDirectError(null);
    setDirectSuccess(null);

    const normalizedMsv = normalizeStudentId(directMsv);
    const parsedAmount = Math.round(Number(directAmount));
    const trimmedName = directName.trim();

    if (normalizedMsv.length < 3) {
      setDirectError('Vui lòng nhập Mã số sinh viên (MSV) hợp lệ để sinh viên có thể tra chứng nhận.');
      return;
    }
    if (trimmedName.length < 2) {
      setDirectError('Vui lòng nhập Họ và tên đầy đủ của sinh viên / khách mua.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount < MIN_CONTRIBUTION_VND) {
      setDirectError('Số tiền giao dịch tối thiểu là 1.000 đ.');
      return;
    }

    setSavingDirect(true);
    try {
      const channelLabel = directChannel === 'cash' ? 'Tiền mặt tại quầy' : 'VietQR tại quầy';
      const baseSummary = directSummary.trim() || 'Mua trực tiếp tại gian hàng Sảnh Tòa C';
      const fullSummary = `Mua trực tiếp (${channelLabel}): ${baseSummary}`.slice(0, 240);

      const previousTotal = directMsvLookup.totalAmount;
      const result = await onRecordDirectPurchase({
        donorName: trimmedName,
        studentId: normalizedMsv,
        className: directClass.trim(),
        amount: parsedAmount,
        itemsSummary: fullSummary,
        paymentChannel: directChannel,
      });

      setDirectSuccess({
        record: result.savedRecord,
        accumulatedTotal: previousTotal + parsedAmount,
        syncedToCloud: result.syncedToCloud,
      });
      setDirectMsv('');
      setDirectName('');
      setDirectClass('');
    } catch (err) {
      setDirectError(
        err instanceof Error ? err.message : 'Không thể lưu đơn mua trực tiếp. Vui lòng thử lại.',
      );
    } finally {
      setSavingDirect(false);
    }
  };

  // Batch direct buyers preview computation
  const batchParsedResult = useMemo(() => {
    if (batchMatrix && batchMatrix.length > 0) {
      return parseDirectBuyersMatrix(batchMatrix, students, contributions);
    }
    if (batchRawText.trim()) {
      return parseDirectBuyersText(batchRawText, students, contributions);
    }
    return {
      validRows: [],
      skippedRows: [],
      totalAmount: 0,
      uniqueStudentCount: 0,
      certificateEligibleCount: 0,
    };
  }, [batchMatrix, batchRawText, students, contributions]);

  const activeBatchRows = useMemo(
    () => batchParsedResult.validRows.filter((row) => !excludedRowIds[row.rowId]),
    [batchParsedResult.validRows, excludedRowIds],
  );

  const handleBatchFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBatchImportError(null);
    setBatchImportNotice(null);
    setExcludedRowIds({});
    setBatchFileName(file.name);

    try {
      const lowerName = file.name.toLowerCase();
      if (lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls')) {
        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        if (!firstSheetName) {
          throw new Error('File Excel không có trang tính nào.');
        }
        const sheet = workbook.Sheets[firstSheetName];
        const aoa = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
        setBatchMatrix(aoa);
        setBatchRawText('');
      } else {
        const text = await file.text();
        setBatchMatrix(null);
        setBatchRawText(text);
      }
    } catch (err) {
      setBatchImportError(
        err instanceof Error
          ? err.message
          : 'Không thể đọc file danh sách. Vui lòng dùng file .xlsx, .xls hoặc .csv hợp lệ.',
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleDownloadDirectBuyersCsvSample = () => {
    const csvLines = SAMPLE_DIRECT_BUYERS_ROWS.map((row) =>
      row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','),
    ).join('\n');
    const blob = new Blob(['\uFEFF' + csvLines], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'mau-nguoi-mua-truc-tiep.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadDirectBuyersXlsxSample = () => {
    const ws = XLSX.utils.aoa_to_sheet(SAMPLE_DIRECT_BUYERS_ROWS);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'NguoiMuaTrucTiep');
    XLSX.writeFile(wb, 'mau-nguoi-mua-truc-tiep.xlsx');
  };

  const handleConfirmBatchDirectImport = async () => {
    if (activeBatchRows.length === 0) {
      setBatchImportError('Chưa có dòng dữ liệu người mua trực tiếp hợp lệ để nhập.');
      return;
    }
    setBatchImporting(true);
    setBatchImportError(null);
    setBatchImportNotice(null);
    try {
      const res = await onBatchImportDirectBuyers(activeBatchRows);
      setBatchImportNotice(
        `Đã nhập thành công ${res.count} người mua trực tiếp (${
          res.syncedToCloud ? 'đã đồng bộ Firebase' : 'đã lưu cục bộ'
        }). Sinh viên chỉ cần nhập MSV tại mục Vinh danh để tải Giấy Chứng Nhận.`,
      );
      setBatchMatrix(null);
      setBatchRawText('');
      setBatchFileName('');
      setExcludedRowIds({});
    } catch (err) {
      setBatchImportError(
        err instanceof Error ? err.message : 'Lỗi khi nhập hàng loạt người mua trực tiếp.',
      );
    } finally {
      setBatchImporting(false);
    }
  };

  const handleProofFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProofError(null);
    setProofNotice(null);
    try {
      const compressed = await processProofImageFile(file);
      setProofImageDataUrl(compressed);
      setProofFileName(file.name);
      if (!proofTitle.trim()) {
        const cleanFileTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
        if (cleanFileTitle.length >= 2) {
          setProofTitle(cleanFileTitle.slice(0, 100));
        }
      }
    } catch (err) {
      setProofError(
        err instanceof Error
          ? err.message
          : 'Không thể xử lý ảnh minh chứng. Vui lòng chọn ảnh PNG/JPG hợp lệ.',
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleCreateProofSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProofError(null);
    setProofNotice(null);

    if (proofTitle.trim().length < 2) {
      setProofError('Vui lòng nhập tiêu đề ảnh minh chứng (tối thiểu 2 ký tự).');
      return;
    }
    if (!proofImageDataUrl) {
      setProofError('Vui lòng chọn tệp ảnh minh chứng trước khi đăng tải.');
      return;
    }

    setSavingProof(true);
    try {
      const res = await onCreateProofPhoto({
        title: proofTitle,
        caption: proofCaption,
        category: proofCategory,
        dateLabel: proofDateLabel,
        amountLabel: proofAmountLabel,
        imageDataUrl: proofImageDataUrl,
      });
      setProofTitle('');
      setProofAmountLabel('');
      setProofCaption('');
      setProofImageDataUrl('');
      setProofFileName('');
      setProofNotice(
        `Đã đăng tải ảnh minh chứng "${res.savedRecord.title}" (${
          res.syncedToCloud ? 'đồng bộ Firebase công khai' : 'đã lưu cục bộ'
        }).`,
      );
    } catch (err) {
      setProofError(err instanceof Error ? err.message : 'Không thể tải lên ảnh minh chứng.');
    } finally {
      setSavingProof(false);
    }
  };

  const handleConfirmDeleteProof = async (proof: ProofPhotoRecord) => {
    setProofError(null);
    setProofNotice(null);
    setSavingProof(true);
    try {
      await onDeleteProofPhoto(proof);
      setPendingDeleteProofId(null);
      setProofNotice(`Đã xóa ảnh minh chứng "${proof.title}".`);
    } catch (err) {
      setProofError(err instanceof Error ? err.message : 'Không thể xóa ảnh minh chứng.');
    } finally {
      setSavingProof(false);
    }
  };

  const handleSaveMenuPrices = async () => {
    setSavingPrices(true);
    setPriceNotice(null);
    try {
      const nextOverrides: MenuAdminState['overrides'] = {};
      for (const product of products) {
        const draft = priceDrafts[product.id];
        if (!draft) continue;
        const parsedPrice = Math.max(
          MIN_CONTRIBUTION_VND,
          Math.round(Number(draft.price) || product.price),
        );
        nextOverrides[product.id] = {
          price: parsedPrice,
          inStock: draft.inStock,
          comboNote: draft.comboNote.trim() || undefined,
        };
      }
      const result = await onSaveMenuAdminState({
        ...menuAdminState,
        overrides: nextOverrides,
      });
      setPriceNotice(
        result.syncedToCloud
          ? 'Đã đồng bộ bảng giá menu mới lên Firebase và cập nhật gian hàng tức thì.'
          : 'Đã cập nhật bảng giá menu cục bộ ngay lập tức.',
      );
    } finally {
      setSavingPrices(false);
    }
  };

  const handleResetMenuPrices = async () => {
    setSavingPrices(true);
    setPriceNotice(null);
    try {
      await onSaveMenuAdminState({ overrides: {}, customProducts: [] });
      setPriceNotice('Đã khôi phục toàn bộ bảng giá về Menu gốc ban đầu.');
    } finally {
      setSavingPrices(false);
    }
  };

  const handleAddNewMenuItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newItemName.trim();
    const parsedPrice = Math.round(Number(newItemPrice) || 0);
    if (cleanName.length < 2 || parsedPrice < MIN_CONTRIBUTION_VND) {
      setPriceNotice('Vui lòng nhập tên món (tối thiểu 2 ký tự) và giá từ 1.000 đ trở lên.');
      return;
    }

    // 100% clean person-free product images by category
    const imageByCategory: Record<MenuCategory, string> = {
      food: CAMPAIGN_ASSETS.snacksFlatlay1,
      drink: CAMPAIGN_ASSETS.menuTraTac,
      gift: CAMPAIGN_ASSETS.menuMocKhoa,
    };

    const created: CampaignProduct = {
      id: `custom-${Date.now().toString(36)}`,
      name: cleanName,
      category: newItemCategory,
      categoryLabel: CATEGORY_LABELS[newItemCategory],
      price: parsedPrice,
      unitLabel: newItemUnit.trim() || '1 phần',
      comboNote: newItemCombo.trim() || undefined,
      shortDescription: `Món bổ sung tại gian hàng ${CAMPAIGN_NAME} — Khoa Kinh tế APD.`,
      specs: `${formatVnd(parsedPrice)} / ${newItemUnit.trim() || '1 phần'}`,
      imageUrl: imageByCategory[newItemCategory],
      imageAlt: cleanName,
      inStock: true,
      isCustom: true,
    };

    setSavingPrices(true);
    try {
      await onSaveMenuAdminState({
        ...menuAdminState,
        customProducts: [...menuAdminState.customProducts, created],
      });
      setNewItemName('');
      setNewItemPrice('10000');
      setNewItemCombo('');
      setPriceNotice(`Đã thêm món "${cleanName}" (${formatVnd(parsedPrice)}) vào Menu gian hàng.`);
    } finally {
      setSavingPrices(false);
    }
  };

  const handleQrFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setQrNotice(null);
    try {
      const processed = await processPaymentQrImageFile(file);
      setDraftQrDataUrl(processed);
      setQrNotice('Đã đọc ảnh mã QR sắc nét — nhấn "Lưu mã QR thanh toán" để áp dụng cho toàn bộ người dùng.');
    } catch {
      setQrNotice('Không thể đọc tệp ảnh QR. Vui lòng chọn ảnh PNG hoặc JPG hợp lệ.');
    }
  };

  const handleSavePaymentQr = async () => {
    setSavingQr(true);
    setQrNotice(null);
    try {
      const result = await onSavePaymentQrConfig({
        qrImageDataUrl: draftQrDataUrl,
        bankName: draftBankName,
        accountNumber: draftAccountNumber,
        accountHolder: draftAccountHolder,
      });
      setQrNotice(
        result.syncedToCloud
          ? 'Đã đồng bộ mã QR thanh toán mới lên Firebase cho tất cả thiết bị.'
          : 'Đã lưu mã QR thanh toán mới cho gian hàng.',
      );
    } finally {
      setSavingQr(false);
    }
  };

  const handleResetPaymentQr = async () => {
    setSavingQr(true);
    setQrNotice(null);
    try {
      setDraftQrDataUrl('');
      setDraftBankName(DEFAULT_PAYMENT_QR_CONFIG.bankName);
      setDraftAccountNumber(DEFAULT_PAYMENT_QR_CONFIG.accountNumber);
      setDraftAccountHolder(DEFAULT_PAYMENT_QR_CONFIG.accountHolder);
      await onSavePaymentQrConfig(DEFAULT_PAYMENT_QR_CONFIG);
      setQrNotice('Đã khôi phục thông tin chuyển khoản mặc định của chiến dịch.');
    } finally {
      setSavingQr(false);
    }
  };

  const handleSignatureFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSigNotice(null);
    try {
      const processedDataUrl = await processSignatureImageFile(file);
      setDraftSignatureUrl(processedDataUrl);
      setSigNotice('Đã xử lý nền trong suốt cho chữ ký — nhấn "Lưu chữ ký lên Chứng nhận" để áp dụng.');
    } catch {
      setSigNotice('Không thể đọc tệp ảnh này. Vui lòng chọn tệp PNG hoặc JPG hợp lệ.');
    }
  };

  const handleSaveSignature = async () => {
    setSavingSig(true);
    setSigNotice(null);
    try {
      const result = await onSaveCertificateConfig({
        signatureDataUrl: draftSignatureUrl,
        signerName: draftSignerName,
        signerRole: draftSignerRole,
      });
      setSigNotice(
        result.syncedToCloud
          ? 'Đã đồng bộ chữ ký chính thức lên Firebase cho tất cả Giấy Chứng Nhận.'
          : 'Đã áp dụng chữ ký lên Giấy Chứng Nhận.',
      );
    } finally {
      setSavingSig(false);
    }
  };

  const handleClearSignature = async () => {
    setSavingSig(true);
    setSigNotice(null);
    try {
      setDraftSignatureUrl('');
      setDraftSignerName('');
      setDraftSignerRole('');
      await onSaveCertificateConfig({ signatureDataUrl: '', signerName: '', signerRole: '' });
      setSigNotice('Đã xóa chữ ký — khu vực chữ ký trên Giấy Chứng Nhận hiện để trống.');
    } finally {
      setSavingSig(false);
    }
  };

  const handleGrantAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminRoleNotice(null);
    setAdminRoleError(null);
    const email = normalizeEmail(newAdminEmail);
    if (!isValidAdminEmail(email)) {
      setAdminRoleError('Vui lòng nhập địa chỉ email Google hợp lệ (VD: nguyenvana@gmail.com).');
      return;
    }
    if (adminRoster.some((a) => normalizeEmail(a.email) === email)) {
      setAdminRoleError(`Tài khoản ${email} đã có tư cách Quản trị viên.`);
      return;
    }

    setSavingAdminRole(true);
    try {
      const res = await onGrantAdmin(email, newAdminName);
      setNewAdminEmail('');
      setNewAdminName('');
      setAdminRoleNotice(
        res.syncedToCloud
          ? `Đã chỉ định thành công ${email} làm Quản trị viên và đồng bộ lên Firebase.`
          : `Đã chỉ định ${email} làm Quản trị viên.`,
      );
    } catch (err) {
      setAdminRoleError(err instanceof Error ? err.message : 'Không thể thêm quản trị viên.');
    } finally {
      setSavingAdminRole(false);
    }
  };

  const handleConfirmRevoke = async (email: string) => {
    setAdminRoleNotice(null);
    setAdminRoleError(null);
    setSavingAdminRole(true);
    try {
      const res = await onRevokeAdmin(email);
      setPendingRevokeEmail(null);
      setAdminRoleNotice(
        res.syncedToCloud
          ? `Đã hủy bỏ tư cách Quản trị viên của ${email} trên Firebase.`
          : `Đã hủy bỏ tư cách Quản trị viên của ${email}.`,
      );
    } catch (err) {
      setAdminRoleError(err instanceof Error ? err.message : 'Không thể hủy quyền quản trị viên.');
    } finally {
      setSavingAdminRole(false);
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRawInputText(text);
    setUploadNotice(null);
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob(['\uFEFF' + SAMPLE_CSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'mau-danh-sach-sinh-vien-khoa-kinh-te.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveStudentList = async () => {
    if (parsedPreview.records.length === 0) {
      setUploadNotice('Chưa có dòng dữ liệu sinh viên hợp lệ (cần tối thiểu cột MSV và Họ và tên).');
      return;
    }
    setUploading(true);
    setUploadNotice(null);
    try {
      const result = await onUploadStudents(parsedPreview.records);
      setUploadNotice(
        result.syncedToCloud
          ? `Đã đồng bộ thành công ${result.count} sinh viên lên cơ sở dữ liệu đám mây Firebase.`
          : `Đã lưu ${result.count} sinh viên vào danh bạ tra cứu.`,
      );
      setRawInputText('');
    } finally {
      setUploading(false);
    }
  };

  // STRICT ROLE GATE: NON-ADMIN USERS CANNOT ACCESS ORDER LOOKUP OR PRICE EDITING
  if (!isAuthorizedAdmin) {
    return (
      <section id="quan-tri" data-testid="admin-role-gate" className="w-full bg-[#F9FAF8]">
        {/* Full-Bleed Atmospheric Banner */}
        <div className="relative w-full min-h-[240px] flex items-end overflow-hidden bg-[#0E2419]">
          <img
            src={CAMPAIGN_ASSETS.highlandValleyBanner}
            alt="Núi đồi vùng cao Đông trao yêu thương"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#091D14]/92 via-[#0E281C]/78 to-[#0E281C]/50"
          />
          <div className="relative z-10 w-full px-4 sm:px-6 lg:px-10 xl:px-12 py-10">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#FDE68A] mb-2 inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              Phân quyền Hệ thống · {CAMPAIGN_FACULTY}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight mb-2">
              Chế độ Người dùng & Cổng Quản trị viên
            </h2>
            <p className="text-sm sm:text-base text-white/85 max-w-2xl leading-relaxed">
              Chức năng tra cứu đơn hàng, đối chiếu giao nhận, chỉnh sửa giá menu và phân quyền quản
              trị viên được bảo vệ nghiêm ngặt — chỉ dành riêng cho tài khoản Quản trị viên được ủy
              quyền.
            </p>
          </div>
        </div>

        <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-12 py-10 sm:py-14 space-y-8">
          {/* 2-Role Comparison Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E2E7E0] rounded-2xl p-6 space-y-4 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="w-10 h-10 rounded-xl bg-[#EDF5F0] text-[#0F6A4A] flex items-center justify-center">
                  <Users className="w-5 h-5" />
                </div>
                <span className="text-xs font-semibold text-[#0F6A4A] bg-[#EDF5F0] px-3 py-1 rounded-md">
                  Đang hoạt động
                </span>
              </div>
              <div>
                <h3 className="font-display text-xl font-bold text-[#15221B]">
                  1. Chế độ Người dùng
                </h3>
                <p className="text-xs text-[#4B5D52] mt-1">
                  Dành cho sinh viên, giảng viên và các nhà hảo tâm đồng hành cùng chiến dịch.
                </p>
              </div>
              <ul className="space-y-2 text-sm text-[#37463D]">
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#0F6A4A] shrink-0 mt-0.5" />
                  <span>Xem hành trình thiện nguyện, hình ảnh gian hàng & nghe nhạc chiến dịch</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#0F6A4A] shrink-0 mt-0.5" />
                  <span>Đặt trước đồ ăn vặt, đồ uống, quà tặng hoặc ủng hộ trực tuyến</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#0F6A4A] shrink-0 mt-0.5" />
                  <span>Tải mã QR thanh toán (PNG) về máy và nhận mã đối chiếu đơn hàng</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#0F6A4A] shrink-0 mt-0.5" />
                  <span>Nhận Giấy Chứng Nhận Nhà Hảo Tâm bản ngang cho đơn từ 50.000 đ trở lên</span>
                </li>
              </ul>
            </div>

            <div className="bg-[#0F241A] text-white border border-[#1E3A2B] rounded-2xl p-6 space-y-4 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="w-10 h-10 rounded-xl bg-white/12 text-[#FACC15] flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <span className="text-xs font-semibold text-[#FACC15] bg-white/10 px-3 py-1 rounded-md">
                  Yêu cầu xác thực
                </span>
              </div>
              <div>
                <h3 className="font-display text-xl font-bold text-white">
                  2. Chế độ Quản trị viên
                </h3>
                <p className="text-xs text-white/75 mt-1">
                  Dành riêng cho Ban Tổ Chức Liên chi Đoàn Khoa Kinh tế (được chỉ định theo email).
                </p>
              </div>
              <ul className="space-y-2 text-sm text-white/90">
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#FACC15] shrink-0 mt-0.5" />
                  <span>Tra cứu toàn bộ đơn hàng theo MSV / mã đối chiếu & xác nhận giao hàng</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#FACC15] shrink-0 mt-0.5" />
                  <span>Điều chỉnh giá menu gian hàng, tình trạng kho và thêm món mới</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#FACC15] shrink-0 mt-0.5" />
                  <span>Tải lên mã QR chuyển khoản chính thức & chữ ký Ban Tổ Chức</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#FACC15] shrink-0 mt-0.5" />
                  <span>Chỉ định thêm Quản trị viên mới hoặc hủy bỏ tư cách Quản trị viên</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Sign-In Gate Card */}
          <div className="bg-white border border-[#E2E7E0] rounded-2xl p-6 sm:p-8 text-center max-w-2xl mx-auto space-y-5 shadow-xs">
            <div className="w-12 h-12 rounded-2xl bg-[#EDF5F0] text-[#0F6A4A] flex items-center justify-center mx-auto">
              {currentUser ? <ShieldAlert className="w-6 h-6 text-[#D97706]" /> : <Lock className="w-6 h-6" />}
            </div>

            {currentUser ? (
              <div className="space-y-2">
                <h3 className="font-display text-2xl font-bold text-[#15221B]">
                  Tài khoản chưa được cấp quyền Quản trị viên
                </h3>
                <p className="text-sm text-[#4B5D52] leading-relaxed">
                  Bạn đang đăng nhập bằng <strong className="text-[#15221B]">{currentUser.email}</strong>.
                  Tài khoản này hiện đang ở <strong>Chế độ Người dùng</strong> và không có quyền tra
                  cứu đơn hàng hay điều chỉnh giá menu. Vui lòng liên hệ Quản trị viên chính để được
                  chỉ định quyền quản trị.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <h3 className="font-display text-2xl font-bold text-[#15221B]">
                  Đăng nhập tài khoản Quản trị viên Ban Tổ Chức
                </h3>
                <p className="text-sm text-[#4B5D52] leading-relaxed">
                  Vui lòng đăng nhập bằng tài khoản Google đã được chỉ định làm Quản trị viên để mở
                  khóa công cụ tra cứu đơn hàng, điều chỉnh giá và phân quyền.
                </p>
              </div>
            )}

            {authError && (
              <p
                role="alert"
                className="text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-4 py-2.5"
              >
                {authError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              {currentUser ? (
                <>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0F6A4A] rounded-lg hover:bg-[#0B5339] transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    Đăng xuất & Đổi tài khoản
                  </button>
                  <button
                    type="button"
                    onClick={onSwitchToUserMode}
                    className="px-5 py-2.5 text-sm font-semibold text-[#15221B] bg-[#F1F4F0] rounded-lg hover:bg-[#E2E7E0] transition-colors cursor-pointer"
                  >
                    Quay lại Chế độ Người dùng
                  </button>
                </>
              ) : (
                <>
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    data-testid="admin-google-signin-btn"
                    onClick={onSignInGoogle}
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#0F6A4A] rounded-xl hover:bg-[#0B5339] transition-colors cursor-pointer shadow-xs"
                  >
                    <LogIn className="w-4 h-4" />
                    Đăng nhập Google Quản trị viên
                  </motion.button>
                  <button
                    type="button"
                    onClick={onSwitchToUserMode}
                    className="px-5 py-3 text-sm font-semibold text-[#4B5D52] bg-[#F1F4F0] rounded-xl hover:bg-[#E2E7E0] transition-colors cursor-pointer"
                  >
                    Tiếp tục với Chế độ Người dùng
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  // AUTHORIZED ADMIN DASHBOARD
  const waitingPickupOrders = contributions.filter((c) => c.pickupStatus === 'paid_waiting_pickup');

  return (
    <section id="quan-tri" data-testid="admin-dashboard" className="w-full bg-[#F9FAF8]">
      {/* Admin Top Header Banner */}
      <div className="bg-[#0F241A] text-white border-b border-white/10">
        <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-12 py-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#FACC15] mb-2 inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              Chế độ Quản trị viên · Đã xác thực ({currentUser?.email})
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight mb-2">
              Trung tâm Quản trị {CAMPAIGN_NAME}
            </h2>
            <p className="text-sm text-white/80 max-w-2xl">
              Toàn quyền tra cứu đơn hàng & đối chiếu nhận đồ, điều chỉnh bảng giá menu, cập nhật mã
              QR thanh toán, chữ ký chứng nhận và chỉ định / hủy bỏ tư cách quản trị viên.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onSwitchToUserMode}
              className="px-4 py-2 text-xs font-semibold text-white bg-white/12 border border-white/20 rounded-lg hover:bg-white/20 transition-colors cursor-pointer"
            >
              Chuyển sang Chế độ Người dùng
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0F241A] bg-[#FACC15] rounded-lg hover:bg-[#FDE047] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Đăng xuất
            </button>
          </div>
        </div>
      </div>

      <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-12 py-8 sm:py-10 space-y-8">
        {/* Admin Sub-Tabs */}
        <div
          role="tablist"
          aria-label="Chức năng quản trị viên"
          className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#EDF2ED] rounded-xl"
        >
          {(
            [
              {
                id: 'direct_sale',
                label: 'Mua trực tiếp & Nhập file (MSV)',
              },
              {
                id: 'proofs',
                label: `Ảnh minh chứng (${proofPhotos.length})`,
              },
              {
                id: 'lookup',
                label: `Tra cứu đơn hàng (${contributions.length})`,
              },
              {
                id: 'menu',
                label: `Điều chỉnh giá Menu (${products.length})`,
              },
              {
                id: 'qr_cert',
                label: 'Mã QR & Chữ ký Chứng nhận',
              },
              {
                id: 'admins_students',
                label: `Phân quyền Quản trị (${adminRoster.length}) & Danh sách SV`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeSubTab === tab.id}
              onClick={() => onSubTabChange(tab.id)}
              className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeSubTab === tab.id
                  ? 'bg-white text-[#15221B] shadow-xs'
                  : 'text-[#4B5D52] hover:text-[#15221B]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* SUB-TAB 0: DIRECT BOOTH SALE QUICK ENTRY + FILE IMPORT */}
        {activeSubTab === 'direct_sale' && (
          <div className="space-y-8">
          <div
            data-testid="admin-direct-sale-panel"
            className="bg-white border border-[#E2E7E0] rounded-2xl p-6 sm:p-8 space-y-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E2E7E0]">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#0F6A4A] mb-1">
                  Quầy bán trực tiếp · Sảnh tầng 1 Tòa C
                </p>
                <h3 className="font-display text-2xl font-bold text-[#15221B]">
                  Ghi nhận đơn mua trực tiếp theo Mã số sinh viên (MSV)
                </h3>
                <p className="text-xs sm:text-sm text-[#4B5D52] mt-1">
                  Nhập MSV và số tiền khách mua tại quầy để tự động cộng dồn vào quỹ & mở khóa cho
                  sinh viên về nhà tự tra MSV tải Giấy Chứng Nhận (từ 50.000 đ trở lên).
                </p>
              </div>
            </div>

            <form onSubmit={(e) => void handleSubmitDirectPurchase(e)} className="space-y-5">
              {/* Quick presets for fast booth checkout */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#4B5D52]">Chọn nhanh mức phổ biến tại quầy:</p>
                <div className="flex flex-wrap gap-2">
                  {[
                    {
                      label: 'Combo Ấm Áp (55.000 đ)',
                      amount: 55_000,
                      summary: '1 Combo Ấm Áp (Trà thái xanh + Chân gà + Xúc xích + Lego)',
                    },
                    {
                      label: 'Đơn chuẩn chứng nhận (50.000 đ)',
                      amount: 50_000,
                      summary: 'Đơn mua trực tiếp tại gian hàng (50.000 đ)',
                    },
                    {
                      label: 'Mua lẻ 20.000 đ',
                      amount: 20_000,
                      summary: 'Đồ ăn vặt & đồ uống mua trực tiếp tại gian hàng',
                    },
                    {
                      label: 'Mua lẻ 30.000 đ',
                      amount: 30_000,
                      summary: 'Đồ ăn vặt & đồ uống mua trực tiếp tại gian hàng',
                    },
                    {
                      label: 'Ủng hộ 100.000 đ',
                      amount: 100_000,
                      summary: 'Mua trực tiếp & ủng hộ thêm quỹ tại gian hàng',
                    },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => handleApplyDirectPreset(preset.amount, preset.summary)}
                      className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                        Number(directAmount) === preset.amount
                          ? 'bg-[#0F6A4A] text-white border-[#0F6A4A]'
                          : 'bg-[#F9FAF8] text-[#15221B] border-[#D4DCD2] hover:border-[#0F6A4A]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="direct-msv-input"
                    className="block text-xs font-semibold text-[#15221B] mb-1.5"
                  >
                    Mã số sinh viên (MSV) *
                  </label>
                  <input
                    id="direct-msv-input"
                    data-testid="direct-msv-input"
                    type="text"
                    value={directMsv}
                    onChange={(e) => handleDirectMsvChange(e.target.value)}
                    placeholder="VD: 71731011001"
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-[#D4DCD2] rounded-lg focus:outline-none focus:border-[#0F6A4A]"
                  />
                  {directMsvLookup.matchedStudent && (
                    <p className="text-[11px] font-semibold text-[#0F6A4A] mt-1">
                      Khớp hồ sơ: {directMsvLookup.matchedStudent.fullName} ({directMsvLookup.matchedStudent.className})
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="direct-name-input"
                    className="block text-xs font-semibold text-[#15221B] mb-1.5"
                  >
                    Họ và tên đầy đủ *
                  </label>
                  <input
                    id="direct-name-input"
                    data-testid="direct-name-input"
                    type="text"
                    value={directName}
                    onChange={(e) => setDirectName(e.target.value)}
                    placeholder="Tự điền khi nhập MSV K17..."
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D4DCD2] rounded-lg focus:outline-none focus:border-[#0F6A4A]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="direct-class-input"
                    className="block text-xs font-semibold text-[#15221B] mb-1.5"
                  >
                    Lớp / Khoa
                  </label>
                  <input
                    id="direct-class-input"
                    type="text"
                    value={directClass}
                    onChange={(e) => setDirectClass(e.target.value)}
                    placeholder="VD: DAUTHAU17A · Khoa Kinh tế"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D4DCD2] rounded-lg focus:outline-none focus:border-[#0F6A4A]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="direct-amount-input"
                    className="block text-xs font-semibold text-[#15221B] mb-1.5"
                  >
                    Số tiền đã thanh toán (VNĐ) *
                  </label>
                  <input
                    id="direct-amount-input"
                    data-testid="direct-amount-input"
                    type="number"
                    min={1000}
                    step={1000}
                    value={directAmount}
                    onChange={(e) => setDirectAmount(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono font-bold text-[#0F6A4A] bg-white border border-[#D4DCD2] rounded-lg focus:outline-none focus:border-[#0F6A4A]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="direct-summary-input"
                    className="block text-xs font-semibold text-[#15221B] mb-1.5"
                  >
                    Món đã mua / Ghi chú tại quầy
                  </label>
                  <input
                    id="direct-summary-input"
                    type="text"
                    value={directSummary}
                    onChange={(e) => setDirectSummary(e.target.value)}
                    placeholder="VD: 1 Combo Ấm Áp, 2 Trà thái xanh..."
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D4DCD2] rounded-lg focus:outline-none focus:border-[#0F6A4A]"
                  />
                </div>

                <div>
                  <span className="block text-xs font-semibold text-[#15221B] mb-1.5">
                    Hình thức thu tại quầy
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setDirectChannel('cash')}
                      className={`py-2.5 px-3 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                        directChannel === 'cash'
                          ? 'bg-[#EDF5F0] border-[#0F6A4A] text-[#0F6A4A]'
                          : 'bg-white border-[#D4DCD2] text-[#4B5D52]'
                      }`}
                    >
                      Tiền mặt
                    </button>
                    <button
                      type="button"
                      onClick={() => setDirectChannel('vietqr')}
                      className={`py-2.5 px-3 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                        directChannel === 'vietqr'
                          ? 'bg-[#EDF5F0] border-[#0F6A4A] text-[#0F6A4A]'
                          : 'bg-white border-[#D4DCD2] text-[#4B5D52]'
                      }`}
                    >
                      Chuyển khoản QR
                    </button>
                  </div>
                </div>
              </div>

              {/* Live accumulation status preview for the typed MSV */}
              {directMsv.trim().length >= 3 && (
                <div className="rounded-xl bg-[#F4FBF7] border border-[#CBE4D6] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-[#4B5D52]">
                    Tích lũy trước đó của MSV{' '}
                    <strong className="font-mono text-[#15221B]">{normalizeStudentId(directMsv)}</strong>:{' '}
                    <strong className="font-mono">{formatVnd(directMsvLookup.totalAmount)}</strong>{' '}
                    ({directMsvLookup.contributionCount} lượt)
                  </span>
                  {(() => {
                    const projected =
                      directMsvLookup.totalAmount + Math.max(0, Math.round(Number(directAmount) || 0));
                    const eligibleAfter = isEligibleForCertificate(projected);
                    return eligibleAfter ? (
                      <span className="font-bold text-[#0F6A4A]">
                        Sau đơn này: {formatVnd(projected)} — Đủ chuẩn tải Giấy Chứng Nhận!
                      </span>
                    ) : (
                      <span className="font-semibold text-[#B45309]">
                        Sau đơn này: {formatVnd(projected)} (còn thiếu{' '}
                        {formatVnd(getAmountRemainingForCertificate(projected))} để nhận Chứng Nhận)
                      </span>
                    );
                  })()}
                </div>
              )}

              {directError && (
                <p className="text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3.5 py-2.5">
                  {directError}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  data-testid="submit-direct-sale-btn"
                  disabled={savingDirect}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-bold text-white bg-[#0F6A4A] rounded-xl hover:bg-[#0B5339] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  {savingDirect ? 'Đang lưu đơn...' : 'Lưu đơn trực tiếp & Mở khóa tra MSV'}
                </button>
              </div>
            </form>

            {directSuccess && (
              <div
                data-testid="direct-sale-success-banner"
                className="rounded-xl bg-[#EDF7F1] border border-[#9FD5B9] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <p className="text-xs font-bold text-[#0F6A4A]">
                    Đã ghi nhận đơn trực tiếp ({directSuccess.syncedToCloud ? 'đã đồng bộ Firebase' : 'đã lưu cục bộ'})!
                  </p>
                  <p className="text-sm font-semibold text-[#15221B]">
                    {directSuccess.record.donorName} · MSV{' '}
                    <span className="font-mono">{directSuccess.record.studentId}</span> · Tổng tích lũy:{' '}
                    <span className="font-mono text-[#0F6A4A]">
                      {formatVnd(directSuccess.accumulatedTotal)}
                    </span>
                  </p>
                  <p className="text-xs text-[#4B5D52]">
                    Sinh viên về nhà chỉ cần vào mục <strong>Vinh danh</strong>, nhập MSV{' '}
                    <span className="font-mono font-bold text-[#15221B]">
                      {directSuccess.record.studentId}
                    </span>{' '}
                    là có thể tải Giấy Chứng Nhận ngay.
                  </p>
                </div>
                {isEligibleForCertificate(directSuccess.accumulatedTotal) && (
                  <button
                    type="button"
                    onClick={() =>
                      onViewCertificate({
                        ...directSuccess.record,
                        amount: directSuccess.accumulatedTotal,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-white bg-[#0F6A4A] rounded-lg hover:bg-[#0B5339] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Award className="w-4 h-4 text-[#FACC15]" />
                    Xem trước Chứng Nhận
                  </button>
                )}
              </div>
            )}
          </div>

          {/* CARD 2: BATCH FILE IMPORT FOR DIRECT BUYERS (.xlsx, .xls, .csv) */}
          <div
            data-testid="direct-batch-import-panel"
            className="bg-white border border-[#E2E7E0] rounded-2xl p-6 sm:p-8 space-y-6"
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[#E2E7E0]">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#0F6A4A] mb-1 inline-flex items-center gap-1.5">
                  <FileSpreadsheet className="w-4 h-4" />
                  Đọc file Excel / CSV hàng loạt
                </p>
                <h3 className="font-display text-2xl font-bold text-[#15221B]">
                  Nhập file danh sách người mua trực tiếp
                </h3>
                <p className="text-xs sm:text-sm text-[#4B5D52] mt-1">
                  Tải lên file <strong>.xlsx, .xls, .csv</strong> (hoặc dán từ Excel) gồm các cột:{' '}
                  <span className="font-mono text-[#15221B]">MSV, Họ tên, Lớp, Số tiền, Món đã mua, Hình thức</span>.
                  Nếu trùng MSV K17, hệ thống tự điền tên/lớp và cộng dồn mốc 50.000 đ cấp Chứng Nhận.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleDownloadDirectBuyersXlsxSample}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0F6A4A] bg-[#EDF5F0] rounded-lg hover:bg-[#DCECE3] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  File mẫu (.xlsx)
                </button>
                <button
                  type="button"
                  onClick={handleDownloadDirectBuyersCsvSample}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#4B5D52] bg-[#F9FAF8] border border-[#D4DCD2] rounded-lg hover:border-[#0F6A4A] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  File mẫu (.csv)
                </button>
                <label className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#0F6A4A] rounded-lg hover:bg-[#0B5339] cursor-pointer shadow-xs">
                  <Upload className="w-3.5 h-3.5" />
                  Chọn file (.xlsx / .csv)
                  <input
                    data-testid="direct-batch-file-input"
                    type="file"
                    accept=".xlsx,.xls,.csv,.tsv,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv,text/plain"
                    onChange={(e) => void handleBatchFileUpload(e)}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>

            {/* Paste fallback + Uploaded filename bar */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs text-[#4B5D52]">
                <span>
                  {batchFileName ? (
                    <>
                      Đang đọc tệp: <strong className="text-[#0F6A4A]">{batchFileName}</strong>
                    </>
                  ) : (
                    'Hoặc dán trực tiếp dữ liệu từ Excel / Google Sheets vào ô dưới đây:'
                  )}
                </span>
                {(batchFileName || batchRawText.trim()) && (
                  <button
                    type="button"
                    onClick={() => {
                      setBatchMatrix(null);
                      setBatchRawText('');
                      setBatchFileName('');
                      setExcludedRowIds({});
                      setBatchImportError(null);
                    }}
                    className="text-xs font-semibold text-[#B91C1C] hover:underline cursor-pointer"
                  >
                    Xóa dữ liệu xem trước
                  </button>
                )}
              </div>

              {!batchMatrix && (
                <textarea
                  data-testid="direct-batch-paste-input"
                  rows={4}
                  value={batchRawText}
                  onChange={(e) => {
                    setBatchRawText(e.target.value);
                    setExcludedRowIds({});
                    setBatchImportError(null);
                    setBatchImportNotice(null);
                  }}
                  placeholder={`MSV,Họ và tên,Lớp,Số tiền,Món đã mua,Hình thức\n71731011001,Lê Bá Quang Anh,DAUTHAU17A,55000,1 Combo Ấm Áp,Tiền mặt`}
                  className="w-full p-3.5 text-xs font-mono bg-[#F9FAF8] border border-[#D4DCD2] rounded-xl text-[#15221B] placeholder:text-[#7A8A80] focus:outline-none focus:border-[#0F6A4A]"
                />
              )}
            </div>

            {/* Parsed Preview Summary & Table */}
            {(batchParsedResult.validRows.length > 0 || batchParsedResult.skippedRows.length > 0) && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-xl bg-[#F4FBF7] border border-[#CBE4D6] p-3.5">
                    <p className="text-[11px] font-medium text-[#4B5D52]">Dòng hợp lệ</p>
                    <p className="font-mono text-xl font-bold text-[#0F6A4A] tabular-nums">
                      {activeBatchRows.length} đơn
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F4FBF7] border border-[#CBE4D6] p-3.5">
                    <p className="text-[11px] font-medium text-[#4B5D52]">Tổng tiền sẽ cộng quỹ</p>
                    <p className="font-mono text-xl font-bold text-[#0F6A4A] tabular-nums">
                      {formatVnd(activeBatchRows.reduce((s, r) => s + r.amount, 0))}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-3.5">
                    <p className="text-[11px] font-medium text-[#92400E]">Đủ chuẩn Chứng Nhận</p>
                    <p className="font-mono text-xl font-bold text-[#B45309] tabular-nums">
                      {batchParsedResult.certificateEligibleCount} SV
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F9FAF8] border border-[#E2E7E0] p-3.5">
                    <p className="text-[11px] font-medium text-[#5E7065]">Dòng lỗi / bỏ qua</p>
                    <p className="font-mono text-xl font-bold text-[#4B5D52] tabular-nums">
                      {batchParsedResult.skippedRows.length} dòng
                    </p>
                  </div>
                </div>

                {activeBatchRows.length > 0 && (
                  <div
                    data-testid="direct-batch-preview-table"
                    className="overflow-x-auto border border-[#E2E7E0] rounded-xl max-h-80 overflow-y-auto"
                  >
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="sticky top-0 bg-[#F9FAF8] border-b border-[#E2E7E0] text-[#5E7065]">
                        <tr>
                          <th className="py-2.5 pl-4 pr-2 font-semibold">MSV</th>
                          <th className="py-2.5 px-2 font-semibold">Họ và tên</th>
                          <th className="py-2.5 px-2 font-semibold">Món / Hình thức</th>
                          <th className="py-2.5 px-2 font-semibold text-right">Số tiền</th>
                          <th className="py-2.5 px-2 font-semibold">Sau khi nhập</th>
                          <th className="py-2.5 pl-2 pr-4 font-semibold text-right">Bỏ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDF2ED]">
                        {activeBatchRows.map((row) => (
                          <tr key={row.rowId} className="hover:bg-[#F9FAF8]">
                            <td className="py-2.5 pl-4 pr-2 font-mono font-semibold text-[#15221B] whitespace-nowrap">
                              {row.studentId || '—'}
                            </td>
                            <td className="py-2.5 px-2">
                              <p className="font-semibold text-[#15221B]">{row.donorName}</p>
                              <p className="text-[11px] text-[#5E7065]">
                                {row.className || (row.matchedFromDirectory ? 'Khớp K17' : 'Khách')}
                              </p>
                            </td>
                            <td className="py-2.5 px-2 text-[#4B5D52] max-w-[220px] truncate">
                              {row.itemsSummary}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono font-bold text-[#0F6A4A] tabular-nums whitespace-nowrap">
                              {formatVnd(row.amount)}
                            </td>
                            <td className="py-2.5 px-2 whitespace-nowrap">
                              {row.willUnlockCertificate ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#EDF5F0] text-[#0F6A4A] font-semibold">
                                  <Award className="w-3 h-3" />
                                  Đủ Chứng Nhận ({formatVnd(row.projectedTotalForStudent)})
                                </span>
                              ) : (
                                <span className="text-[#B45309] font-medium">
                                  Tích lũy {formatVnd(row.projectedTotalForStudent)}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 pl-2 pr-4 text-right">
                              <button
                                type="button"
                                aria-label={`Bỏ dòng ${row.donorName}`}
                                onClick={() =>
                                  setExcludedRowIds((prev) => ({ ...prev, [row.rowId]: true }))
                                }
                                className="p-1 text-[#7A8A80] hover:text-[#B91C1C] cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {batchParsedResult.skippedRows.length > 0 && (
                  <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-3.5 text-xs text-[#991B1B] space-y-1">
                    <p className="font-bold">
                      Có {batchParsedResult.skippedRows.length} dòng không hợp lệ đã tự động bỏ qua:
                    </p>
                    <ul className="list-disc pl-4 space-y-0.5">
                      {batchParsedResult.skippedRows.slice(0, 5).map((skip) => (
                        <li key={skip.rowNumber}>
                          Dòng {skip.rowNumber} ({skip.rawPreview || 'trống'}): {skip.reason}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {activeBatchRows.length > 0 && (
                  <div className="flex flex-wrap items-center justify-end gap-3">
                    <button
                      type="button"
                      data-testid="direct-batch-submit-btn"
                      disabled={batchImporting}
                      onClick={() => void handleConfirmBatchDirectImport()}
                      className="inline-flex items-center gap-2 px-6 py-3 text-sm font-bold text-white bg-[#0F6A4A] rounded-xl hover:bg-[#0B5339] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      {batchImporting
                        ? 'Đang nhập danh sách...'
                        : `Xác nhận nhập ${activeBatchRows.length} người mua trực tiếp`}
                    </button>
                  </div>
                )}
              </div>
            )}

            {batchImportError && (
              <p
                role="alert"
                className="text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-4 py-2.5"
              >
                {batchImportError}
              </p>
            )}

            {batchImportNotice && (
              <p
                role="status"
                data-testid="direct-batch-success-banner"
                className="text-xs font-semibold text-[#0F6A4A] bg-[#EDF5F0] border border-[#9FD5B9] rounded-lg px-4 py-3"
              >
                {batchImportNotice}
              </p>
            )}
          </div>
          </div>
        )}

        {/* SUB-TAB PROOFS: UPLOAD & MANAGE PUBLIC CAMPAIGN PROOF PHOTOS */}
        {activeSubTab === 'proofs' && (
          <div data-testid="admin-proofs-panel" className="space-y-8">
            {/* Upload Proof Photo Card */}
            <form
              onSubmit={(e) => void handleCreateProofSubmit(e)}
              className="bg-white border border-[#E2E7E0] rounded-2xl p-6 sm:p-8 space-y-6"
            >
              <div className="pb-4 border-b border-[#E2E7E0]">
                <p className="text-xs font-bold uppercase tracking-wider text-[#0F6A4A] mb-1 inline-flex items-center gap-1.5">
                  <Camera className="w-4 h-4" />
                  Minh bạch chiến dịch · Hiển thị công khai trên Trang chủ
                </p>
                <h3 className="font-display text-2xl font-bold text-[#15221B]">
                  Tải ảnh minh chứng chiến dịch
                </h3>
                <p className="text-xs sm:text-sm text-[#4B5D52] mt-1">
                  Đăng tải ảnh chụp sao kê ngân hàng, hóa đơn mua quà, hoạt động gian hàng hoặc
                  khoảnh khắc trao quà cho các em nhỏ vùng cao. Hệ thống tự động nén tối ưu để
                  tải nhanh và đồng bộ tức thì.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Image Picker & Preview */}
                <div className="lg:col-span-5 bg-[#F9FAF8] border border-dashed border-[#C7D4C5] rounded-xl p-5 flex flex-col items-center justify-center min-h-[240px] text-center space-y-3">
                  {proofImageDataUrl ? (
                    <>
                      <img
                        data-testid="admin-proof-preview"
                        src={proofImageDataUrl}
                        alt="Xem trước ảnh minh chứng"
                        className="max-h-52 w-full rounded-lg object-cover border border-[#E2E7E0]"
                      />
                      <p className="text-[11px] font-semibold text-[#0F6A4A] truncate max-w-full">
                        Đã sẵn sàng đăng tải ({proofFileName || 'ảnh đã chọn'})
                      </p>
                    </>
                  ) : (
                    <div className="space-y-1.5">
                      <Camera className="w-10 h-10 text-[#0F6A4A] mx-auto opacity-75" />
                      <p className="text-sm font-semibold text-[#15221B]">Chưa chọn ảnh minh chứng</p>
                      <p className="text-xs text-[#5E7065]">
                        Hỗ trợ ảnh JPG, PNG, WebP (tự nén gọn nhẹ, giữ sắc nét).
                      </p>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#0F6A4A] rounded-lg hover:bg-[#0B5339] cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      {proofImageDataUrl ? 'Đổi ảnh khác' : 'Chọn ảnh minh chứng'}
                      <input
                        data-testid="proof-file-input"
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => void handleProofFileSelected(e)}
                        className="sr-only"
                      />
                    </label>
                    {proofImageDataUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setProofImageDataUrl('');
                          setProofFileName('');
                        }}
                        className="px-3 py-2 text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] rounded-lg hover:bg-[#FEE2E2] cursor-pointer"
                      >
                        Bỏ ảnh
                      </button>
                    )}
                  </div>
                </div>

                {/* Metadata Fields */}
                <div className="lg:col-span-7 space-y-4">
                  <div>
                    <label
                      htmlFor="proof-title-input"
                      className="block text-xs font-semibold text-[#15221B] mb-1.5"
                    >
                      Tiêu đề ảnh minh chứng *
                    </label>
                    <input
                      id="proof-title-input"
                      data-testid="proof-title-input"
                      type="text"
                      value={proofTitle}
                      onChange={(e) => setProofTitle(e.target.value)}
                      placeholder="VD: Sao kê đợt 1 chuyển khoản quỹ Đông trao yêu thương"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D4DCD2] rounded-lg focus:outline-none focus:border-[#0F6A4A]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label
                        htmlFor="proof-category-select"
                        className="block text-xs font-semibold text-[#15221B] mb-1.5"
                      >
                        Phân loại
                      </label>
                      <select
                        id="proof-category-select"
                        value={proofCategory}
                        onChange={(e) => setProofCategory(e.target.value as ProofCategory)}
                        className="w-full px-3 py-2.5 text-xs bg-white border border-[#D4DCD2] rounded-lg focus:outline-none focus:border-[#0F6A4A]"
                      >
                        <option value="finance">{PROOF_CATEGORY_LABELS.finance}</option>
                        <option value="handover">{PROOF_CATEGORY_LABELS.handover}</option>
                        <option value="booth">{PROOF_CATEGORY_LABELS.booth}</option>
                        <option value="other">{PROOF_CATEGORY_LABELS.other}</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="proof-date-input"
                        className="block text-xs font-semibold text-[#15221B] mb-1.5"
                      >
                        Ngày ghi nhận
                      </label>
                      <input
                        id="proof-date-input"
                        type="text"
                        value={proofDateLabel}
                        onChange={(e) => setProofDateLabel(e.target.value)}
                        placeholder="15/12/2026"
                        className="w-full px-3 py-2.5 text-xs bg-white border border-[#D4DCD2] rounded-lg focus:outline-none focus:border-[#0F6A4A]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="proof-amount-input"
                        className="block text-xs font-semibold text-[#15221B] mb-1.5"
                      >
                        Giá trị / Quy mô (tùy chọn)
                      </label>
                      <input
                        id="proof-amount-input"
                        type="text"
                        value={proofAmountLabel}
                        onChange={(e) => setProofAmountLabel(e.target.value)}
                        placeholder="VD: 5.500.000 đ / 50 suất"
                        className="w-full px-3 py-2.5 text-xs bg-white border border-[#D4DCD2] rounded-lg focus:outline-none focus:border-[#0F6A4A]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="proof-caption-input"
                      className="block text-xs font-semibold text-[#15221B] mb-1.5"
                    >
                      Mô tả chi tiết / Ghi chú minh bạch
                    </label>
                    <textarea
                      id="proof-caption-input"
                      data-testid="proof-caption-input"
                      rows={3}
                      value={proofCaption}
                      onChange={(e) => setProofCaption(e.target.value)}
                      placeholder="Ghi rõ nội dung giao dịch, đợt mua hàng hoặc địa điểm trao quà..."
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D4DCD2] rounded-lg focus:outline-none focus:border-[#0F6A4A]"
                    />
                  </div>

                  {proofError && (
                    <p
                      role="alert"
                      className="text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3.5 py-2.5"
                    >
                      {proofError}
                    </p>
                  )}

                  {proofNotice && (
                    <p
                      role="status"
                      data-testid="proof-upload-success"
                      className="text-xs font-semibold text-[#0F6A4A] bg-[#EDF5F0] border border-[#9FD5B9] rounded-lg px-3.5 py-2.5"
                    >
                      {proofNotice}
                    </p>
                  )}

                  <button
                    type="submit"
                    data-testid="submit-proof-btn"
                    disabled={savingProof}
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-bold text-white bg-[#0F6A4A] rounded-xl hover:bg-[#0B5339] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    {savingProof ? 'Đang đăng tải...' : 'Đăng tải ảnh minh chứng công khai'}
                  </button>
                </div>
              </div>
            </form>

            {/* Uploaded Proof Photos Management Grid */}
            <div className="bg-white border border-[#E2E7E0] rounded-2xl p-6 sm:p-8 space-y-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-[#15221B]">
                    Danh sách ảnh minh chứng đã đăng ({proofPhotos.length})
                  </h3>
                  <p className="text-xs text-[#4B5D52] mt-0.5">
                    Mọi ảnh dưới đây đang hiển thị công khai tại mục Ảnh minh chứng ở Trang chủ.
                  </p>
                </div>
              </div>

              {proofPhotos.length === 0 ? (
                <p className="text-xs sm:text-sm text-[#5E7065] bg-[#F9FAF8] border border-[#E2E7E0] rounded-xl p-6 text-center">
                  Chưa có ảnh minh chứng nào. Hãy chọn ảnh ở khung phía trên để đăng tải.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {proofPhotos.map((proof) => {
                    const isConfirmingDelete = pendingDeleteProofId === proof.id;
                    return (
                      <div
                        key={proof.id}
                        className="border border-[#E2E7E0] rounded-xl overflow-hidden bg-[#F9FAF8] flex flex-col"
                      >
                        <div className="relative aspect-[4/3] bg-[#EDF2ED]">
                          <img
                            src={proof.imageDataUrl}
                            alt={proof.title}
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute top-2.5 left-2.5 px-2 py-0.5 text-[11px] font-semibold bg-white/95 text-[#0F6A4A] rounded">
                            {PROOF_CATEGORY_LABELS[proof.category]}
                          </span>
                        </div>
                        <div className="p-4 flex flex-col flex-1 space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] text-[#5E7065]">
                            <span>{proof.dateLabel || '—'}</span>
                            {proof.amountLabel && (
                              <span className="font-mono font-bold text-[#0F6A4A]">
                                {proof.amountLabel}
                              </span>
                            )}
                          </div>
                          <p className="font-bold text-sm text-[#15221B]">{proof.title}</p>
                          {proof.caption && (
                            <p className="text-xs text-[#4B5D52] line-clamp-2 flex-1">
                              {proof.caption}
                            </p>
                          )}

                          <div className="pt-2.5 flex items-center justify-end gap-2">
                            {isConfirmingDelete ? (
                              <>
                                <button
                                  type="button"
                                  disabled={savingProof}
                                  onClick={() => void handleConfirmDeleteProof(proof)}
                                  className="px-2.5 py-1 text-xs font-semibold text-white bg-[#B91C1C] rounded hover:bg-[#991B1B] cursor-pointer"
                                >
                                  Xác nhận xóa
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPendingDeleteProofId(null)}
                                  className="px-2.5 py-1 text-xs font-semibold text-[#4B5D52] bg-[#E2E7E0] rounded cursor-pointer"
                                >
                                  Thôi
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setPendingDeleteProofId(proof.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] rounded hover:bg-[#FEE2E2] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Xóa ảnh
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* SUB-TAB 1: STRICTLY ADMIN-ONLY ORDER & STUDENT LOOKUP */}
        {activeSubTab === 'lookup' && (
          <div className="bg-white border border-[#E2E7E0] rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E2E7E0]">
              <div className="flex items-center gap-3">
                <img
                  src={CAMPAIGN_ASSETS.apdLogo}
                  alt="Logo APD"
                  className="h-9 w-auto object-contain shrink-0"
                />
                <img
                  src={CAMPAIGN_ASSETS.facultyLogo}
                  alt="Logo Khoa Kinh tế"
                  className="h-9 w-auto object-contain shrink-0"
                />
                <div>
                  <p className="text-xs font-bold text-[#15221B]">{CAMPAIGN_UNIVERSITY}</p>
                  <p className="text-xs font-semibold text-[#0F6A4A]">
                    {CAMPAIGN_FACULTY} · Tra cứu & Đối chiếu đơn hàng (Chỉ dành cho Quản trị viên)
                  </p>
                </div>
              </div>
              <div className="text-xs font-semibold text-[#0F6A4A] bg-[#EDF5F0] px-3.5 py-2 rounded-lg tabular-nums self-start sm:self-auto">
                {waitingPickupOrders.length} đơn chờ nhận · {contributions.length} tổng lượt đóng góp
              </div>
            </div>

            <form onSubmit={(e) => void handleSearch(e)} className="space-y-3">
              <label
                htmlFor="admin-order-lookup-input"
                className="block text-sm font-semibold text-[#15221B]"
              >
                Tra cứu theo Mã nhận hàng (DTYT-...), Mã số sinh viên (MSV) hoặc Họ tên
              </label>
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#5E7065] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="admin-order-lookup-input"
                    type="text"
                    value={queryText}
                    onChange={(e) => setQueryText(e.target.value)}
                    placeholder="Nhập MSV (VD: 71731011001), họ tên hoặc mã đơn (DTYT-...)..."
                    className="w-full pl-10 pr-4 py-3 text-sm bg-white border border-[#D4DCD2] rounded-lg text-[#15221B] placeholder:text-[#7A8A80] focus:outline-none focus:border-[#0F6A4A]"
                  />
                </div>
                <button
                  type="submit"
                  className="px-6 py-3 text-sm font-semibold text-white bg-[#0F6A4A] rounded-lg hover:bg-[#0B5339] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Tra cứu ngay
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#5E7065]">
                <span>Thử nhanh MSV K17:</span>
                {['71731011001', '71731011050', '71731011100', '7163101181'].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => void handleSearch(undefined, sample)}
                    className="font-mono text-[#0F6A4A] hover:underline underline-offset-4 cursor-pointer"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </form>

            {submittedQuery && (
              <div data-testid="lookup-results" className="pt-5 border-t border-[#E2E7E0] space-y-5">
                {searchingCloud && (
                  <p className="text-sm text-[#4B5D52]">Đang đối chiếu dữ liệu đám mây...</p>
                )}

                {!searchingCloud && !effectiveStudent && localLookup.matchedContributions.length === 0 ? (
                  <div className="bg-[#F9FAF8] border border-[#E2E7E0] rounded-xl p-6 text-center space-y-1.5">
                    <p className="text-sm font-semibold text-[#15221B]">
                      Không tìm thấy kết quả khớp với “{submittedQuery}”
                    </p>
                    <p className="text-xs text-[#4B5D52]">
                      Kiểm tra lại MSV, mã đơn (DTYT-XXXXXX) hoặc tải thêm danh sách sinh viên.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {effectiveStudent && (
                      <div className="bg-[#F9FAF8] border border-[#E2E7E0] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <p className="text-xs font-medium text-[#0F6A4A] mb-1">
                            Hồ sơ sinh viên khớp mã số
                          </p>
                          <h3 className="text-lg font-bold text-[#15221B]">
                            {effectiveStudent.fullName}
                          </h3>
                          <p className="text-sm text-[#4B5D52] mt-0.5">
                            MSV:{' '}
                            <span className="font-mono font-semibold text-[#15221B]">
                              {effectiveStudent.studentId}
                            </span>
                            {effectiveStudent.className ? ` · Lớp ${effectiveStudent.className}` : ''}
                            {effectiveStudent.faculty ? ` · ${effectiveStudent.faculty}` : ''}
                          </p>
                        </div>
                        <div className="text-left sm:text-right">
                          <p className="text-xs text-[#5E7065]">Số lượt đóng góp</p>
                          <p className="font-mono text-lg font-semibold text-[#0F6A4A] tabular-nums">
                            {localLookup.matchedContributions.length} lượt
                          </p>
                        </div>
                      </div>
                    )}

                    {localLookup.matchedContributions.map((order) => {
                      const canCert = isEligibleForCertificate(order.amount);
                      return (
                        <div
                          key={order.id}
                          className="bg-[#F9FAF8] border border-[#E2E7E0] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                              <span className="font-mono text-sm font-bold text-[#15221B]">
                                {order.pickupCode}
                              </span>
                              <span className="text-[#9AA89F]">·</span>
                              <span className="text-sm font-semibold text-[#15221B]">
                                {order.donorName}
                              </span>
                              <span className="text-[#9AA89F]">·</span>
                              <span className="font-mono text-sm font-semibold text-[#0F6A4A] tabular-nums">
                                {formatVnd(order.amount)}
                              </span>
                            </div>
                            <p className="text-sm text-[#4B5D52]">{order.itemsSummary}</p>
                            <p className="text-xs font-medium text-[#4B5D52]">
                              Trạng thái:{' '}
                              {order.pickupStatus === 'picked_up' ? (
                                <span className="text-[#0F6A4A] font-semibold">
                                  Đã đối chiếu & giao hàng tại Sảnh Tòa C
                                </span>
                              ) : order.pickupStatus === 'paid_waiting_pickup' ? (
                                <span className="text-[#B45309] font-semibold">
                                  Đã thanh toán trước — Chờ nhận hàng
                                </span>
                              ) : (
                                <span className="text-[#0F6A4A] font-semibold">
                                  Ủng hộ trực tiếp (đã xác nhận)
                                </span>
                              )}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                            {canCert ? (
                              <button
                                type="button"
                                onClick={() => onViewCertificate(order)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#15221B] bg-white border border-[#D4DCD2] rounded-lg hover:bg-[#EDF5F0] cursor-pointer"
                              >
                                <Award className="w-3.5 h-3.5 text-[#0F6A4A]" />
                                Xem chứng nhận
                              </button>
                            ) : (
                              <span className="text-xs text-[#7A8A80] px-2.5 py-1.5 bg-white border border-[#E2E7E0] rounded-lg">
                                Đơn dưới 50k (không cấp chứng nhận)
                              </span>
                            )}

                            {order.pickupStatus === 'paid_waiting_pickup' && (
                              <button
                                type="button"
                                onClick={() => void onMarkPickedUp(order)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F6A4A] rounded-lg hover:bg-[#0B5339] cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Xác nhận đã giao hàng
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Recent Orders Queue for Quick Admin Verification */}
            <div className="pt-5 border-t border-[#E2E7E0] space-y-3">
              <h3 className="text-sm font-bold text-[#15221B]">
                Danh sách đơn hàng gần nhất ({contributions.length})
              </h3>
              {contributions.length === 0 ? (
                <p className="text-xs text-[#5E7065] bg-[#F9FAF8] border border-[#E2E7E0] rounded-xl p-5 text-center">
                  Chưa có đơn hàng nào được ghi nhận. Khi người dùng đặt món hoặc ủng hộ, danh sách
                  đối chiếu sẽ tự động xuất hiện tại đây.
                </p>
              ) : (
                <div className="divide-y divide-[#EDF2ED] border border-[#E2E7E0] rounded-xl overflow-hidden">
                  {contributions.slice(0, 15).map((order) => (
                    <div
                      key={order.id}
                      className="p-4 bg-white flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="font-semibold text-[#15221B]">
                          <span className="font-mono text-[#0F6A4A]">{order.pickupCode}</span> ·{' '}
                          {order.donorName}
                          {order.studentId ? ` (MSV ${order.studentId})` : ''}
                        </p>
                        <p className="text-[#4B5D52] truncate">{order.itemsSummary}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <span className="font-mono font-bold text-[#0F6A4A] tabular-nums">
                          {formatVnd(order.amount)}
                        </span>
                        {order.pickupStatus === 'paid_waiting_pickup' ? (
                          <button
                            type="button"
                            onClick={() => void onMarkPickedUp(order)}
                            className="px-3 py-1.5 font-semibold text-white bg-[#0F6A4A] rounded-md hover:bg-[#0B5339] cursor-pointer"
                          >
                            Giao hàng
                          </button>
                        ) : (
                          <span className="px-2.5 py-1 rounded-md bg-[#EDF5F0] text-[#0F6A4A] font-semibold">
                            {order.pickupStatus === 'picked_up' ? 'Đã giao' : 'Ủng hộ trực tiếp'}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* SUB-TAB 2: STRICTLY ADMIN-ONLY MENU PRICE MANAGER */}
        {activeSubTab === 'menu' && (
          <div className="bg-white border border-[#E2E7E0] rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-2xl font-bold text-[#15221B]">
                  Điều chỉnh giá Menu Gian hàng ({products.length} món)
                </h3>
                <p className="text-xs text-[#4B5D52] mt-1">
                  Chỉ Quản trị viên mới có thể thay đổi giá bán, ghi chú combo, tình trạng còn/hết
                  hàng hoặc thêm món mới.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  disabled={savingPrices}
                  onClick={() => void handleResetMenuPrices()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#4B5D52] bg-white border border-[#D4DCD2] rounded-lg hover:text-[#15221B] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Khôi phục giá gốc
                </button>
                <button
                  type="button"
                  data-testid="save-menu-prices-btn"
                  disabled={savingPrices}
                  onClick={() => void handleSaveMenuPrices()}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0F6A4A] rounded-lg hover:bg-[#0B5339] disabled:opacity-60 cursor-pointer"
                >
                  {savingPrices ? 'Đang lưu...' : 'Lưu bảng giá mới'}
                </button>
              </div>
            </div>

            {priceNotice && (
              <p
                role="status"
                className="text-xs font-medium text-[#0F6A4A] bg-[#EDF5F0] border border-[#CBE4D6] rounded-lg px-4 py-2.5"
              >
                {priceNotice}
              </p>
            )}

            <div className="overflow-x-auto border border-[#E2E7E0] rounded-xl">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F9FAF8] border-b border-[#E2E7E0] text-xs text-[#5E7065]">
                    <th className="py-3 pl-4 pr-3 font-semibold">Tên món</th>
                    <th className="py-3 px-3 font-semibold">Nhóm</th>
                    <th className="py-3 px-3 font-semibold">Giá bán (VND)</th>
                    <th className="py-3 px-3 font-semibold">Ghi chú Combo</th>
                    <th className="py-3 pl-3 pr-4 font-semibold text-right">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF2ED]">
                  {products.map((product) => {
                    const draft = priceDrafts[product.id] || {
                      price: String(product.price),
                      comboNote: product.comboNote || '',
                      inStock: product.inStock,
                    };
                    return (
                      <tr key={product.id} className="hover:bg-[#F9FAF8]">
                        <td className="py-3 pl-4 pr-3 font-semibold text-[#15221B]">
                          {product.name}
                          <span className="block text-[11px] font-normal text-[#5E7065]">
                            {product.unitLabel}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-xs text-[#4B5D52] whitespace-nowrap">
                          {product.categoryLabel}
                        </td>
                        <td className="py-3 px-3">
                          <input
                            type="number"
                            min={MIN_CONTRIBUTION_VND}
                            step={500}
                            aria-label={`Giá ${product.name}`}
                            value={draft.price}
                            onChange={(e) =>
                              setPriceDrafts((prev) => ({
                                ...prev,
                                [product.id]: { ...draft, price: e.target.value },
                              }))
                            }
                            className="w-28 px-2.5 py-1.5 text-xs font-mono bg-white border border-[#D4DCD2] rounded-md focus:outline-none focus:border-[#0F6A4A] tabular-nums"
                          />
                        </td>
                        <td className="py-3 px-3">
                          <input
                            type="text"
                            aria-label={`Combo ${product.name}`}
                            value={draft.comboNote}
                            onChange={(e) =>
                              setPriceDrafts((prev) => ({
                                ...prev,
                                [product.id]: { ...draft, comboNote: e.target.value },
                              }))
                            }
                            placeholder="VD: 5.000 đ / 2 gói"
                            className="w-44 px-2.5 py-1.5 text-xs bg-white border border-[#D4DCD2] rounded-md focus:outline-none focus:border-[#0F6A4A]"
                          />
                        </td>
                        <td className="py-3 pl-3 pr-4 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setPriceDrafts((prev) => ({
                                ...prev,
                                [product.id]: { ...draft, inStock: !draft.inStock },
                              }))
                            }
                            className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                              draft.inStock
                                ? 'bg-[#EDF5F0] text-[#0F6A4A]'
                                : 'bg-[#FEF2F2] text-[#B91C1C]'
                            }`}
                          >
                            {draft.inStock ? 'Còn hàng' : 'Tạm hết'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Add New Product Form */}
            <form
              onSubmit={(e) => void handleAddNewMenuItem(e)}
              className="bg-[#F9FAF8] border border-[#E2E7E0] rounded-xl p-5 space-y-4"
            >
              <h4 className="text-sm font-bold text-[#15221B] inline-flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-[#0F6A4A]" />
                Thêm món mới vào Menu gian hàng
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <input
                  type="text"
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  placeholder="Tên món mới..."
                  className="px-3 py-2 text-xs bg-white border border-[#D4DCD2] rounded-lg focus:outline-none focus:border-[#0F6A4A]"
                />
                <select
                  value={newItemCategory}
                  onChange={(e) => setNewItemCategory(e.target.value as MenuCategory)}
                  className="px-3 py-2 text-xs bg-white border border-[#D4DCD2] rounded-lg focus:outline-none focus:border-[#0F6A4A]"
                >
                  <option value="food">Đồ ăn</option>
                  <option value="drink">Đồ uống</option>
                  <option value="gift">Quà tặng</option>
                </select>
                <input
                  type="number"
                  min={MIN_CONTRIBUTION_VND}
                  step={500}
                  value={newItemPrice}
                  onChange={(e) => setNewItemPrice(e.target.value)}
                  placeholder="Giá (VND)"
                  className="px-3 py-2 text-xs font-mono bg-white border border-[#D4DCD2] rounded-lg focus:outline-none focus:border-[#0F6A4A]"
                />
                <input
                  type="text"
                  value={newItemUnit}
                  onChange={(e) => setNewItemUnit(e.target.value)}
                  placeholder="Đơn vị (VD: 1 cốc)"
                  className="px-3 py-2 text-xs bg-white border border-[#D4DCD2] rounded-lg focus:outline-none focus:border-[#0F6A4A]"
                />
                <button
                  type="submit"
                  disabled={savingPrices}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0F6A4A] rounded-lg hover:bg-[#0B5339] cursor-pointer"
                >
                  + Thêm món
                </button>
              </div>
            </form>
          </div>
        )}

        {/* SUB-TAB 3: ADMIN QR UPLOAD & OFFICIAL CERTIFICATE SIGNATURE */}
        {activeSubTab === 'qr_cert' && (
          <div className="space-y-8">
            {/* PANEL A: PAYMENT QR CODE UPLOADER */}
            <div className="bg-white border border-[#E2E7E0] rounded-2xl p-6 sm:p-8 space-y-6">
              <div>
                <h3 className="font-display text-2xl font-bold text-[#15221B] inline-flex items-center gap-2">
                  <QrCode className="w-5 h-5 text-[#0F6A4A]" />
                  Cấu hình & Tải lên Mã QR Thanh toán (VietQR)
                </h3>
                <p className="text-xs text-[#4B5D52] mt-1">
                  Tải lên ảnh mã QR ngân hàng chính thức của chiến dịch. Người dùng khi thanh toán
                  sẽ thấy mã QR này và có thể nhấn “Tải mã QR (PNG)” về máy để quét ngay trên ứng
                  dụng ngân hàng.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-5 bg-[#F9FAF8] border border-[#D4DCD2] rounded-xl p-5 flex flex-col items-center justify-center min-h-[230px] text-center space-y-3">
                  {draftQrDataUrl ? (
                    <>
                      <img
                        data-testid="admin-qr-preview"
                        src={draftQrDataUrl}
                        alt="Xem trước mã QR thanh toán đã tải lên"
                        className="max-h-44 max-w-full rounded-lg border border-[#E2E7E0] bg-white p-1.5 object-contain"
                      />
                      <p className="text-[11px] font-semibold text-[#0F6A4A]">
                        Ảnh mã QR đã sẵn sàng hiển thị ở cổng thanh toán
                      </p>
                    </>
                  ) : (
                    <div className="space-y-1.5">
                      <QrCode className="w-10 h-10 text-[#0F6A4A] mx-auto opacity-75" />
                      <p className="text-sm font-semibold text-[#15221B]">
                        Đang dùng mã QR tạo tự động theo STK
                      </p>
                      <p className="text-xs text-[#5E7065]">
                        Tải ảnh QR VietQR / Techcombank của Ban Tổ Chức để hiển thị ảnh QR gốc sắc
                        nét.
                      </p>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F6A4A] rounded-lg hover:bg-[#0B5339] cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      Tải ảnh QR lên
                      <input
                        data-testid="qr-file-input"
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => void handleQrFileChange(e)}
                        className="sr-only"
                      />
                    </label>
                    {draftQrDataUrl && (
                      <button
                        type="button"
                        onClick={() => void handleResetPaymentQr()}
                        className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] rounded-lg hover:bg-[#FEE2E2] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Xóa ảnh QR
                      </button>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-7 space-y-4">
                  <div>
                    <label
                      htmlFor="admin-bank-name"
                      className="block text-xs font-medium text-[#4B5D52] mb-1"
                    >
                      Tên ngân hàng
                    </label>
                    <input
                      id="admin-bank-name"
                      type="text"
                      value={draftBankName}
                      onChange={(e) => setDraftBankName(e.target.value)}
                      placeholder={BANK_TRANSFER_INFO.bankName}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D4DCD2] rounded-lg focus:outline-none focus:border-[#0F6A4A]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="admin-account-number"
                        className="block text-xs font-medium text-[#4B5D52] mb-1"
                      >
                        Số tài khoản
                      </label>
                      <input
                        id="admin-account-number"
                        type="text"
                        value={draftAccountNumber}
                        onChange={(e) => setDraftAccountNumber(e.target.value)}
                        placeholder={BANK_TRANSFER_INFO.accountNumber}
                        className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-[#D4DCD2] rounded-lg focus:outline-none focus:border-[#0F6A4A]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="admin-account-holder"
                        className="block text-xs font-medium text-[#4B5D52] mb-1"
                      >
                        Chủ tài khoản
                      </label>
                      <input
                        id="admin-account-holder"
                        type="text"
                        value={draftAccountHolder}
                        onChange={(e) => setDraftAccountHolder(e.target.value)}
                        placeholder={BANK_TRANSFER_INFO.accountHolder}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D4DCD2] rounded-lg focus:outline-none focus:border-[#0F6A4A]"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={savingQr}
                    onClick={() => void handleSavePaymentQr()}
                    className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0F6A4A] rounded-lg hover:bg-[#0B5339] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {savingQr ? 'Đang lưu...' : 'Lưu mã QR thanh toán'}
                  </button>

                  {qrNotice && (
                    <p
                      role="status"
                      className="text-xs font-medium text-[#0F6A4A] bg-[#EDF5F0] border border-[#CBE4D6] rounded-lg px-4 py-2.5"
                    >
                      {qrNotice}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* PANEL B: CERTIFICATE SIGNATURE */}
            <div className="bg-white border border-[#E2E7E0] rounded-2xl p-6 sm:p-8 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-2xl font-bold text-[#15221B] inline-flex items-center gap-2">
                    <PenLine className="w-5 h-5 text-[#0F6A4A]" />
                    Chữ ký Ban Tổ Chức trên Giấy Chứng Nhận (từ {formatVnd(CERTIFICATE_THRESHOLD_VND)} trở lên)
                  </h3>
                  <p className="text-xs text-[#4B5D52] mt-1">
                    Tải ảnh chữ ký (PNG nền trong hoặc ảnh chụp chữ ký nền trắng) để hệ thống tự
                    động tách nền và gắn lên Giấy Chứng Nhận bản ngang.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onViewCertificate(
                      contributions.find((c) => isEligibleForCertificate(c.amount)) || {
                        id: 'preview-sample',
                        donorName: 'Lê Bá Quang Anh',
                        studentId: '71731011001',
                        className: 'DAUTHAU17A · Khoa Kinh tế',
                        amount: 100_000,
                        type: 'donation',
                        itemsSummary: 'Mẫu xem trước Giấy Chứng Nhận Nhà Hảo Tâm',
                        pickupCode: 'DTYT-202600',
                        pickupStatus: 'direct_donation',
                        paymentMethod: 'vietqr',
                        message: '',
                        isPublic: false,
                        ownerUid: 'preview',
                        createdAtIso: new Date().toISOString(),
                      },
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F6A4A] bg-[#EDF5F0] rounded-lg hover:bg-[#DCECE3] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Award className="w-3.5 h-3.5" />
                  Xem mẫu Giấy Chứng Nhận (ngang)
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-5 bg-[#F9FAF8] border border-[#D4DCD2] rounded-xl p-5 flex flex-col items-center justify-center min-h-[175px] text-center space-y-3">
                  {draftSignatureUrl ? (
                    <>
                      <img
                        data-testid="admin-signature-preview"
                        src={draftSignatureUrl}
                        alt="Xem trước chữ ký Ban Tổ Chức đã tải lên"
                        className="max-h-24 max-w-full object-contain"
                      />
                      <p className="text-[11px] font-medium text-[#0F6A4A]">
                        Chữ ký đã sẵn sàng hiển thị trên Giấy Chứng Nhận
                      </p>
                    </>
                  ) : (
                    <div className="space-y-1.5">
                      <p className="text-sm font-semibold text-[#15221B]">Chữ ký đang để trống</p>
                      <p className="text-xs text-[#5E7065]">
                        Tải ảnh chữ ký PNG/JPG để hiển thị dưới mục TM. BAN TỔ CHỨC.
                      </p>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F6A4A] rounded-lg hover:bg-[#0B5339] cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      Tải ảnh chữ ký lên
                      <input
                        data-testid="signature-file-input"
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => void handleSignatureFileChange(e)}
                        className="sr-only"
                      />
                    </label>
                    {draftSignatureUrl && (
                      <button
                        type="button"
                        onClick={() => void handleClearSignature()}
                        className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] rounded-lg hover:bg-[#FEE2E2] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Để trống lại
                      </button>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-7 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="admin-signer-name"
                        className="block text-xs font-medium text-[#4B5D52] mb-1"
                      >
                        Họ tên người ký (tùy chọn)
                      </label>
                      <input
                        id="admin-signer-name"
                        type="text"
                        value={draftSignerName}
                        onChange={(e) => setDraftSignerName(e.target.value)}
                        placeholder="VD: Nguyễn Văn A"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D4DCD2] rounded-lg focus:outline-none focus:border-[#0F6A4A]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="admin-signer-role"
                        className="block text-xs font-medium text-[#4B5D52] mb-1"
                      >
                        Chức vụ người ký (tùy chọn)
                      </label>
                      <input
                        id="admin-signer-role"
                        type="text"
                        value={draftSignerRole}
                        onChange={(e) => setDraftSignerRole(e.target.value)}
                        placeholder="VD: BÍ THƯ LIÊN CHI ĐOÀN KHOA KINH TẾ"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D4DCD2] rounded-lg focus:outline-none focus:border-[#0F6A4A]"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={savingSig}
                    onClick={() => void handleSaveSignature()}
                    className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0F6A4A] rounded-lg hover:bg-[#0B5339] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {savingSig ? 'Đang lưu...' : 'Lưu chữ ký lên Chứng nhận'}
                  </button>

                  {sigNotice && (
                    <p
                      role="status"
                      className="text-xs font-medium text-[#0F6A4A] bg-[#EDF5F0] border border-[#CBE4D6] rounded-lg px-4 py-2.5"
                    >
                      {sigNotice}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SUB-TAB 4: ADMIN DELEGATION & REVOCATION + STUDENT DIRECTORY */}
        {activeSubTab === 'admins_students' && (
          <div className="space-y-8">
            {/* ADMIN ACCESS CONTROL (GRANT & REVOKE) */}
            <div
              data-testid="admin-access-control-panel"
              className="bg-white border border-[#E2E7E0] rounded-2xl p-6 sm:p-8 space-y-6"
            >
              <div>
                <h3 className="font-display text-2xl font-bold text-[#15221B] inline-flex items-center gap-2">
                  <UserCheck className="w-5 h-5 text-[#0F6A4A]" />
                  Kiểm soát Phân quyền Quản trị viên
                </h3>
                <p className="text-xs text-[#4B5D52] mt-1">
                  Chỉ định thêm thành viên Ban Tổ Chức (theo email Google) để cấp toàn quyền tra cứu
                  đơn hàng và điều chỉnh giá, hoặc hủy bỏ tư cách quản trị viên bất cứ lúc nào.
                </p>
              </div>

              {/* Grant New Admin Form */}
              <form
                onSubmit={(e) => void handleGrantAdminSubmit(e)}
                className="bg-[#F9FAF8] border border-[#E2E7E0] rounded-xl p-5 space-y-4"
              >
                <p className="text-sm font-bold text-[#15221B] inline-flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4 text-[#0F6A4A]" />
                  Chỉ định thêm Quản trị viên mới
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <input
                    type="email"
                    required
                    value={newAdminEmail}
                    onChange={(e) => {
                      setNewAdminEmail(e.target.value);
                      setAdminRoleError(null);
                    }}
                    placeholder="Nhập email Google (VD: thanhvien.btc@gmail.com)"
                    className="sm:col-span-5 px-3.5 py-2.5 text-sm bg-white border border-[#D4DCD2] rounded-lg focus:outline-none focus:border-[#0F6A4A]"
                  />
                  <input
                    type="text"
                    value={newAdminName}
                    onChange={(e) => setNewAdminName(e.target.value)}
                    placeholder="Họ tên / Vai trò (VD: Thủ quỹ Khoa Kinh tế)"
                    className="sm:col-span-4 px-3.5 py-2.5 text-sm bg-white border border-[#D4DCD2] rounded-lg focus:outline-none focus:border-[#0F6A4A]"
                  />
                  <button
                    type="submit"
                    disabled={savingAdminRole}
                    className="sm:col-span-3 px-4 py-2.5 text-sm font-semibold text-white bg-[#0F6A4A] rounded-lg hover:bg-[#0B5339] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {savingAdminRole ? 'Đang cấp...' : 'Chỉ định Quản trị'}
                  </button>
                </div>

                {adminRoleError && (
                  <p role="alert" className="text-xs font-medium text-[#B91C1C]">
                    {adminRoleError}
                  </p>
                )}
                {adminRoleNotice && (
                  <p
                    role="status"
                    className="text-xs font-medium text-[#0F6A4A] bg-[#EDF5F0] border border-[#CBE4D6] rounded-lg px-4 py-2.5"
                  >
                    {adminRoleNotice}
                  </p>
                )}
              </form>

              {/* Current Admin Roster with Revoke Control */}
              <div className="divide-y divide-[#EDF2ED] border border-[#E2E7E0] rounded-xl overflow-hidden">
                {adminRoster.map((admin) => {
                  const isSuper = !canRevokeAdminEmail(admin.email);
                  const isConfirming = pendingRevokeEmail === admin.email;
                  return (
                    <div
                      key={admin.email}
                      className="p-4 sm:px-5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-bold text-[#15221B] truncate">
                            {admin.displayName || 'Quản trị viên Ban Tổ Chức'}
                          </p>
                          {isSuper ? (
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#FEF3C7] text-[#92400E]">
                              Quản trị viên chính (Mặc định)
                            </span>
                          ) : (
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#EDF5F0] text-[#0F6A4A]">
                              Được ủy quyền
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-mono text-[#4B5D52] mt-0.5">{admin.email}</p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isSuper ? (
                          <span className="text-xs text-[#7A8A80]">
                            Được bảo vệ ({BOOTSTRAPPED_ADMIN_EMAIL})
                          </span>
                        ) : isConfirming ? (
                          <>
                            <button
                              type="button"
                              disabled={savingAdminRole}
                              onClick={() => void handleConfirmRevoke(admin.email)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#B91C1C] rounded-lg hover:bg-[#991B1B] cursor-pointer"
                            >
                              Xác nhận hủy quyền
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingRevokeEmail(null)}
                              className="px-3 py-1.5 text-xs font-semibold text-[#4B5D52] bg-[#F1F4F0] rounded-lg hover:bg-[#E2E7E0] cursor-pointer"
                            >
                              Thôi
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPendingRevokeEmail(admin.email)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] rounded-lg hover:bg-[#FEE2E2] transition-colors cursor-pointer"
                          >
                            <ShieldOff className="w-3.5 h-3.5" />
                            Hủy bỏ tư cách Quản trị viên
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* STUDENT DIRECTORY CSV UPLOAD */}
            <div className="bg-white border border-[#E2E7E0] rounded-2xl p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-2xl font-bold text-[#15221B]">
                    Danh bạ Mã số sinh viên ({students.length} sinh viên)
                  </h3>
                  <p className="text-xs text-[#4B5D52] mt-1">
                    Đã nạp sẵn toàn bộ sinh viên Khóa 17 Khoa Kinh tế. Bạn có thể tải thêm file CSV
                    cho các khóa khác để tự động điền họ tên khi đặt hàng.
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleDownloadTemplate}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F6A4A] hover:underline cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Tải file mẫu CSV
                  </button>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#15221B] bg-[#F9FAF8] border border-[#D4DCD2] rounded-lg hover:border-[#0F6A4A] cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#0F6A4A]" />
                    Chọn tệp CSV
                    <input
                      type="file"
                      accept=".csv,.tsv,.txt,text/csv,text/plain"
                      onChange={(e) => void handleFileSelected(e)}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 space-y-3">
                  <textarea
                    rows={6}
                    value={rawInputText}
                    onChange={(e) => {
                      setRawInputText(e.target.value);
                      setUploadNotice(null);
                    }}
                    placeholder={`Định dạng mỗi dòng: MSV, Họ và tên, Lớp, Khoa\nVí dụ:\n7163101181, Hoàng Thị Bích Ngọc, K16-KT01, Khoa Kinh tế`}
                    className="w-full p-4 text-xs font-mono bg-[#F9FAF8] border border-[#D4DCD2] rounded-xl text-[#15221B] placeholder:text-[#7A8A80] focus:outline-none focus:border-[#0F6A4A]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-[#4B5D52]">
                      {parsedPreview.records.length > 0
                        ? `Đọc được ${parsedPreview.records.length} sinh viên hợp lệ.`
                        : 'Hỗ trợ CSV, TSV hoặc copy-paste trực tiếp từ Excel.'}
                    </p>
                    <button
                      type="button"
                      disabled={uploading || parsedPreview.records.length === 0}
                      onClick={() => void handleSaveStudentList()}
                      className="px-5 py-2 text-xs font-semibold text-white bg-[#0F6A4A] rounded-lg hover:bg-[#0B5339] disabled:opacity-50 cursor-pointer"
                    >
                      {uploading ? 'Đang lưu...' : 'Lưu danh sách sinh viên'}
                    </button>
                  </div>
                  {uploadNotice && (
                    <p
                      role="status"
                      className="text-xs font-medium text-[#0F6A4A] bg-[#EDF5F0] border border-[#CBE4D6] rounded-lg px-4 py-2.5"
                    >
                      {uploadNotice}
                    </p>
                  )}
                </div>

                <div className="lg:col-span-5 bg-[#F9FAF8] border border-[#E2E7E0] rounded-xl overflow-hidden flex flex-col">
                  <div className="px-4 py-3 border-b border-[#E2E7E0] flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#15221B]">
                      Xem trước danh bạ ({students.length} SV)
                    </span>
                  </div>
                  <div className="divide-y divide-[#EDF2ED] max-h-56 overflow-y-auto">
                    {(parsedPreview.records.length > 0 ? parsedPreview.records : students)
                      .slice(0, 12)
                      .map((st) => (
                        <div
                          key={st.studentId}
                          className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-[#15221B] truncate">{st.fullName}</p>
                            <p className="text-[#5E7065] truncate">
                              {[st.className, st.faculty].filter(Boolean).join(' · ') || 'Sinh viên'}
                            </p>
                          </div>
                          <span className="font-mono font-medium text-[#0F6A4A] shrink-0">
                            {st.studentId}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
