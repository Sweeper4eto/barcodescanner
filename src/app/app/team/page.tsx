"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CancelButton } from "@/components/cancel-button";
import { LoadingSpinner, LoadingSpinnerPage } from "@/components/loading-spinner";
import { MenuSelect } from "@/components/menu-select";
import { MobilePageHeader } from "@/components/mobile-page-header";
import { LockIcon, RegisterIcon, TrashIcon } from "@/components/app-nav-icons";
import { useT } from "@/components/i18n-provider";
import { useViewportInsets } from "@/hooks/use-viewport-insets";
import { navigateApp } from "@/lib/app-navigation";
import {
  appButtonDangerFull,
  appButtonNeutral,
  appButtonNeutralFull,
  appButtonPrimary,
  appButtonPrimaryFull,
  appButtonWarningFull,
  appChromeInset,
  appFooterButtonGrid,
  appListInset,
  appPageShell,
} from "@/lib/app-ui";
import { formatDurationMinutes } from "@/lib/schedule";
import { recordFormSaveEnabled } from "@/lib/record-form-save";
import {
  canOpenTeamPersonCard,
  teamUserFormDirty,
  type TeamUserFormSnapshot,
} from "@/lib/team-ui";

type Store = { id: string; name: string; active: boolean };
type TeamUser = {
  id: string;
  username: string;
  displayName?: string | null;
  email: string | null;
  active: boolean;
  clientRole: "OWNER" | "STORE_MANAGER" | "MEMBER" | "REGULATORY" | null;
  /** Staff may remove expiry items; owners/managers always can. */
  canRemoveExpiry: boolean;
  stores: Store[];
  /** Scheduled minutes from the 1st of this month through yesterday. */
  hoursThisMonthMin?: number;
};

type SheetMode = "create" | "edit";

function initials(username: string): string {
  const parts = username.trim().split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  }
  return username.slice(0, 2).toUpperCase() || "?";
}

function EyeIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <path d="M3 3l18 18" strokeLinecap="round" />
      <path d="M10.6 10.6A3 3 0 0 0 12 15a3 3 0 0 0 2.4-1.2" strokeLinecap="round" />
      <path d="M9.9 5.2A11 11 0 0 1 12 5c6.5 0 10 7 10 7a18 18 0 0 1-4.2 4.8M6.1 6.1A18 18 0 0 0 2 12s3.5 7 10 7a11 11 0 0 0 4-.7" strokeLinecap="round" />
    </svg>
  );
}

function OwnerRoleIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <path d="M3 8l4 3 5-6 5 6 4-3v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8Z" strokeLinejoin="round" />
      <path d="M8 19h8" strokeLinecap="round" />
    </svg>
  );
}

function StaffRoleIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <circle cx="12" cy="8" r="3.25" />
      <path d="M5.5 19a6.5 6.5 0 0 1 13 0" strokeLinecap="round" />
    </svg>
  );
}

function ChevronIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ActivityLogIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M8 6h12M8 12h12M8 18h8" />
      <circle cx="4" cy="6" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="4" cy="12" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="4" cy="18" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function PasswordField({
  label,
  value,
  onChange,
  placeholder,
  show,
  onToggleShow,
  showLabel,
  hideLabel,
  error,
  errorId,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  show: boolean;
  onToggleShow: () => void;
  showLabel: string;
  hideLabel: string;
  error?: string;
  errorId?: string;
}) {
  return (
    <label className="block text-sm font-medium text-foreground">
      {label}
      <span className="relative mt-0.5 block">
        <input
          type={show ? "text" : "password"}
          className={`w-full rounded-xl border bg-input px-3 py-2 pr-11 text-base text-foreground ${
            error
              ? "border-error focus:border-error focus:ring-1 focus:ring-error/40"
              : "border-input-border outline-none focus:border-primary focus:ring-1 focus:ring-primary/40"
          }`}
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          data-1p-ignore
          data-lpignore="true"
          data-bwignore="true"
          data-form-type="other"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
        />
        <button
          type="button"
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-muted hover:text-foreground"
          aria-label={show ? hideLabel : showLabel}
          onClick={onToggleShow}
        >
          {show ? <EyeIcon /> : <EyeOffIcon />}
        </button>
      </span>
      {error ? (
        <p id={errorId} className="mt-0.5 text-xs text-error">
          {error}
        </p>
      ) : null}
    </label>
  );
}

