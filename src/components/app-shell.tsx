"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AppBottomNav } from "@/components/app-bottom-nav";
import { ScrollMoreFade } from "@/components/scroll-more-fade";
import { useAppSession } from "@/components/app-session-provider";
import { NavigationLeaveGuardProvider } from "@/components/navigation-leave-guard";
import { PaymentLockGate } from "@/components/payment-lock-gate";
import {
  normalizeAppPathname,
  registerAppSoftNavigate,
  shouldShowAppBottomNav,
} from "@/lib/app-navigation";
import { clearStoredStoreId } from "@/lib/store-selection";
import { isPathAllowedWhenPaymentLocked } from "@/lib/payment-lock";
import { isRegulatoryRole } from "@/lib/client-roles";

/** Routes available with zero assigned locations (homepage + support + billing). */
function isAllowedWithoutStore(pathname: string): boolean {
  if (pathname === "/app" || pathname === "/app/") return true;
  return isPathAllowedWhenPaymentLocked(pathname);
}

function RequireLocationGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { ready, user, refresh } = useAppSession();
  const refreshAttempted = useRef(false);

  useEffect(() => {
    if (!ready || !user) return;

    if (user.stores.length > 0) {
      refreshAttempted.current = false;
      return;
    }

    if (isAllowedWithoutStore(pathname)) {
      clearStoredStoreId(user.username);
      refreshAttempted.current = false;
      return;
    }

    if (refreshAttempted.current) {
      clearStoredStoreId(user.username);
      router.replace("/app");
      return;
    }

    refreshAttempted.current = true;
    let cancelled = false;
    void (async () => {
      const stores = await refresh();
      if (cancelled) return;
      if (stores.length === 0) {
        clearStoredStoreId(user.username);
        router.replace("/app");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [ready, user, pathname, router, refresh]);

  return <>{children}</>;
}

function RegulatoryRoleGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { ready, user } = useAppSession();
  const path = normalizeAppPathname(pathname);
  const inspector = isRegulatoryRole(user?.clientRole);
  const inspectorAllowed =
    path === "/app" || path.startsWith("/app/regulatory");
  const blocked =
    ready &&
    Boolean(user) &&
    ((inspector && !inspectorAllowed) ||
      (!inspector && path.startsWith("/app/regulatory")));

  useEffect(() => {
    if (!blocked) return;
    router.replace("/app");
  }, [blocked, router]);

  if (blocked) return null;
  return <>{children}</>;
}

export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const showBottomNav = shouldShowAppBottomNav(pathname);

  useEffect(() => {
    registerAppSoftNavigate({
      push: (path) => {
        router.push(path, { scroll: true });
      },
      replace: (path) => {
        router.replace(path, { scroll: true });
      },
    });
    return () => registerAppSoftNavigate(null);
  }, [router]);

  // Hub → screen (and back) must start at the top; scroll:false left Cancel/footers in view first.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <NavigationLeaveGuardProvider>
      {/*
        min-h-svh + border-box so bottom-nav padding sits inside the viewport
        height. Plain pb-* on a content-sized shell made short pages scrollable
        by ~4rem and painted Android's scrollbar thumb on every /app screen.
        When the hub hides the tabs, zero the nav CSS vars so page calcs expand.
        app-no-text-select: no casual selection → no Chrome “Search Google for…”.
      */}
      <div className="app-no-text-select">
        <div
          data-scroll-page
          className={
            showBottomNav
              ? "box-border min-h-svh min-w-0 max-w-[100vw] pb-[calc(var(--app-bottom-nav-frame)+env(safe-area-inset-bottom,0px))]"
              : "box-border min-h-svh min-w-0 max-w-[100vw] pb-[env(safe-area-inset-bottom,0px)] [--app-bottom-nav-frame:0px] [--app-bottom-nav-height:0px]"
          }
        >
          <PaymentLockGate>
            <RequireLocationGuard>
              <RegulatoryRoleGuard>{children}</RegulatoryRoleGuard>
            </RequireLocationGuard>
          </PaymentLockGate>
        </div>
        {showBottomNav ? null : <ScrollMoreFade />}
        <AppBottomNav />
      </div>
    </NavigationLeaveGuardProvider>
  );
}
