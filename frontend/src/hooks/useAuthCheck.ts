import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAppSelector } from "@/redux/hooks";
import { rememberReturnPath } from "@/lib/authCookie";

export function useAuthCheck() {
  const [showLoginModal, setShowLoginModal] = useState(false);

  const token = useAppSelector((state) => state.auth.token);
  
  const router = useRouter();
  const isAuthenticated = !!token;

  const checkAuth = (action: () => void | Promise<void>) => {
    if (!isAuthenticated) {
      setShowLoginModal(true);
      return false;
    }
    action();
    return true;
  };

  const currentPath = () =>
    typeof window === "undefined" ? "/" : window.location.pathname + window.location.search;

  // The visitor comes back to this same page after signing in (or after creating an account)
  const handleLogin = () => {
    setShowLoginModal(false);
    const here = currentPath();
    rememberReturnPath(here);
    router.push(`/signin?next=${encodeURIComponent(here)}`);
  };

  const handleSignup = () => {
    setShowLoginModal(false);
    rememberReturnPath(currentPath());
    router.push("/signup");
  };

  const handleCloseModal = () => {
    setShowLoginModal(false);
  };

  return {
    isAuthenticated,
    showLoginModal,
    checkAuth,
    handleLogin,
    handleSignup,
    handleCloseModal,
  };
}
