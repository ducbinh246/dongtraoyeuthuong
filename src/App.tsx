import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  refreshCurrentUserAuth,
  registerWithEmailPassword,
  requestPasswordReset,
  resendVerificationEmail,
  signInWithEmailPassword,
  signInWithGoogle,
  signOutAccount,
} from './firebase';
import {
  CAMPAIGN_ASSETS,
  CAMPAIGN_DATES,
  CAMPAIGN_FACULTY,
  CAMPAIGN_GOAL_VND,
  CAMPAIGN_LOCATION,
  CAMPAIGN_NAME,
  CAMPAIGN_PRODUCTS,
  CAMPAIGN_UNIVERSITY,
  DEFAULT_PAYMENT_QR_CONFIG,
  FEATURED_COMBO_PRODUCT,
} from './data/campaignData';
import type {
  AdminUserRecord,
  AppRoleMode,
  AppSectionTab,
  CampaignProduct,
  CartItem,
  CertificateConfig,
  ContributionRecord,
  ContributionType,
  MenuAdminState,
  ParsedDirectBuyerRow,
  PaymentMethod,
  PaymentQrConfig,
  PickupStatus,
  ProofCategory,
  ProofPhotoRecord,
  StudentRecord,
} from './types/campaign';
import {
  batchRecordDirectBoothPurchases,
  checkCurrentUserCloudAdminDoc,
  createContributionRecord,
  createProofPhotoRecord,
  deleteProofPhotoRecord,
  getInitialStudents,
  grantAdminRole,
  loadLocalCertificateConfig,
  loadLocalContributions,
  loadLocalDelegatedAdmins,
  loadLocalMenuAdminState,
  loadLocalPaymentQrConfig,
  loadLocalProofPhotos,
  loadLocalStatusOverrides,
  markOrderPickedUp,
  mergeAdmins,
  mergeContributions,
  mergeProofPhotos,
  mergeStudents,
  recordDirectBoothPurchase,
  revokeAdminRole,
  saveCertificateConfig,
  saveMenuAdminState,
  savePaymentQrConfig,
  subscribeCampaignSetting,
  subscribeDelegatedAdmins,
  subscribeProofPhotos,
  subscribePublicContributions,
  uploadStudentsDirectory,
} from './services/campaignStore';
import {
  applyMenuAdminState,
  computeCampaignStats,
  generatePickupCode,
  isEligibleForCertificate,
  isEmailAuthorizedAdmin,
  mapFirebaseAuthError,
  normalizeEmail,
} from './utils/campaignLogic';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { StoriesSection } from './components/StoriesSection';
import { ProofGallerySection } from './components/ProofGallerySection';
import { StorefrontSection } from './components/StorefrontSection';
import { LeaderboardSection } from './components/LeaderboardSection';
import { AdminPortalSection, type AdminSubTab } from './components/AdminPortalSection';
import { AccountAuthModal } from './components/AccountAuthModal';
import { CheckoutDrawer } from './components/CheckoutDrawer';
import { CertificateModal } from './components/CertificateModal';
import { OrderReceiptModal } from './components/OrderReceiptModal';
import { MusicPlayerBar } from './components/MusicPlayerBar';

