import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  LogOut,
  MailCheck,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { type AuthFormMode, validateAuthFormInput } from '../utils/campaignLogic';

interface AuthFormPanelProps {
  currentUser: User | null;
  emailVerified: boolean;
  isAuthorizedAdmin: boolean;
  authBusy: boolean;
  authError: string | null;
  authErrorProviderDisabled?: boolean;
  authNotice: string | null;
  contextLabel?: 'account' | 'admin';
  onClearAuthFeedback?: () => void;
  onSignInEmailPassword: (email: string, password: string) => Promise<void> | void;
  onRegisterEmailPassword: (
    displayName: string,
    email: string,
    password: string,
  ) => Promise<void> | void;
  onResetPassword: (email: string) => Promise<void> | void;
  onSignInGoogle: () => Promise<void> | void;
  onResendVerification: () => Promise<void> | void;
  onRefreshVerification: () => Promise<void> | void;
  onSignOut: () => Promise<void> | void;
  onSecondaryAction?: () => void;
  secondaryActionLabel?: string;
}

export function AuthFormPanel({
  currentUser,
  emailVerified,
  isAuthorizedAdmin,
  authBusy,
  authError,
  authErrorProviderDisabled = false,
  authNotice,
  contextLabel = 'account',
  onClearAuthFeedback,
  onSignInEmailPassword,
  onRegisterEmailPassword,
  onResetPassword,
  onSignInGoogle,
  onResendVerification,
  onRefreshVerification,
  onSignOut,
  onSecondaryAction,
  secondaryActionLabel,
}: AuthFormPanelProps) {
  const [mode, setMode] = useState<AuthFormMode>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const firebaseProvidersUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`;

  const switchMode = (nextMode: AuthFormMode) => {
    setMode(nextMode);
    setLocalError(null);
    onClearAuthFeedback?.();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onClearAuthFeedback?.();

    const validation = validateAuthFormInput({
      mode,
      displayName,
      email,
      password,
      confirmPassword,
    });

    if (!validation.valid) {
      setLocalError(validation.error);
      return;
    }

    if (mode === 'register') {
      await onRegisterEmailPassword(
        validation.cleanDisplayName,
        validation.normalizedEmail,
        password,
      );
      return;
    }

    if (mode === 'reset') {
      await onResetPassword(validation.normalizedEmail);
      return;
    }

    await onSignInEmailPassword(validation.normalizedEmail, password);
  };

  if (currentUser) {
    return (
      <div className="space-y-5 text-left" data-testid="auth-signed-in-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#F9FAF8] border border-[#E2E7E0]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-display text-lg font-bold text-[#15221B] truncate">
                {currentUser.displayName || currentUser.email || 'Tài khoản đã đăng nhập'}
              </p>
              {isAuthorizedAdmin ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-bold rounded-md bg-[#EDF5F0] text-[#0F6A4A]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Quản trị viên
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-semibold rounded-md bg-[#E8ECE7] text-[#37463D]">
                  Chế độ Người dùng
                </span>
              )}
            </div>
            <p className="text-xs text-[#4B5D52] truncate mt-0.5">{currentUser.email}</p>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg shrink-0 ${
              emailVerified
                ? 'bg-[#EDF5F0] text-[#0F6A4A]'
                : 'bg-[#FEF3C7] text-[#92400E]'
            }`}
          >
            {emailVerified ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                Email đã xác minh
              </>
            ) : (
              <>
                <MailCheck className="w-3.5 h-3.5" />
                Chờ xác minh email
              </>
            )}
          </span>
        </div>

        {!emailVerified && (
          <div className="p-4 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] space-y-3">
            <div className="flex items-start gap-2.5">
              <MailCheck className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs text-[#78350F] leading-relaxed">
                <p className="font-bold text-[#92400E]">
                  Vui lòng xác minh địa chỉ email {currentUser.email}
                </p>
                <p>
                  Hệ thống đã gửi liên kết xác minh vào hộp thư của bạn (kiểm tra thêm mục Thư rác /
                  Spam). Sau khi bấm vào liên kết, nhấn nút <strong>&ldquo;Tôi đã xác minh email&rdquo;</strong>{' '}
                  bên dưới để kích hoạt đồng bộ đám mây và quyền Quản trị (nếu email được Ban Tổ Chức chỉ định).
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void onRefreshVerification()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#0F6A4A] rounded-lg hover:bg-[#0B5339] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${authBusy ? 'animate-spin' : ''}`} />
                Tôi đã xác minh email
              </button>
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void onResendVerification()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#92400E] bg-white border border-[#FCD34D] rounded-lg hover:bg-[#FEF3C7] disabled:opacity-60 transition-colors cursor-pointer"
              >
                Gửi lại email xác minh
              </button>
            </div>
          </div>
        )}

        {emailVerified && !isAuthorizedAdmin && contextLabel === 'admin' && (
          <div className="p-4 rounded-xl bg-[#F9FAF8] border border-[#E2E7E0] flex items-start gap-2.5 text-xs text-[#4B5D52] leading-relaxed">
            <ShieldAlert className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
            <p>
              Tài khoản <strong className="text-[#15221B]">{currentUser.email}</strong> hiện đang ở{' '}
              <strong>Chế độ Người dùng</strong>. Nếu bạn là thành viên Ban Tổ Chức, vui lòng gửi địa
              chỉ email này cho Quản trị viên chính để được cấp quyền truy cập Cổng Quản trị.
            </p>
          </div>
        )}

        {authNotice && (
          <p
            role="status"
            className="text-xs font-medium text-[#0F6A4A] bg-[#EDF5F0] border border-[#CFE4D8] rounded-lg px-4 py-2.5"
          >
            {authNotice}
          </p>
        )}

        {authError && (
          <p
            role="alert"
            className="text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-4 py-2.5"
          >
            {authError}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 pt-1">
          <button
            type="button"
            disabled={authBusy}
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0F6A4A] rounded-lg hover:bg-[#0B5339] disabled:opacity-60 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Đăng xuất & Đổi tài khoản
          </button>
          {onSecondaryAction && secondaryActionLabel && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="px-5 py-2.5 text-sm font-semibold text-[#15221B] bg-[#F1F4F0] rounded-lg hover:bg-[#E2E7E0] transition-colors cursor-pointer"
            >
              {secondaryActionLabel}
            </button>
          )}
        </div>
      </div>
    );
  }

  const displayedError = localError || authError;

  return (
    <div className="space-y-5 text-left" data-testid="auth-form-panel">
      {/* Mode Switch Tabs */}
      {mode !== 'reset' ? (
        <div
          role="tablist"
          aria-label="Chọn hình thức tài khoản"
          className="grid grid-cols-2 gap-1.5 p-1 bg-[#EDF2ED] rounded-xl"
        >
          <button
            type="button"
            role="tab"
            data-testid="auth-tab-login"
            aria-selected={mode === 'login'}
            onClick={() => switchMode('login')}
            className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-2.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'login'
                ? 'bg-white text-[#15221B] shadow-xs'
                : 'text-[#4B5D52] hover:text-[#15221B]'
            }`}
          >
            <LogIn className="w-4 h-4 shrink-0" />
            Đăng nhập
          </button>
          <button
            type="button"
            role="tab"
            data-testid="auth-tab-register"
            aria-selected={mode === 'register'}
            onClick={() => switchMode('register')}
            className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-2.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'register'
                ? 'bg-white text-[#15221B] shadow-xs'
                : 'text-[#4B5D52] hover:text-[#15221B]'
            }`}
          >
            <UserPlus className="w-4 h-4 shrink-0" />
            Đăng ký trực tiếp
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2E7E0]">
          <span className="inline-flex items-center gap-2 text-sm font-bold text-[#15221B]">
            <KeyRound className="w-4 h-4 text-[#0F6A4A]" />
            Đặt lại mật khẩu qua Email
          </span>
          <button
            type="button"
            onClick={() => switchMode('login')}
            className="text-xs font-semibold text-[#0F6A4A] hover:underline cursor-pointer"
          >
            Quay lại Đăng nhập
          </button>
        </div>
      )}

      {/* Email/Password Direct Registration & Login Form */}
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5" noValidate>
        {mode === 'register' && (
          <div>
            <label htmlFor={`auth-name-${contextLabel}`} className="block text-xs font-semibold text-[#15221B] mb-1">
              Họ và tên <span className="text-[#B91C1C]">*</span>
            </label>
            <input
              id={`auth-name-${contextLabel}`}
              data-testid="auth-input-name"
              type="text"
              autoComplete="name"
              value={displayName}
              onChange={(e) => {
                setDisplayName(e.target.value);
                setLocalError(null);
              }}
              placeholder="VD: Nguyễn Minh Anh"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D4DCD2] rounded-xl focus:outline-none focus:border-[#0F6A4A]"
            />
          </div>
        )}

        <div>
          <label htmlFor={`auth-email-${contextLabel}`} className="block text-xs font-semibold text-[#15221B] mb-1">
            Địa chỉ Email <span className="text-[#B91C1C]">*</span>
          </label>
          <input
            id={`auth-email-${contextLabel}`}
            data-testid="auth-input-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setLocalError(null);
              onClearAuthFeedback?.();
            }}
            placeholder="VD: tenban@gmail.com"
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D4DCD2] rounded-xl focus:outline-none focus:border-[#0F6A4A]"
          />
        </div>

        {mode !== 'reset' && (
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor={`auth-pass-${contextLabel}`} className="block text-xs font-semibold text-[#15221B]">
                Mật khẩu <span className="text-[#B91C1C]">*</span>
              </label>
              {mode === 'login' && (
                <button
                  type="button"
                  onClick={() => switchMode('reset')}
                  className="text-xs font-semibold text-[#0F6A4A] hover:underline cursor-pointer"
                >
                  Quên mật khẩu?
                </button>
              )}
            </div>
            <div className="relative">
              <input
                id={`auth-pass-${contextLabel}`}
                data-testid="auth-input-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setLocalError(null);
                  onClearAuthFeedback?.();
                }}
                placeholder="Tối thiểu 6 ký tự"
                className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-white border border-[#D4DCD2] rounded-xl focus:outline-none focus:border-[#0F6A4A]"
              />
              <button
                type="button"
                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5E7065] hover:text-[#15221B] cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
        )}

        {mode === 'register' && (
          <div>
            <label htmlFor={`auth-confirm-${contextLabel}`} className="block text-xs font-semibold text-[#15221B] mb-1">
              Nhập lại mật khẩu <span className="text-[#B91C1C]">*</span>
            </label>
            <input
              id={`auth-confirm-${contextLabel}`}
              data-testid="auth-input-confirm-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                setLocalError(null);
              }}
              placeholder="Nhập lại mật khẩu vừa tạo"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D4DCD2] rounded-xl focus:outline-none focus:border-[#0F6A4A]"
            />
          </div>
        )}

        {authNotice && (
          <p
            role="status"
            className="text-xs font-medium text-[#0F6A4A] bg-[#EDF5F0] border border-[#CFE4D8] rounded-lg px-3.5 py-2.5"
          >
            {authNotice}
          </p>
        )}

        {displayedError && (
          <div
            role="alert"
            className="text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3.5 py-2.5 space-y-2"
          >
            <p>{displayedError}</p>
            {authErrorProviderDisabled && (
              <div className="pt-1 border-t border-[#FECACA] text-[11px] text-[#7F1D1D] space-y-1">
                <p className="font-semibold">Cách bật nhanh trong 3 bước (dành cho chủ dự án):</p>
                <ol className="list-decimal list-inside space-y-0.5">
                  <li>
                    Mở{' '}
                    <a
                      href={firebaseProvidersUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="underline font-bold"
                    >
                      Firebase Authentication → Sign-in method
                    </a>
                  </li>
                  <li>Chọn <strong>Email/Password</strong> → gạt bật <strong>Enable</strong></li>
                  <li>Nhấn <strong>Save</strong> và quay lại đây đăng ký bình thường.</li>
                </ol>
              </div>
            )}
          </div>
        )}

        <motion.button
          type="submit"
          disabled={authBusy}
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.98 }}
          data-testid="auth-submit-btn"
          className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-white bg-[#0F6A4A] rounded-xl hover:bg-[#0B5339] disabled:opacity-60 transition-colors cursor-pointer shadow-xs"
        >
          {mode === 'register' ? (
            <>
              <UserPlus className="w-4 h-4" />
              {authBusy ? 'Đang tạo tài khoản...' : 'Đăng ký & Đăng nhập ngay'}
            </>
          ) : mode === 'reset' ? (
            <>
              <KeyRound className="w-4 h-4" />
              {authBusy ? 'Đang gửi email...' : 'Gửi liên kết đặt lại mật khẩu'}
            </>
          ) : (
            <>
              <LogIn className="w-4 h-4" />
              {authBusy ? 'Đang đăng nhập...' : 'Đăng nhập bằng Email'}
            </>
          )}
        </motion.button>
      </form>

      {/* Optional Google Sign-In Fallback */}
      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-[#E2E7E0]" />
        <span className="shrink-0 mx-3 text-[11px] font-semibold uppercase tracking-wider text-[#6B7E72]">
          Hoặc dùng tài khoản Google
        </span>
        <div className="flex-grow border-t border-[#E2E7E0]" />
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <button
          type="button"
          disabled={authBusy}
          data-testid={contextLabel === 'admin' ? 'admin-google-signin-btn' : 'account-google-signin-btn'}
          onClick={() => void onSignInGoogle()}
          className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#15221B] bg-white border border-[#D4DCD2] rounded-xl hover:bg-[#F5F8F5] disabled:opacity-60 transition-colors cursor-pointer"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="w-4 h-4 shrink-0">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
            />
          </svg>
          Đăng nhập nhanh bằng Google
        </button>

        {onSecondaryAction && secondaryActionLabel && (
          <button
            type="button"
            onClick={onSecondaryAction}
            className="px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#4B5D52] bg-[#F1F4F0] rounded-xl hover:bg-[#E2E7E0] transition-colors cursor-pointer"
          >
            {secondaryActionLabel}
          </button>
        )}
      </div>
    </div>
  );
}