export default function TeamPage() {
  const { t, monthName } = useT();
  const { offsetTop, keyboardInset, height: viewportHeight } = useViewportInsets();
  const usernameRef = useRef<HTMLInputElement>(null);

  const [users, setUsers] = useState<TeamUser[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [currentUserId, setCurrentUserId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetMode, setSheetMode] = useState<SheetMode>("create");
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editBaseline, setEditBaseline] = useState<TeamUserFormSnapshot | null>(
    null,
  );

  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<
    "OWNER" | "STORE_MANAGER" | "MEMBER" | "REGULATORY"
  >("MEMBER");
  const [actorClientRole, setActorClientRole] = useState<
    "OWNER" | "STORE_MANAGER" | "MEMBER" | "REGULATORY" | null
  >(null);
  const [storeIds, setStoreIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<TeamUser | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [activeTarget, setActiveTarget] = useState<TeamUser | null>(null);
  const [changingActive, setChangingActive] = useState(false);
  const [editingHoursMin, setEditingHoursMin] = useState(0);
  const [editingHoursProjectedMin, setEditingHoursProjectedMin] = useState(0);
  const [editingHoursHistory, setEditingHoursHistory] = useState<
    { month: string; hoursWorkedMin: number }[]
  >([]);
  const [canRemoveExpiry, setCanRemoveExpiry] = useState(true);

  const activeStores = useMemo(
    () => stores.filter((store) => store.active),
    [stores],
  );

  const allStoresSelected =
    activeStores.length > 0 && storeIds.length >= activeStores.length;

  const passwordError = useMemo(() => {
    if (!password) return "";
    if (password.length < 6) return t("auth.passwordTooShort");
    return "";
  }, [password, t]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [meResponse, response] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/team/users"),
      ]);
      const meData = await meResponse.json().catch(() => null);
      if (meData?.user?.id) setCurrentUserId(meData.user.id);
      if (
        meData?.user?.clientRole === "OWNER" ||
        meData?.user?.clientRole === "STORE_MANAGER" ||
        meData?.user?.clientRole === "MEMBER" ||
        meData?.user?.clientRole === "REGULATORY"
      ) {
        setActorClientRole(meData.user.clientRole);
      }

      const data = await response.json().catch(() => null);
      if (
        data?.actorClientRole === "OWNER" ||
        data?.actorClientRole === "STORE_MANAGER"
      ) {
        setActorClientRole(data.actorClientRole);
      }
      if (!response.ok) {
        if (response.status === 401) {
          setError(data?.error ?? t("errors.unauthorized"));
        } else {
          setError(data?.error ?? t("errors.forbidden"));
        }
        setUsers([]);
        setStores([]);
        return;
      }
      setUsers(
        (data.users ?? []).map(
          (user: TeamUser & { canRemoveExpiry?: boolean }) => ({
            ...user,
            canRemoveExpiry: user.canRemoveExpiry !== false,
          }),
        ),
      );
      setStores(data.stores ?? []);
    } catch {
      setError(t("team.loadFailed"));
      setUsers([]);
      setStores([]);
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!sheetOpen) return;
    const timer = window.setTimeout(() => usernameRef.current?.focus(), 50);
    return () => window.clearTimeout(timer);
  }, [sheetOpen, sheetMode]);

  function hasAllStores(userStores: Store[]): boolean {
    return activeStores.length > 0 && userStores.length >= activeStores.length;
  }

  function resetForm(defaults?: { storeIds?: string[] }) {
    setDisplayName("");
    setUsername("");
    setPassword("");
    setShowPassword(false);
    setRole(actorClientRole === "STORE_MANAGER" ? "MEMBER" : "MEMBER");
    setCanRemoveExpiry(true);
    setStoreIds(
      defaults?.storeIds?.length
        ? defaults.storeIds
        : activeStores[0]
          ? [activeStores[0].id]
          : [],
    );
    setEditingUserId(null);
    setEditBaseline(null);
    setEditingHoursMin(0);
    setEditingHoursProjectedMin(0);
    setEditingHoursHistory([]);
  }

  function openCreate() {
    setSheetMode("create");
    resetForm();
    setError("");
    setMessage("");
    setSheetOpen(true);
  }

  function openEdit(user: TeamUser) {
    setSheetMode("edit");
    setEditingUserId(user.id);
    setDisplayName(user.displayName ?? "");
    setUsername(user.username);
    setPassword("");
    setShowPassword(false);
    const nextRole =
      user.clientRole === "OWNER"
        ? "OWNER"
        : user.clientRole === "STORE_MANAGER"
          ? "STORE_MANAGER"
          : user.clientRole === "REGULATORY"
            ? "REGULATORY"
            : "MEMBER";
    const nextCanRemove =
      user.clientRole === "OWNER" || user.clientRole === "STORE_MANAGER"
        ? true
        : user.clientRole === "REGULATORY"
          ? false
          : user.canRemoveExpiry !== false;
    setRole(nextRole);
    setCanRemoveExpiry(nextCanRemove);
    setStoreIds(user.stores.map((store) => store.id));
    setEditBaseline({
      displayName: user.displayName ?? "",
      username: user.username,
      password: "",
      role: nextRole,
      canRemoveExpiry: nextCanRemove,
      storeIds: user.stores.map((store) => store.id),
    });
    setEditingHoursMin(0);
    setEditingHoursProjectedMin(0);
    setEditingHoursHistory([]);
    setError("");
    setMessage("");
    setSheetOpen(true);
    if (user.clientRole !== "REGULATORY") void fetch(
      `/api/team/users/hours?userId=${encodeURIComponent(user.id)}`,
    )
      .then((res) => res.json().then((body) => ({ ok: res.ok, body })))
      .then(({ ok, body }) => {
        if (!ok) return;
        const minutes = Number(body?.hoursThisMonthMin);
        if (Number.isFinite(minutes)) setEditingHoursMin(minutes);
        const projected = Number(body?.hoursProjectedThisMonthMin);
        if (Number.isFinite(projected)) setEditingHoursProjectedMin(projected);
        if (Array.isArray(body?.history)) {
          setEditingHoursHistory(
            body.history
              .map((row: { month?: unknown; hoursWorkedMin?: unknown }) => ({
                month: typeof row?.month === "string" ? row.month : "",
                hoursWorkedMin: Number(row?.hoursWorkedMin),
              }))
              .filter(
                (row: { month: string; hoursWorkedMin: number }) =>
                  /^\d{4}-\d{2}$/.test(row.month) &&
                  Number.isFinite(row.hoursWorkedMin),
              ),
          );
        }
      })
      .catch(() => {
        /* keep 0 */
      });
  }

  function closeSheet() {
    if (saving) return;
    setSheetOpen(false);
    resetForm();
  }

  function toggleStore(id: string) {
    setStoreIds((current) =>
      current.includes(id)
        ? current.filter((storeId) => storeId !== id)
        : [...current, id],
    );
  }

  function toggleAllStores() {
    if (allStoresSelected) {
      setStoreIds([]);
      return;
    }
    setStoreIds(activeStores.map((store) => store.id));
  }

  function formValid(): boolean {
    if (username.trim().length < 3) return false;
    if (passwordError) return false;
    if (storeIds.length === 0) return false;
    if (sheetMode === "create") return password.length >= 6;
    if (password) return password.length >= 6;
    return true;
  }

  async function submitCreate() {
    setSaving(true);
    setError("");
    setMessage("");
    const response = await fetch("/api/team/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username,
        displayName: displayName.trim() || null,
        password,
        storeIds,
        clientRole: role,
        canRemoveExpiry: role === "OWNER" ? true : canRemoveExpiry,
      }),
    });
    const data = await response.json().catch(() => null);
    setSaving(false);
    if (!response.ok) {
      setError(data?.error ?? t("team.createFailed"));
      return;
    }
    setMessage(t("team.created"));
    setSheetOpen(false);
    resetForm();
    await load();
  }

  async function submitEdit() {
    if (!editingUserId) return;
    setSaving(true);
    setError("");
    setMessage("");
    const response = await fetch("/api/team/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: editingUserId,
        username,
        displayName: displayName.trim() || null,
        storeIds,
        clientRole: role,
        canRemoveExpiry: role === "OWNER" ? true : canRemoveExpiry,
        ...(password ? { password, confirmPassword: password } : {}),
      }),
    });
    const data = await response.json().catch(() => null);
    setSaving(false);
    if (!response.ok) {
      setError(data?.error ?? t("team.saveFailed"));
      return;
    }
    setMessage(t("team.updated"));
    setSheetOpen(false);
    resetForm();
    await load();
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    setMessage("");
    const response = await fetch("/api/team/users", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: deleteTarget.id }),
    });
    const data = await response.json().catch(() => null);
    setDeleting(false);
    if (!response.ok) {
      setError(data?.error ?? t("team.deleteFailed"));
      setDeleteTarget(null);
      return;
    }
    setMessage(t("team.deleted"));
    if (editingUserId === deleteTarget.id) {
      setSheetOpen(false);
      resetForm();
    }
    setDeleteTarget(null);
    await load();
  }

  async function confirmActiveChange() {
    if (!activeTarget) return;
    const nextActive = !activeTarget.active;
    setChangingActive(true);
    setError("");
    setMessage("");
    const response = await fetch("/api/team/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: activeTarget.id, active: nextActive }),
    });
    const data = await response.json().catch(() => null);
    setChangingActive(false);
    if (!response.ok) {
      setError(
        data?.error ??
          (nextActive ? t("team.enableFailed") : t("team.disableFailed")),
      );
      setActiveTarget(null);
      return;
    }
    setMessage(nextActive ? t("team.enabled") : t("team.disabled"));
    if (editingUserId === activeTarget.id) {
      setSheetOpen(false);
      resetForm();
    }
    setActiveTarget(null);
    await load();
  }

  const canSave = recordFormSaveEnabled({
    mode: sheetMode,
    requiredReady: formValid(),
    dirty: editBaseline
      ? teamUserFormDirty(editBaseline, {
          displayName,
          username,
          password,
          role,
          canRemoveExpiry,
          storeIds,
        })
      : sheetMode === "create",
  });

  function submitSheet() {
    if (!canSave) return;
    if (sheetMode === "edit") {
      void submitEdit();
      return;
    }
    void submitCreate();
  }

  const editingUser = editingUserId
    ? users.find((user) => user.id === editingUserId) ?? null
    : null;
  const canDeleteEditing =
    sheetMode === "edit" &&
    editingUser &&
    editingUser.id !== currentUserId;
  const canChangeActiveEditing = Boolean(canDeleteEditing && editingUser);

  const activityRowClass =
    "flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm font-semibold text-foreground transition-colors hover:bg-white/[0.03]";

  return (
    <div className={`relative ${appPageShell} overflow-x-visible ${appChromeInset} pb-8 pt-1`}>
      <div className="relative z-40">
        <MobilePageHeader className="mb-3" />
      </div>

      <div className={`relative z-0 mb-4 ${appListInset}`}>
        <h1 className="text-2xl font-semibold leading-tight tracking-tight text-foreground">
          {t("team.title")}
        </h1>
        <p className="mt-1 text-sm leading-snug text-muted">{t("team.subtitle")}</p>
      </div>

      {error && !sheetOpen ? <p className={`mb-3 text-sm text-error ${appListInset}`}>{error}</p> : null}
      {message && !sheetOpen ? (
        <p className={`mb-3 text-sm text-success-fg ${appListInset}`}>{message}</p>
      ) : null}

      {loading ? <LoadingSpinnerPage /> : null}

      {!loading ? (
      <section className={`relative z-0 mb-4 ${appListInset}`}>
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">
            {t("team.people")}
            {users.length > 0 ? (
              <span className="ml-1 font-normal normal-case tracking-normal text-muted">
                · {users.length}
              </span>
            ) : null}
          </p>
          {!sheetOpen ? (
            <button
              type="button"
              onClick={openCreate}
              className={appButtonPrimary}
            >
              <RegisterIcon className="size-4 shrink-0" />
              {t("team.newUser")}
            </button>
          ) : null}
        </div>

        {users.length === 0 ? (
          <p className="rounded-xl border border-card-border px-3 py-3 text-sm text-muted">
            {t("team.empty")}
          </p>
        ) : null}

        {users.length === 1 && users[0]?.id === currentUserId ? (
          <p className="mb-2 text-sm text-muted">{t("team.aloneHint")}</p>
        ) : null}

        <ul className="space-y-2">
          {users.map((user) => {
            const isSelf = user.id === currentUserId;
            const isOwner = user.clientRole === "OWNER";
            const isStoreManager = user.clientRole === "STORE_MANAGER";
            const isRegulatory = user.clientRole === "REGULATORY";
            const interactive = canOpenTeamPersonCard({
              personUserId: user.id,
              viewerUserId: currentUserId,
            });

            const cardInner = (
              <>
                <span
                  aria-hidden
                  className="flex size-8 shrink-0 items-center justify-center rounded-full border border-primary/45 bg-selected text-[0.65rem] font-semibold text-primary"
                >
                  {initials(user.displayName?.trim() || user.username)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {user.displayName?.trim() || user.username}
                    {isSelf ? (
                      <span className="ml-1.5 text-xs font-normal text-muted">
                        ({t("team.you")})
                      </span>
                    ) : null}
                    {!user.active ? (
                      <span className="ml-1.5 rounded-md border border-card-border px-1.5 py-0.5 text-[0.65rem] font-normal text-muted">
                        {t("team.inactive")}
                      </span>
                    ) : null}
                  </p>
                  {user.displayName?.trim() ? (
                    <p className="truncate text-xs text-muted">{user.username}</p>
                  ) : null}
                  <div className="mt-0.5 flex min-w-0 flex-wrap gap-1">
                    {hasAllStores(user.stores) ? (
                      <span className="rounded-md border border-primary/40 px-1.5 py-0.5 text-[0.65rem] font-medium text-primary">
                        {t("team.allStores")}
                      </span>
                    ) : user.stores.length === 0 ? (
                      <span className="text-xs text-muted">—</span>
                    ) : (
                      user.stores.slice(0, 3).map((store) => (
                        <span
                          key={store.id}
                          className="rounded-md border border-primary/35 px-1.5 py-0.5 text-[0.65rem] font-medium text-primary"
                        >
                          {store.name}
                        </span>
                      ))
                    )}
                    {!hasAllStores(user.stores) && user.stores.length > 3 ? (
                      <span className="rounded-md border border-card-border px-1.5 py-0.5 text-[0.65rem] text-muted">
                        +{user.stores.length - 3}
                      </span>
                    ) : null}
                  </div>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 text-xs font-medium ${
                    isOwner || isStoreManager ? "text-primary" : "text-muted"
                  }`}
                >
                  {isOwner || isStoreManager ? (
                    <OwnerRoleIcon className="size-3.5" />
                  ) : (
                    <StaffRoleIcon className="size-3.5" />
                  )}
                  {isOwner
                    ? t("team.owner")
                    : isStoreManager
                      ? t("team.storeManager")
                      : isRegulatory
                        ? t("team.regulatory")
                        : t("team.member")}
                </span>
                {interactive ? (
                  <ChevronIcon className="size-3.5 shrink-0 text-muted" />
                ) : null}
              </>
            );

            const cardClassName =
              "flex w-full items-center gap-2.5 rounded-xl border border-card-border px-2.5 py-2 text-left";

            return (
              <li key={user.id} className={user.active ? "" : "opacity-60"}>
                {interactive ? (
                  <button
                    type="button"
                    onClick={() => openEdit(user)}
                    className={`${cardClassName} bg-transparent transition-colors hover:border-primary/45`}
                  >
                    {cardInner}
                  </button>
                ) : (
                  <div className={cardClassName}>{cardInner}</div>
                )}
              </li>
            );
          })}
        </ul>

        {users.length > 0 ? (
          <p className="mt-2 text-center text-xs text-muted">{t("team.tapToEdit")}</p>
        ) : null}
      </section>
      ) : null}

      {!sheetOpen && !loading ? (
        <section className={`relative z-0 mb-4 space-y-3 ${appListInset}`}>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">
            {t("team.activityLog")}
          </p>
          <div className="overflow-hidden rounded-xl border border-card-border bg-transparent">
            <Link href="/app/team/activity" className={activityRowClass}>
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-card-border text-primary">
                <ActivityLogIcon className="size-4" />
              </span>
              <span className="min-w-0 flex-1">{t("team.activityLog")}</span>
              <ChevronIcon className="size-3.5 shrink-0 text-muted" />
            </Link>
          </div>

          <CancelButton onClick={() => navigateApp("/app")}>
            {t("common.cancel")}
          </CancelButton>
        </section>
      ) : null}

      {sheetOpen ? (
        <div
          className="fixed inset-x-0 z-[60] flex flex-col justify-end overflow-hidden overscroll-none bg-black/65"
          style={
            viewportHeight > 0
              ? { top: offsetTop, height: viewportHeight }
              : { top: offsetTop, bottom: keyboardInset }
          }
          role="dialog"
          aria-modal="true"
          aria-label={
            sheetMode === "create" ? t("team.newUser") : t("team.editUser")
          }
          onClick={closeSheet}
        >
          <div
            className="flex max-h-full min-h-0 w-full flex-col rounded-t-3xl border border-card-border bg-background shadow-[0_-12px_40px_rgba(0,0,0,0.35)]"
            style={{
              maxHeight:
                viewportHeight > 0
                  ? `min(40rem, ${viewportHeight}px)`
                  : "min(40rem, 100%)",
            }}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex shrink-0 justify-center pt-2.5" aria-hidden>
              <span className="h-1 w-10 rounded-full bg-card-border" />
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-4 pb-2 pt-2">
              {error ? <p className="mb-2 text-sm text-error">{error}</p> : null}

              <div className="space-y-2">
                <label className="block text-sm font-medium text-foreground">
                  {t("team.displayName")}
                  <input
                    className="mt-0.5 w-full rounded-xl border border-input-border bg-input px-3 py-2 text-base text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/40"
                    value={displayName}
                    placeholder={t("team.displayNamePlaceholder")}
                    onChange={(event) => setDisplayName(event.target.value)}
                    autoComplete="name"
                    maxLength={80}
                  />
                  <p className="mt-0.5 text-xs text-muted">{t("team.displayNameHint")}</p>
                </label>
                <label className="block text-sm font-medium text-foreground">
                  {t("team.username")}
                  <input
                    ref={usernameRef}
                    className="mt-0.5 w-full rounded-xl border border-input-border bg-input px-3 py-2 text-base text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/40"
                    value={username}
                    placeholder={t("team.usernamePlaceholder")}
                    onChange={(event) => setUsername(event.target.value)}
                    autoComplete="off"
                  />
                </label>
                <div>
                  <PasswordField
                    label={
                      sheetMode === "edit" ? t("team.newPassword") : t("team.password")
                    }
                    value={password}
                    onChange={setPassword}
                    placeholder={
                      sheetMode === "edit"
                        ? t("team.newPasswordPlaceholder")
                        : t("team.passwordPlaceholder")
                    }
                    show={showPassword}
                    onToggleShow={() => setShowPassword((current) => !current)}
                    showLabel={t("team.showPassword")}
                    hideLabel={t("team.hidePassword")}
                    error={passwordError}
                    errorId="team-password-error"
                  />
                  {!passwordError ? (
                    <p className="mt-0.5 text-xs text-muted">
                      {sheetMode === "edit"
                        ? t("team.newPasswordHint")
                        : t("team.passwordTemporaryHint")}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="mt-2.5">
                <div className="flex items-center justify-between gap-3">
                  <p className="shrink-0 text-sm font-medium text-foreground">
                    {t("team.role")}
                  </p>
                  <MenuSelect
                    className="min-w-0 max-w-[14rem] flex-1"
                    buttonClassName="flex w-full min-w-0 items-center gap-2 rounded-xl border border-input-border bg-transparent py-2.5 pl-3 pr-3 text-left text-sm font-semibold text-foreground outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary/40 disabled:opacity-50"
                    label={t("team.role")}
                    value={role}
                    menuAlign="end"
                    options={
                      actorClientRole === "OWNER"
                        ? [
                            {
                              value: "OWNER",
                              label: t("team.owner"),
                              icon: <OwnerRoleIcon className="size-4" />,
                            },
                            {
                              value: "STORE_MANAGER",
                              label: t("team.storeManager"),
                              icon: <OwnerRoleIcon className="size-4" />,
                            },
                            {
                              value: "MEMBER",
                              label: t("team.member"),
                              icon: <StaffRoleIcon className="size-4" />,
                            },
                            {
                              value: "REGULATORY",
                              label: t("team.regulatory"),
                              icon: <StaffRoleIcon className="size-4" />,
                            },
                          ]
                        : [
                            {
                              value: "MEMBER",
                              label: t("team.member"),
                              icon: <StaffRoleIcon className="size-4" />,
                            },
                          ]
                    }
                    onChange={(next) => {
                      setRole(next);
                      if (next === "OWNER" || next === "STORE_MANAGER") {
                        setCanRemoveExpiry(true);
                      }
                      if (next === "REGULATORY") {
                        setCanRemoveExpiry(false);
                      }
                    }}
                  />
                </div>
                {role === "STORE_MANAGER" ? (
                  <p className="mt-1.5 text-xs text-muted">
                    {t("team.storeManagerHint")}
                  </p>
                ) : null}
                {role === "REGULATORY" ? (
                  <p className="mt-1.5 text-xs text-muted">
                    {t("team.regulatoryHint")}
                  </p>
                ) : null}
              </div>

              {role === "MEMBER" ? (
                <div className="mt-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="min-w-0 text-sm font-medium text-foreground">
                      {t("team.expiryRemoveLabel")}
                    </p>
                    <div
                      role="radiogroup"
                      aria-label={t("team.expiryRemoveLabel")}
                      className="inline-flex shrink-0 rounded-lg border border-card-border p-0.5"
                    >
                      {(
                        [
                          { value: true, label: t("team.expiryRemoveAllow") },
                          { value: false, label: t("team.expiryRemoveDeny") },
                        ] as const
                      ).map((option) => {
                        const active = option.value === canRemoveExpiry;
                        return (
                          <button
                            key={String(option.value)}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => setCanRemoveExpiry(option.value)}
                            className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                              active
                                ? "bg-primary/15 text-primary"
                                : "text-muted hover:text-foreground"
                            }`}
                          >
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <p className="mt-1 text-xs leading-snug text-muted">
                    {canRemoveExpiry
                      ? t("team.expiryRemoveAllowHint")
                      : t("team.expiryRemoveDenyHint")}
                  </p>
                </div>
              ) : null}

              <div className="mt-2.5">
                <p className="mb-1 text-sm font-medium text-foreground">{t("team.stores")}</p>
                <div className="max-h-40 space-y-0.5 overflow-y-auto rounded-xl border border-card-border p-1.5">
                  <label className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-semibold text-foreground hover:bg-selected/40">
                    <input
                      type="checkbox"
                      checked={allStoresSelected}
                      onChange={toggleAllStores}
                      className="size-3.5 accent-[var(--primary)]"
                    />
                    {t("team.allStores")}
                  </label>
                  <div className="border-t border-card-border" />
                  {activeStores.map((store) => (
                    <label
                      key={store.id}
                      className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-foreground hover:bg-selected/40"
                    >
                      <input
                        type="checkbox"
                        checked={storeIds.includes(store.id)}
                        onChange={() => toggleStore(store.id)}
                        className="size-3.5 accent-[var(--primary)]"
                      />
                      {store.name}
                    </label>
                  ))}
                  {activeStores.length === 0 ? (
                    <p className="px-2 py-1.5 text-xs text-muted">{t("support.noStores")}</p>
                  ) : null}
                </div>

                {sheetMode === "edit" && role !== "REGULATORY" ? (
                  <div className="mt-2.5 space-y-2.5">
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        {t("team.hoursThisMonth")}
                      </p>
                      <div className="mt-0.5 space-y-1.5 rounded-xl border border-card-border px-3 py-2">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="text-sm text-muted">
                            {t("team.hoursWorkedLabel")}
                          </p>
                          <p className="text-sm tabular-nums text-foreground">
                            {formatDurationMinutes(
                              editingHoursMin,
                              t("schedule.hoursShort"),
                              t("schedule.minutesShort"),
                            )}
                          </p>
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="text-sm text-muted">
                            {t("team.hoursProjectedLabel")}
                          </p>
                          <p className="text-sm tabular-nums text-foreground">
                            {formatDurationMinutes(
                              editingHoursProjectedMin,
                              t("schedule.hoursShort"),
                              t("schedule.minutesShort"),
                            )}
                          </p>
                        </div>
                      </div>
                      <p className="mt-0.5 text-xs text-muted">
                        {t("team.hoursThisMonthHint")}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        {t("team.hoursHistory")}
                      </p>
                      {editingHoursHistory.length === 0 ? (
                        <p className="mt-0.5 text-xs text-muted">
                          {t("team.hoursHistoryEmpty")}
                        </p>
                      ) : (
                        <ul className="mt-0.5 max-h-40 space-y-1 overflow-y-auto rounded-xl border border-card-border px-3 py-2">
                          {editingHoursHistory.map((row) => {
                            const monthNum = Number(row.month.slice(5, 7));
                            const year = row.month.slice(0, 4);
                            const label =
                              Number.isFinite(monthNum) && monthNum >= 1
                                ? `${monthName(monthNum)} ${year}`
                                : row.month;
                            return (
                              <li
                                key={row.month}
                                className="flex items-baseline justify-between gap-2 text-sm"
                              >
                                <span className="min-w-0 truncate text-muted">
                                  {label}
                                </span>
                                <span className="shrink-0 tabular-nums text-foreground">
                                  {t("team.hoursHistoryWorked", {
                                    hours: formatDurationMinutes(
                                      row.hoursWorkedMin,
                                      t("schedule.hoursShort"),
                                      t("schedule.minutesShort"),
                                    ),
                                  })}
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </div>
                ) : null}

                {canChangeActiveEditing && editingUser ? (
                  <button
                    type="button"
                    className={`${
                      editingUser.active ? appButtonWarningFull : appButtonPrimaryFull
                    } mt-2.5 gap-1.5`}
                    onClick={() => setActiveTarget(editingUser)}
                  >
                    <LockIcon className="size-4 shrink-0" />
                    {editingUser.active
                      ? t("team.disableUser")
                      : t("team.enableUser")}
                  </button>
                ) : null}

                {canDeleteEditing ? (
                  <button
                    type="button"
                    className={`${appButtonDangerFull} mt-2.5 gap-1.5`}
                    onClick={() => {
                      if (editingUser) setDeleteTarget(editingUser);
                    }}
                  >
                    <TrashIcon className="size-4 shrink-0" />
                    {t("team.deleteUser")}
                  </button>
                ) : null}
              </div>
            </div>

            <div className={`shrink-0 border-t border-card-border px-4 py-2.5 ${appFooterButtonGrid}`}>
              <button
                type="button"
                onClick={closeSheet}
                disabled={saving}
                className={appButtonNeutral}
              >
                {t("common.cancel")}
              </button>
              <button
                type="button"
                onClick={submitSheet}
                disabled={saving || !canSave}
                className={appButtonPrimary}
              >
                {saving ? (
                  <LoadingSpinner size="sm" className="mx-auto" />
                ) : sheetMode === "edit" ? (
                  t("team.saveChanges")
                ) : (
                  t("common.create")
                )}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {activeTarget ? (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/65 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="team-active-title"
          onClick={() => (!changingActive ? setActiveTarget(null) : undefined)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-card-border bg-background p-4 shadow-[0_20px_50px_rgba(0,0,0,0.45)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div
              className={`mb-3 flex size-11 items-center justify-center rounded-full border ${
                activeTarget.active
                  ? "border-warning-fg/40 bg-warning-fg/10 text-warning-fg"
                  : "border-primary/40 bg-selected text-primary"
              }`}
            >
              <LockIcon className="size-5" />
            </div>
            <h2
              id="team-active-title"
              className="text-lg font-semibold text-foreground"
            >
              {activeTarget.active
                ? t("team.confirmDisableTitle")
                : t("team.confirmEnableTitle")}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              {activeTarget.active
                ? t("team.confirmDisableMessage", {
                    username: activeTarget.username,
                  })
                : t("team.confirmEnableMessage", {
                    username: activeTarget.username,
                  })}
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                disabled={changingActive}
                onClick={() => void confirmActiveChange()}
                className={`${
                  activeTarget.active ? appButtonWarningFull : appButtonPrimaryFull
                } gap-1.5`}
              >
                {changingActive ? (
                  <LoadingSpinner size="sm" className="mx-auto" />
                ) : (
                  <>
                    <LockIcon className="size-4 shrink-0" />
                    {activeTarget.active
                      ? t("team.confirmDisable")
                      : t("team.confirmEnable")}
                  </>
                )}
              </button>
              <CancelButton
                disabled={changingActive}
                onClick={() => setActiveTarget(null)}
              >
                {t("common.cancel")}
              </CancelButton>
            </div>
          </div>
        </div>
      ) : null}

      {deleteTarget ? (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/65 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="team-delete-title"
          onClick={() => (!deleting ? setDeleteTarget(null) : undefined)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-card-border bg-background p-4 shadow-[0_20px_50px_rgba(0,0,0,0.45)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-3 flex size-11 items-center justify-center rounded-full border border-danger/40 bg-danger/10 text-danger">
              <TrashIcon className="size-5" />
            </div>
            <h2
              id="team-delete-title"
              className="text-lg font-semibold text-foreground"
            >
              {t("team.confirmDeleteTitle")}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              {t("team.confirmDeleteMessage", { username: deleteTarget.username })}
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => void confirmDelete()}
                className={`${appButtonDangerFull} gap-1.5`}
              >
                {deleting ? (
                  <LoadingSpinner size="sm" className="mx-auto" />
                ) : (
                  <>
                    <TrashIcon className="size-4 shrink-0" />
                    {t("team.confirmDelete")}
                  </>
                )}
              </button>
              <CancelButton disabled={deleting} onClick={() => setDeleteTarget(null)}>
                {t("common.cancel")}
              </CancelButton>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