function CampaignAppContent() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authErrorProviderDisabled, setAuthErrorProviderDisabled] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [cloudVerifiedAdmin, setCloudVerifiedAdmin] = useState(false);

  const [firestoreContributions, setFirestoreContributions] = useState<ContributionRecord[]>([]);
  const [localContributions, setLocalContributions] = useState<ContributionRecord[]>(() =>
    loadLocalContributions(),
  );
  const [statusOverrides, setStatusOverrides] = useState<Record<string, PickupStatus>>(() =>
    loadLocalStatusOverrides(),
  );
  const [students, setStudents] = useState<StudentRecord[]>(() => getInitialStudents());

  // Delegated admin roster (Firestore + local fallback)
  const [remoteAdmins, setRemoteAdmins] = useState<AdminUserRecord[]>([]);
  const [localAdmins, setLocalAdmins] = useState<AdminUserRecord[]>(() =>
    loadLocalDelegatedAdmins(),
  );

  // Admin-managed menu pricing, certificate signature, and custom payment QR
  const [menuAdminState, setMenuAdminState] = useState<MenuAdminState>(() =>
    loadLocalMenuAdminState(),
  );
  const [certificateConfig, setCertificateConfig] = useState<CertificateConfig>(() =>
    loadLocalCertificateConfig(),
  );
  const [paymentQrConfig, setPaymentQrConfig] = useState<PaymentQrConfig>(() =>
    loadLocalPaymentQrConfig(),
  );
  const [remoteProofs, setRemoteProofs] = useState<ProofPhotoRecord[]>([]);
  const [localProofs, setLocalProofs] = useState<ProofPhotoRecord[]>(() =>
    loadLocalProofPhotos(),
  );

  const [activeTab, setActiveTab] = useState<AppSectionTab>('home');
  const [roleMode, setRoleMode] = useState<AppRoleMode>('user');
  const [adminSubTab, setAdminSubTab] = useState<AdminSubTab>('lookup');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutMode, setCheckoutMode] = useState<ContributionType>('preorder');
  const [checkoutDirectAmount, setCheckoutDirectAmount] = useState<number>(50_000);
  const [activeCertificate, setActiveCertificate] = useState<ContributionRecord | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<ContributionRecord | null>(null);

  const adminRoster = useMemo(
    () => mergeAdmins(remoteAdmins, localAdmins),
    [remoteAdmins, localAdmins],
  );

  const isAuthorizedAdmin = useMemo(() => {
    if (!currentUser) return false;
    return (
      cloudVerifiedAdmin ||
      isEmailAuthorizedAdmin(currentUser.email, emailVerified, adminRoster)
    );
  }, [currentUser, emailVerified, cloudVerifiedAdmin, adminRoster]);

  // Effective active Admin Mode (requires verified admin AND admin role toggle)
  const isAdminMode = isAuthorizedAdmin && roleMode === 'admin';

  const handleSelectTab = (tab: AppSectionTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setEmailVerified(Boolean(user?.emailVerified));
      setAuthReady(true);
      setAuthError(null);
      setAuthErrorProviderDisabled(false);
      if (!user) {
        setCloudVerifiedAdmin(false);
        setRoleMode('user');
        return;
      }
      if (user.email && user.emailVerified) {
        void checkCurrentUserCloudAdminDoc(user.email).then((exists) => {
          setCloudVerifiedAdmin(exists);
          if (exists) {
            setRoleMode('admin');
          }
        });
      } else {
        setCloudVerifiedAdmin(false);
      }
    });
    return unsubAuth;
  }, []);

  // Automatically elevate roleMode when a newly signed-in admin opens the portal
  useEffect(() => {
    if (isAuthorizedAdmin && activeTab === 'admin' && roleMode === 'user') {
      setRoleMode('admin');
    }
  }, [isAuthorizedAdmin, activeTab, roleMode]);

  useEffect(() => {
    if (!authReady) return;
    const unsubContribs = subscribePublicContributions(
      (records) => {
        setFirestoreContributions(records);
      },
      () => {
        // Keep local records active when offline
      },
    );

    const unsubMenu = subscribeCampaignSetting<MenuAdminState>('menu', (remoteMenu) => {
      if (remoteMenu && typeof remoteMenu === 'object') {
        setMenuAdminState({
          overrides: remoteMenu.overrides || {},
          customProducts: Array.isArray(remoteMenu.customProducts) ? remoteMenu.customProducts : [],
          updatedAtIso: remoteMenu.updatedAtIso,
        });
      }
    });

    const unsubCert = subscribeCampaignSetting<CertificateConfig>('certificate', (remoteCert) => {
      if (remoteCert && typeof remoteCert === 'object') {
        setCertificateConfig({
          signatureDataUrl: remoteCert.signatureDataUrl || '',
          signerName: remoteCert.signerName || '',
          signerRole: remoteCert.signerRole || '',
          updatedAtIso: remoteCert.updatedAtIso,
        });
      }
    });

    const unsubPayment = subscribeCampaignSetting<PaymentQrConfig>('payment', (remoteQr) => {
      if (remoteQr && typeof remoteQr === 'object') {
        setPaymentQrConfig({
          qrImageDataUrl: remoteQr.qrImageDataUrl || '',
          bankName: remoteQr.bankName || DEFAULT_PAYMENT_QR_CONFIG.bankName,
          accountNumber: remoteQr.accountNumber || DEFAULT_PAYMENT_QR_CONFIG.accountNumber,
          accountHolder: remoteQr.accountHolder || DEFAULT_PAYMENT_QR_CONFIG.accountHolder,
          updatedAtIso: remoteQr.updatedAtIso,
        });
      }
    });

    const unsubProofs = subscribeProofPhotos(
      (proofs) => {
        setRemoteProofs(proofs);
      },
      () => {
        // Keep local proof photos active when offline
      },
    );

    return () => {
      unsubContribs();
      unsubMenu();
      unsubCert();
      unsubPayment();
      unsubProofs();
    };
  }, [authReady]);

  // Subscribe to delegated admin roster only when signed in as an authorized admin
  useEffect(() => {
    if (!authReady || !isAuthorizedAdmin) {
      setRemoteAdmins([]);
      return;
    }
    return subscribeDelegatedAdmins((admins) => {
      setRemoteAdmins(admins);
    });
  }, [authReady, isAuthorizedAdmin]);

  const effectiveProducts = useMemo(
    () => applyMenuAdminState(CAMPAIGN_PRODUCTS, menuAdminState),
    [menuAdminState],
  );

  // Keep cart item prices automatically synchronized whenever an admin updates menu prices
  const syncedCart = useMemo(() => {
    const byId = new Map(
      [...effectiveProducts, FEATURED_COMBO_PRODUCT].map((p) => [p.id, p]),
    );
    return cart
      .map((item) => {
        const latest = byId.get(item.product.id);
        return latest ? { ...item, product: latest } : item;
      })
      .filter((item) => item.product.inStock && item.quantity > 0);
  }, [cart, effectiveProducts]);

  const allContributions = useMemo(
    () => mergeContributions(firestoreContributions, localContributions, statusOverrides),
    [firestoreContributions, localContributions, statusOverrides],
  );

  const allProofPhotos = useMemo(
    () => mergeProofPhotos(remoteProofs, localProofs),
    [remoteProofs, localProofs],
  );

  const stats = useMemo(
    () => computeCampaignStats(allContributions, CAMPAIGN_GOAL_VND),
    [allContributions],
  );

  const totalCartCount = useMemo(
    () => syncedCart.reduce((sum, item) => sum + item.quantity, 0),
    [syncedCart],
  );

  const handleAddToCart = (product: CampaignProduct) => {
    if (!product.inStock) return;
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, product, quantity: item.quantity + 1 }
            : item,
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const handleUpdateCartQuantity = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: item.quantity + delta }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  const handleOpenCartFromHeader = () => {
    setCheckoutMode('preorder');
    setCheckoutOpen(true);
  };

  const handleOpenDonateFromHeader = () => {
    setCheckoutMode('donation');
    setCheckoutOpen(true);
  };

  const handleJumpToAdminSection = (subTab: AdminSubTab) => {
    if (!isAuthorizedAdmin) return;
    setActiveCertificate(null);
    setRoleMode('admin');
    setActiveTab('admin');
    setAdminSubTab(subTab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenCertificateLookup = () => {
    setActiveTab('leaderboard');
    window.setTimeout(() => {
      const el = document.getElementById('tra-cuu-chung-nhan');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 120);
  };

  const handleOpenCertificateGuarded = (contrib: ContributionRecord) => {
    if (isEligibleForCertificate(contrib.amount)) {
      setActiveCertificate(contrib);
    } else {
      setActiveReceipt(contrib);
    }
  };

  const handleSubmitContribution = async (payload: {
    donorName: string;
    studentId: string;
    className: string;
    amount: number;
    type: ContributionType;
    itemsSummary: string;
    pickupCode: string;
    paymentMethod: PaymentMethod;
    message: string;
  }): Promise<ContributionRecord> => {
    const { savedRecord, syncedToCloud } = await createContributionRecord({
      donorName: payload.donorName,
      studentId: payload.studentId,
      className: payload.className,
      amount: payload.amount,
      type: payload.type,
      itemsSummary: payload.itemsSummary,
      pickupCode: payload.pickupCode,
      pickupStatus: payload.type === 'preorder' ? 'paid_waiting_pickup' : 'direct_donation',
      paymentMethod: payload.paymentMethod,
      message: payload.message,
      isPublic: true,
    });

    if (!syncedToCloud) {
      setLocalContributions((prev) => [savedRecord, ...prev.filter((i) => i.id !== savedRecord.id)]);
    }

    if (payload.type === 'preorder') {
      setCart([]);
    }

    setCheckoutOpen(false);
    // >= 50,000 VND threshold for issuing a Certificate
    if (isEligibleForCertificate(savedRecord.amount)) {
      setActiveCertificate(savedRecord);
    } else {
      setActiveReceipt(savedRecord);
    }
    return savedRecord;
  };

  const handleMarkPickedUp = async (contribution: ContributionRecord) => {
    if (!isAuthorizedAdmin) return;
    const { syncedToCloud } = await markOrderPickedUp(contribution, adminRoster);
    if (!syncedToCloud) {
      setStatusOverrides((prev) => ({ ...prev, [contribution.id]: 'picked_up' }));
    }
  };

  const handleRecordDirectPurchase = async (payload: {
    donorName: string;
    studentId: string;
    className: string;
    amount: number;
    itemsSummary: string;
    paymentChannel: 'cash' | 'vietqr';
  }) => {
    if (!isAuthorizedAdmin) {
      throw new Error('Chỉ Quản trị viên mới có quyền ghi nhận đơn mua trực tiếp tại quầy.');
    }
    const { savedRecord, syncedToCloud } = await recordDirectBoothPurchase(
      {
        donorName: payload.donorName,
        studentId: payload.studentId,
        className: payload.className,
        amount: payload.amount,
        type: 'preorder',
        itemsSummary: payload.itemsSummary,
        pickupCode: generatePickupCode('DTYT'),
        paymentMethod: 'vietqr',
        message: 'Mua trực tiếp tại gian hàng Đông trao yêu thương',
      },
      adminRoster,
    );

    if (!syncedToCloud) {
      setLocalContributions((prev) => [
        savedRecord,
        ...prev.filter((item) => item.id !== savedRecord.id),
      ]);
    }
    return { savedRecord, syncedToCloud };
  };

  const handleBatchImportDirectBuyers = async (rows: ParsedDirectBuyerRow[]) => {
    if (!isAuthorizedAdmin) {
      throw new Error('Chỉ Quản trị viên mới có quyền nhập file người mua trực tiếp.');
    }
    const res = await batchRecordDirectBoothPurchases(rows, adminRoster);
    if (!res.syncedToCloud && res.savedRecords.length > 0) {
      const importedIds = new Set(res.savedRecords.map((r) => r.id));
      setLocalContributions((prev) => [
        ...res.savedRecords,
        ...prev.filter((item) => !importedIds.has(item.id)),
      ]);
    }
    return res;
  };

  const handleCreateProofPhoto = async (input: {
    title: string;
    caption: string;
    category: ProofCategory;
    dateLabel: string;
    amountLabel: string;
    imageDataUrl: string;
  }) => {
    if (!isAuthorizedAdmin) {
      throw new Error('Chỉ Quản trị viên mới có quyền đăng tải ảnh minh chứng.');
    }
    const res = await createProofPhotoRecord(input, adminRoster);
    if (!res.syncedToCloud) {
      setLocalProofs((prev) => [
        res.savedRecord,
        ...prev.filter((item) => item.id !== res.savedRecord.id),
      ]);
    }
    return res;
  };

  const handleDeleteProofPhoto = async (proof: ProofPhotoRecord) => {
    if (!isAuthorizedAdmin) {
      throw new Error('Chỉ Quản trị viên mới có quyền xóa ảnh minh chứng.');
    }
    const res = await deleteProofPhotoRecord(proof, adminRoster);
    setLocalProofs((prev) => prev.filter((item) => item.id !== proof.id));
    return res;
  };

  const handleUploadStudents = async (incomingRecords: StudentRecord[]) => {
    if (!isAuthorizedAdmin) return { count: 0, syncedToCloud: false };
    const result = await uploadStudentsDirectory(incomingRecords, adminRoster);
    setStudents((prev) => mergeStudents(prev, incomingRecords));
    return result;
  };

  const handleSaveMenuAdminState = async (nextState: MenuAdminState) => {
    if (!isAuthorizedAdmin) return { syncedToCloud: false };
    setMenuAdminState(nextState);
    return saveMenuAdminState(nextState, adminRoster);
  };

  const handleSaveCertificateConfig = async (nextConfig: CertificateConfig) => {
    if (!isAuthorizedAdmin) return { syncedToCloud: false };
    setCertificateConfig(nextConfig);
    return saveCertificateConfig(nextConfig, adminRoster);
  };

  const handleSavePaymentQrConfig = async (nextConfig: PaymentQrConfig) => {
    if (!isAuthorizedAdmin) return { syncedToCloud: false };
    setPaymentQrConfig(nextConfig);
    return savePaymentQrConfig(nextConfig, adminRoster);
  };

  const handleGrantAdmin = async (email: string, displayName: string) => {
    if (!isAuthorizedAdmin) {
      throw new Error('Chỉ Quản trị viên mới có quyền chỉ định quản trị viên mới.');
    }
    const result = await grantAdminRole(email, displayName, adminRoster);
    if (!result.syncedToCloud) {
      setLocalAdmins((prev) => [
        result.record,
        ...prev.filter((a) => normalizeEmail(a.email) !== normalizeEmail(email)),
      ]);
    }
    return { syncedToCloud: result.syncedToCloud };
  };

  const handleRevokeAdmin = async (email: string) => {
    if (!isAuthorizedAdmin) {
      throw new Error('Chỉ Quản trị viên mới có quyền hủy bỏ tư cách quản trị viên.');
    }
    const result = await revokeAdminRole(email, adminRoster);
    setLocalAdmins((prev) =>
      prev.filter((a) => normalizeEmail(a.email) !== normalizeEmail(email)),
    );
    return result;
  };

  const clearAuthFeedback = () => {
    setAuthError(null);
    setAuthErrorProviderDisabled(false);
    setAuthNotice(null);
  };

  const applyFirebaseAuthError = (err: unknown, fallback: string) => {
    const code =
      err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : undefined;
    const mapped = mapFirebaseAuthError(code, fallback);
    setAuthError(mapped.message);
    setAuthErrorProviderDisabled(mapped.isEmailProviderDisabled);
  };

  const handleSignInGoogle = async () => {
    clearAuthFeedback();
    setAuthBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Google sign-in failed:', err);
      applyFirebaseAuthError(
        err,
        'Không thể hoàn tất đăng nhập Google. Vui lòng cho phép cửa sổ bật lên và thử lại.',
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignInEmailPassword = async (email: string, password: string) => {
    clearAuthFeedback();
    setAuthBusy(true);
    try {
      const user = await signInWithEmailPassword(email, password);
      setCurrentUser(user);
      setEmailVerified(Boolean(user.emailVerified));
      setAuthNotice(`Chào mừng ${user.displayName || user.email} đã đăng nhập thành công.`);
    } catch (err) {
      console.error('Email sign-in failed:', err);
      applyFirebaseAuthError(err, 'Không thể đăng nhập bằng Email. Vui lòng kiểm tra lại thông tin.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRegisterEmailPassword = async (
    displayName: string,
    email: string,
    password: string,
  ) => {
    clearAuthFeedback();
    setAuthBusy(true);
    try {
      const user = await registerWithEmailPassword(displayName, email, password);
      setCurrentUser(user);
      setEmailVerified(Boolean(user.emailVerified));
      setAuthNotice(
        `Đã tạo tài khoản thành công cho ${user.email}. Vui lòng kiểm tra hộp thư để xác minh email.`,
      );
    } catch (err) {
      console.error('Email registration failed:', err);
      applyFirebaseAuthError(err, 'Không thể tạo tài khoản lúc này. Vui lòng thử lại.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleResetPassword = async (email: string) => {
    clearAuthFeedback();
    setAuthBusy(true);
    try {
      await requestPasswordReset(email);
      setAuthNotice(`Đã gửi liên kết đặt lại mật khẩu tới ${email}. Vui lòng kiểm tra hộp thư.`);
    } catch (err) {
      console.error('Password reset failed:', err);
      applyFirebaseAuthError(err, 'Không thể gửi email đặt lại mật khẩu. Vui lòng kiểm tra lại email.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleResendVerification = async () => {
    clearAuthFeedback();
    setAuthBusy(true);
    try {
      await resendVerificationEmail();
      setAuthNotice('Đã gửi lại liên kết xác minh vào hộp thư của bạn (kiểm tra thêm mục Spam).');
    } catch (err) {
      console.error('Resend verification failed:', err);
      applyFirebaseAuthError(err, 'Không thể gửi lại email xác minh lúc này. Vui lòng đợi ít phút.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRefreshVerification = async () => {
    clearAuthFeedback();
    setAuthBusy(true);
    try {
      const reloaded = await refreshCurrentUserAuth();
      if (!reloaded) return;
      setCurrentUser(reloaded);
      setEmailVerified(Boolean(reloaded.emailVerified));
      if (reloaded.emailVerified && reloaded.email) {
        const exists = await checkCurrentUserCloudAdminDoc(reloaded.email);
        setCloudVerifiedAdmin(exists);
        if (exists) {
          setRoleMode('admin');
          setAuthNotice('Email đã xác minh thành công! Đã mở khóa quyền Quản trị viên.');
        } else {
          setAuthNotice('Email đã xác minh thành công!');
        }
      } else {
        setAuthError(
          'Email vẫn chưa được xác minh. Vui lòng mở thư xác nhận trong hộp thư của bạn rồi bấm lại nút này.',
        );
      }
    } catch (err) {
      console.error('Refresh verification failed:', err);
      applyFirebaseAuthError(err, 'Không thể kiểm tra lại trạng thái xác minh.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    clearAuthFeedback();
    setAuthBusy(true);
    try {
      await signOutAccount();
      setEmailVerified(false);
      setCloudVerifiedAdmin(false);
      setRoleMode('user');
    } catch (err) {
      console.error('Sign out failed:', err);
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#F9FAF8] text-[#15221B] pb-20 overflow-x-clip flex flex-col">
        <Header
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          cartCount={totalCartCount}
          onOpenCart={handleOpenCartFromHeader}
          onOpenDonate={handleOpenDonateFromHeader}
          currentUserEmail={currentUser?.email}
          currentUserName={currentUser?.displayName}
          onOpenAccountModal={() => {
            clearAuthFeedback();
            setAccountModalOpen(true);
          }}
          isAuthorizedAdmin={isAuthorizedAdmin}
          roleMode={roleMode}
          onToggleRoleMode={(nextMode) => setRoleMode(nextMode)}
        />

        <main className="flex-1">
          <AnimatePresence mode="wait">
            {activeTab === 'home' && (
              <motion.div
                key="tab-home"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <HeroSection
                  stats={stats}
                  latestContribution={allContributions[0] || null}
                  onStartPreorder={() => handleSelectTab('storefront')}
                  onStartDirectDonation={() => {
                    setCheckoutMode('donation');
                    setCheckoutOpen(true);
                  }}
                  onOpenCertificateLookup={handleOpenCertificateLookup}
                />
                <StoriesSection />
                <ProofGallerySection
                  proofs={allProofPhotos}
                  isAdminMode={isAdminMode}
                  onOpenAdminProofUpload={() => handleJumpToAdminSection('proofs')}
                />
              </motion.div>
            )}

            {activeTab === 'storefront' && (
              <motion.div
                key="tab-storefront"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <StorefrontSection
                  products={effectiveProducts}
                  featuredCombo={FEATURED_COMBO_PRODUCT}
                  cart={syncedCart}
                  isAdminMode={isAdminMode}
                  onAddToCart={handleAddToCart}
                  onUpdateQuantity={handleUpdateCartQuantity}
                  onOpenCheckoutPreorder={() => {
                    setCheckoutMode('preorder');
                    setCheckoutOpen(true);
                  }}
                  onOpenDirectDonationWithAmount={(amt) => {
                    setCheckoutDirectAmount(amt);
                    setCheckoutMode('donation');
                    setCheckoutOpen(true);
                  }}
                  onOpenAdminPriceManager={() => handleJumpToAdminSection('menu')}
                />
              </motion.div>
            )}

            {activeTab === 'leaderboard' && (
              <motion.div
                key="tab-leaderboard"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <LeaderboardSection
                  contributions={allContributions}
                  students={students}
                  onViewCertificate={handleOpenCertificateGuarded}
                  onStartContribute={() => {
                    setCheckoutMode('donation');
                    setCheckoutOpen(true);
                  }}
                  onGoToStorefront={() => handleSelectTab('storefront')}
                />
              </motion.div>
            )}

            {activeTab === 'admin' && (
              <motion.div
                key="tab-admin"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <AdminPortalSection
                  activeSubTab={adminSubTab}
                  onSubTabChange={setAdminSubTab}
                  students={students}
                  contributions={allContributions}
                  products={effectiveProducts}
                  menuAdminState={menuAdminState}
                  certificateConfig={certificateConfig}
                  paymentQrConfig={paymentQrConfig}
                  adminRoster={adminRoster}
                  currentUser={currentUser}
                  emailVerified={emailVerified}
                  isAuthorizedAdmin={isAuthorizedAdmin}
                  roleMode={roleMode}
                  authBusy={authBusy}
                  authError={authError}
                  authErrorProviderDisabled={authErrorProviderDisabled}
                  authNotice={authNotice}
                  onClearAuthFeedback={clearAuthFeedback}
                  onSignInEmailPassword={handleSignInEmailPassword}
                  onRegisterEmailPassword={handleRegisterEmailPassword}
                  onResetPassword={handleResetPassword}
                  onSignInGoogle={handleSignInGoogle}
                  onResendVerification={handleResendVerification}
                  onRefreshVerification={handleRefreshVerification}
                  onSignOut={handleSignOut}
                  onSwitchToUserMode={() => {
                    setRoleMode('user');
                    handleSelectTab('home');
                  }}
                  onUploadStudents={handleUploadStudents}
                  onMarkPickedUp={handleMarkPickedUp}
                  onViewCertificate={handleOpenCertificateGuarded}
                  onSaveMenuAdminState={handleSaveMenuAdminState}
                  onSaveCertificateConfig={handleSaveCertificateConfig}
                  onSavePaymentQrConfig={handleSavePaymentQrConfig}
                  onGrantAdmin={handleGrantAdmin}
                  onRevokeAdmin={handleRevokeAdmin}
                  onRecordDirectPurchase={handleRecordDirectPurchase}
                  onBatchImportDirectBuyers={handleBatchImportDirectBuyers}
                  proofPhotos={allProofPhotos}
                  onCreateProofPhoto={handleCreateProofPhoto}
                  onDeleteProofPhoto={handleDeleteProofPhoto}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        <footer className="border-t border-[#E2E7E0] bg-white py-10">
          <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-12 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 text-sm text-[#4B5D52]">
            <div className="flex items-center gap-3.5">
              <div className="flex items-center gap-1.5 shrink-0">
                <img
                  src={CAMPAIGN_ASSETS.apdLogo}
                  alt="Logo Học viện Chính sách và Phát triển"
                  className="h-9 w-auto object-contain"
                />
                <img
                  src={CAMPAIGN_ASSETS.facultyLogo}
                  alt="Logo Khoa Kinh tế"
                  className="h-9 w-auto object-contain"
                />
              </div>
              <div>
                <p className="font-display text-lg font-bold text-[#15221B]">
                  {CAMPAIGN_NAME} — {CAMPAIGN_FACULTY}
                </p>
                <p className="text-xs text-[#5E7065] mt-0.5">
                  {CAMPAIGN_UNIVERSITY} · {CAMPAIGN_DATES} · {CAMPAIGN_LOCATION}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-6 text-xs font-semibold">
              <button
                type="button"
                onClick={() => handleSelectTab('home')}
                className="hover:text-[#0F6A4A] transition-colors cursor-pointer"
              >
                Trang chủ
              </button>
              <button
                type="button"
                onClick={() => handleSelectTab('storefront')}
                className="hover:text-[#0F6A4A] transition-colors cursor-pointer"
              >
                Gian hàng
              </button>
              <button
                type="button"
                onClick={() => handleSelectTab('leaderboard')}
                className="hover:text-[#0F6A4A] transition-colors cursor-pointer"
              >
                Vinh danh
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('home');
                  window.setTimeout(() => {
                    document
                      .getElementById('anh-minh-chung')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }, 120);
                }}
                className="hover:text-[#0F6A4A] transition-colors cursor-pointer"
              >
                Ảnh minh chứng
              </button>
              <button
                type="button"
                onClick={() => handleSelectTab('admin')}
                className="hover:text-[#0F6A4A] transition-colors cursor-pointer"
              >
                Cổng Quản trị
              </button>
            </div>
          </div>
        </footer>

        <CheckoutDrawer
          isOpen={checkoutOpen}
          initialMode={checkoutMode}
          initialDirectAmount={checkoutDirectAmount}
          cart={syncedCart}
          students={students}
          paymentQrConfig={paymentQrConfig}
          onClose={() => setCheckoutOpen(false)}
          onUpdateCartQuantity={handleUpdateCartQuantity}
          onSubmitContribution={handleSubmitContribution}
        />

        <CertificateModal
          contribution={activeCertificate}
          certificateConfig={certificateConfig}
          students={students}
          onClose={() => setActiveCertificate(null)}
          onOpenAdminSignature={isAdminMode ? () => handleJumpToAdminSection('qr_cert') : undefined}
        />

        <OrderReceiptModal
          contribution={activeReceipt}
          onClose={() => setActiveReceipt(null)}
        />

        <AccountAuthModal
          isOpen={accountModalOpen}
          currentUser={currentUser}
          emailVerified={emailVerified}
          isAuthorizedAdmin={isAuthorizedAdmin}
          authBusy={authBusy}
          authError={authError}
          authErrorProviderDisabled={authErrorProviderDisabled}
          authNotice={authNotice}
          onClose={() => setAccountModalOpen(false)}
          onClearAuthFeedback={clearAuthFeedback}
          onSignInEmailPassword={handleSignInEmailPassword}
          onRegisterEmailPassword={handleRegisterEmailPassword}
          onResetPassword={handleResetPassword}
          onSignInGoogle={handleSignInGoogle}
          onResendVerification={handleResendVerification}
          onRefreshVerification={handleRefreshVerification}
          onSignOut={handleSignOut}
          onOpenAdminPortal={() => {
            setRoleMode('admin');
            handleSelectTab('admin');
          }}
        />

        <MusicPlayerBar />
      </div>
    </MotionConfig>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CampaignAppContent />
    </ErrorBoundary>
  );
}
