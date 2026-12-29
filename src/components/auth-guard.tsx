"use client";

import { useAuth } from "@/context/auth-context";
import { useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

type AuthGuardProps = {
  children: ReactNode;
  role: "student" | "teacher" | "superadmin" | ("student" | "teacher" | "superadmin")[];
};

export function AuthGuard({ children, role }: AuthGuardProps) {
  const { user, loading, profileStatus, logout, retryProfileLoad } = useAuth();
  const router = useRouter();
  const signingOutRef = useRef(false);

  useEffect(() => {
    // If in static build, bypass all auth logic.
    if (process.env.NEXT_PUBLIC_STATIC_BUILD === "true") {
      return;
    }

    if (loading || profileStatus === "loading") {
      return; // Still waiting for auth or profile state to settle.
    }

    // If authentication is finished and there's no user, redirect to login.
    if (!user) {
      signingOutRef.current = false;
      router.replace("/login");
      return;
    }

    // Only log out when the server explicitly confirms the profile document is missing.
    if (!user.role) {
      if (profileStatus === "missing" && !signingOutRef.current) {
        signingOutRef.current = true;
        console.error("User is authenticated but role is missing on server. Logging out.");
        void logout().finally(() => {
          router.replace("/login");
        });
      }
      return;
    }

    if (user.role === "pending") {
      if (!signingOutRef.current) {
        signingOutRef.current = true;
        void logout().finally(() => {
          router.replace("/login");
        });
      }
      return;
    }

    signingOutRef.current = false;
    const requiredRoles = (Array.isArray(role) ? role : [role]) as string[];

    // If the user's role does not match the required roles for this page,
    // redirect them to their correct dashboard.
    if (!requiredRoles.includes(user.role)) {
      const redirectPath =
        user.role === "teacher" || user.role === "superadmin" ? "/" : "/student";
      router.replace(redirectPath);
    }
  }, [user, loading, profileStatus, role, router, logout]);

  // For static build, if we are here, we can render children immediately.
  if (process.env.NEXT_PUBLIC_STATIC_BUILD === "true") {
    return <>{children}</>;
  }

  // Transient network/server error while loading profile: let user retry instead of logging out.
  if (!loading && user && !user.role && profileStatus === "error") {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
        <p className="text-sm font-bold text-slate-700">
          Oturum bilgileri alınırken bağlantı sorunu oluştu.
        </p>
        <div className="flex items-center gap-2">
          <Button onClick={retryProfileLoad} className="gap-2">
            <RefreshCw className="h-4 w-4" />
            Tekrar Dene
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              void logout().finally(() => router.replace("/login"));
            }}
          >
            Giriş Sayfasına Dön
          </Button>
        </div>
      </div>
    );
  }

  const requiredRoles = (Array.isArray(role) ? role : [role]) as string[];

  // While loading or redirecting, show a spinner.
  if (
    loading ||
    profileStatus === "loading" ||
    !user ||
    !user.role ||
    !requiredRoles.includes(user.role)
  ) {
    return (
      <div className="flex h-[calc(100vh-theme(height.16))] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // If everything is correct, render the page content.
  return <>{children}</>;
}