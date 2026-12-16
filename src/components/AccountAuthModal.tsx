import { AnimatePresence, motion } from 'motion/react';
import { UserCheck, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import { AuthFormPanel } from './AuthFormPanel';

interface AccountAuthModalProps {
  isOpen: boolean;
  currentUser: User | null;
  emailVerified: boolean;
  isAuthorizedAdmin: boolean;
  authBusy: boolean;
  authError: string | null;
  authErrorProviderDisabled: boolean;
  authNotice: string | null;
  onClose: () => void;
  onClearAuthFeedback: () => void;
  onSignInEmailPassword: (email: string, password: string) => Promise<void>;
  onRegisterEmailPassword: (displayName: string, email: string, password: string) => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
  onSignInGoogle: () => Promise<void>;
  onResendVerification: () => Promise<void>;
  onRefreshVerification: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onOpenAdminPortal?: () => void;
}

export function AccountAuthModal({
  isOpen,
  currentUser,
  emailVerified,
  isAuthorizedAdmin,
  authBusy,
  authError,
  authErrorProviderDisabled,
  authNotice,
  onClose,
  onClearAuthFeedback,
  onSignInEmailPassword,
  onRegisterEmailPassword,
  onResetPassword,
  onSignInGoogle,
  onResendVerification,
  onRefreshVerification,
  onSignOut,
  onOpenAdminPortal,
}: AccountAuthModalProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="account-auth-modal-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-[#081710]/75 flex items-center justify-center p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="bg-white rounded-2xl border border-[#E2E7E0] shadow-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#E2E7E0]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#EDF5F0] text-[#0F6A4A] flex items-center justify-center shrink-0">
                  <UserCheck className="w-4 h-4" />
                </div>
                <div>
                  <h2
                    id="account-auth-modal-title"
                    className="font-display text-xl font-bold text-[#15221B]"
                  >
                    {currentUser ? 'Tài khoản của bạn' : 'Đăng nhập hoặc Đăng ký tài khoản'}
                  </h2>
                  <p className="text-xs text-[#4B5D52]">
                    {currentUser
                      ? 'Quản lý trạng thái tài khoản và đồng bộ dữ liệu trên đám mây.'
                      : 'Tạo tài khoản trực tiếp bằng Email & Mật khẩu — không bắt buộc dùng Google.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Đóng cửa sổ tài khoản"
                onClick={onClose}
                className="p-1.5 rounded-lg text-[#4B5D52] hover:bg-[#F1F4F0] hover:text-[#15221B] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6">
              <AuthFormPanel
                currentUser={currentUser}
                emailVerified={emailVerified}
                isAuthorizedAdmin={isAuthorizedAdmin}
                authBusy={authBusy}
                authError={authError}
                authErrorProviderDisabled={authErrorProviderDisabled}
                authNotice={authNotice}
                contextLabel="account"
                onClearAuthFeedback={onClearAuthFeedback}
                onSignInEmailPassword={onSignInEmailPassword}
                onRegisterEmailPassword={onRegisterEmailPassword}
                onResetPassword={onResetPassword}
                onSignInGoogle={onSignInGoogle}
                onResendVerification={onResendVerification}
                onRefreshVerification={onRefreshVerification}
                onSignOut={onSignOut}
                onSecondaryAction={
                  isAuthorizedAdmin && onOpenAdminPortal
                    ? () => {
                        onClose();
                        onOpenAdminPortal();
                      }
                    : onClose
                }
                secondaryActionLabel={
                  isAuthorizedAdmin && onOpenAdminPortal ? 'Mở Cổng Quản trị' : 'Đóng'
                }
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
