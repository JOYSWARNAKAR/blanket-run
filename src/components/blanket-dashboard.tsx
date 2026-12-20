"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock3,
  HandHeart,
  HeartHandshake,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  MapPin,
  Menu,
  PackageCheck,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Shirt,
  Snowflake,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { AnimatePresence, MotionConfig, motion, type Variants } from "motion/react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { backend } from "@/lib/backend";

type RequestStatus = "open" | "claimed" | "delivered";
type Category = "winter" | "clothing" | "food" | "other";
type Urgency = "low" | "normal" | "urgent";
type RequestRow = {
  id: string;
  owner_id: string;
  item: string;
  category: Category;
  area: string;
  quantity: number;
  urgency: Urgency;
  note: string | null;
  status: RequestStatus;
  claimed_by: string | null;
  created_at: string;
};
type CurrentUser = { id: string; email: string };
type View = "overview" | "requests";
type StatusFilter = "all" | RequestStatus;

const categories: { value: Category; label: string }[] = [
  { value: "winter", label: "Winter essentials" },
  { value: "clothing", label: "Clothing" },
  { value: "food", label: "Food & meals" },
  { value: "other", label: "Other essentials" },
];

const statusFilters: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All requests" },
  { value: "open", label: "Open" },
  { value: "claimed", label: "In progress" },
  { value: "delivered", label: "Delivered" },
];

const requestGridVariants: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.055 } },
};

const cardVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.24 } },
};

function categoryLabel(value: Category) {
  return categories.find((category) => category.value === value)?.label ?? "Other essentials";
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recently posted";
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(date);
}

export function BlanketDashboard() {
  return (
    <MotionConfig reducedMotion="user">
      <DashboardContent />
    </MotionConfig>
  );
}

function DashboardContent() {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [authMode, setAuthMode] = useState<"signup" | "signin">("signup");
  const [ready, setReady] = useState(false);
  const [dashboardIntent, setDashboardIntent] = useState<"request" | "volunteer" | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<Category | "all">("all");
  const [search, setSearch] = useState("");
  const [activeView, setActiveView] = useState<View>("overview");
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setRequestError(null);
    try {
      const { data, error } = await backend()
        .from("donation_requests")
        .select("id,owner_id,item,category,area,quantity,urgency,note,status,claimed_by,created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      setRequests((data ?? []) as RequestRow[]);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not load community requests.";
      setRequestError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function initialise() {
      try {
        const intent = new URLSearchParams(window.location.search).get("intent");
        if (intent === "request" || intent === "volunteer") {
          setDashboardIntent(intent);
          if (intent === "volunteer") setAuthMode("signin");
        }
        const { data, error } = await backend().auth.getSession();
        if (error) throw error;
        if (!active) return;
        const sessionUser = data.session?.user;
        if (sessionUser) {
          setUser({ id: sessionUser.id, email: sessionUser.email ?? "Community volunteer" });
          if (intent === "request") setCreateOpen(true);
          if (intent === "volunteer") setActiveView("requests");
          if (intent === "request" || intent === "volunteer") {
            window.history.replaceState(null, "", "/dashboard");
            setDashboardIntent(null);
          }
          await loadRequests();
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : "Could not connect to AWS Amplify.";
        toast.error(message);
      } finally {
        if (active) setReady(true);
      }
    }
    void initialise();
    return () => {
      active = false;
    };
  }, [loadRequests]);

  const stats = useMemo(() => ({
    total: requests.length,
    open: requests.filter((request) => request.status === "open").length,
    claimed: requests.filter((request) => request.status === "claimed").length,
    delivered: requests.filter((request) => request.status === "delivered").length,
    deliveredItems: requests
      .filter((request) => request.status === "delivered")
      .reduce((sum, request) => sum + request.quantity, 0),
  }), [requests]);

  const filteredRequests = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return requests.filter((request) => {
      const matchesStatus = filter === "all" || request.status === filter;
      const matchesCategory = categoryFilter === "all" || request.category === categoryFilter;
      const matchesSearch = !query || [request.item, request.area, request.note ?? ""]
        .some((value) => value.toLocaleLowerCase().includes(query));
      return matchesStatus && matchesCategory && matchesSearch;
    });
  }, [categoryFilter, filter, requests, search]);

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    setAuthBusy(true);
    try {
      const result = authMode === "signup"
        ? await backend().auth.signUp.email({ email, password })
        : await backend().auth.signIn.email({ email, password });
      if (result.error) throw result.error;
      toast.success(authMode === "signup" ? "Account created. Welcome to the community!" : "Welcome back!");
      window.location.reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Authentication failed.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSignOut() {
    try {
      const { error } = await backend().auth.signOut();
      if (error) throw error;
      window.location.reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not sign out.");
    }
  }

  async function handleCreateRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const currentForm = event.currentTarget;
    const form = new FormData(currentForm);
    const item = String(form.get("title") ?? "").trim();
    const area = String(form.get("area") ?? "").trim();
    const quantity = Number(form.get("quantity") ?? 1);
    const category = String(form.get("category") ?? "other") as Category;
    const urgency = String(form.get("urgency") ?? "normal") as Urgency;
    const note = String(form.get("note") ?? "").trim() || null;

    if (!item || !area) {
      setFormError("Add a short title and neighbourhood to continue.");
      return;
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      setFormError("Quantity must be a whole number between 1 and 100.");
      return;
    }
    setFormError(null);
    setSubmitting(true);
    try {
      const { error } = await backend().from("donation_requests").insert({
        item,
        category,
        area,
        quantity,
        urgency,
        note,
      });
      if (error) throw error;
      currentForm.reset();
      setCreateOpen(false);
      toast.success("Your request is now on the community board.");
      await loadRequests();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not post this request.";
      setFormError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  async function updateStatus(request: RequestRow, nextStatus: RequestStatus) {
    if (!user) return;
    setBusyId(request.id);
    const update = nextStatus === "claimed"
      ? { status: "claimed", claimed_by: user.id }
      : nextStatus === "open"
        ? { status: "open", claimed_by: null }
        : { status: "delivered" };
    try {
      const { error } = await backend().from("donation_requests").update(update).eq("id", request.id);
      if (error) throw error;
      toast.success(
        nextStatus === "claimed"
          ? "You claimed this request."
          : nextStatus === "delivered"
            ? "Marked as delivered. Thank you!"
            : "Request released back to the board."
      );
      await loadRequests();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update this request.");
    } finally {
      setBusyId(null);
    }
  }

  function navigate(view: View) {
    setActiveView(view);
    setMobileNavOpen(false);
  }

  if (!ready) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f8f8f4] px-5">
        <div className="flex items-center gap-3 rounded-2xl border border-[#e5e9e2] bg-white px-5 py-4 text-sm text-[#65736a] shadow-card">
          <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
          Connecting to Blanket Run…
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        authMode={authMode}
        setAuthMode={setAuthMode}
        authBusy={authBusy}
        onSubmit={handleAuth}
        intent={dashboardIntent}
      />
    );
  }

  const pageTitle = activeView === "overview" ? "Good to see you" : "Community requests";

  return (
    <div className="min-h-screen bg-[#f8f8f4] text-[#26342c]">
      <div className="mx-auto flex min-h-screen max-w-[1680px]">
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r border-[#e7e9e2] bg-[#fbfbf8] px-5 py-6 shadow-sidebar lg:flex">
          <Brand />
          <div className="mt-10">
            <p className="px-3 text-xs font-bold uppercase tracking-[.14em] text-[#718075]">Workspace</p>
            <Navigation activeView={activeView} onNavigate={navigate} id="desktop" />
          </div>
          <div className="mt-auto flex items-center gap-2 border-t border-[#e7e9e2] pt-4 px-1 text-xs text-[#68766b]">
            <span className="h-2 w-2 rounded-full bg-[#6d9b74]" />
            Connected to AWS Amplify
          </div>
        </aside>

        <div className="min-w-0 flex-1 lg:ml-[248px]">
          <header className="sticky top-0 z-20 border-b border-[#e7e9e2] bg-[#f8f8f4]/95 backdrop-blur-sm">
            <div className="flex h-[72px] items-center justify-between gap-4 px-4 sm:px-7 lg:px-10">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  aria-label={mobileNavOpen ? "Close navigation" : "Open navigation"}
                  aria-expanded={mobileNavOpen}
                  onClick={() => setMobileNavOpen((open) => !open)}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-[#e2e7df] bg-white text-[#405247] transition hover:bg-[#f1f4ef] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#527d61] lg:hidden"
                >
                  {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
                </button>
                <div className="lg:hidden"><Brand compact /></div>
                <div className="hidden min-w-0 sm:block">
                  <p className="truncate text-xs font-medium text-[#68766b]">Blanket Run / {activeView === "overview" ? "Overview" : "Requests"}</p>
                  <h1 className="mt-0.5 truncate text-xl font-semibold tracking-[-.025em] text-[#25382c]">{pageTitle}</h1>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <Button className="hidden sm:inline-flex" size="sm" onClick={() => setCreateOpen(true)}>
                  <Plus /> New request
                </Button>
                <div className="hidden h-8 w-px bg-[#e5e8e1] sm:block" />
                <div className="grid h-9 w-9 place-items-center rounded-full border border-[#dce5dc] bg-[#eaf0e8] text-xs font-semibold text-[#315d45]">
                  {user.email.slice(0, 1).toUpperCase()}
                </div>
                <div className="hidden max-w-[180px] sm:block">
                  <p className="truncate text-sm font-semibold text-[#34463a]">Community member</p>
                  <p className="max-w-[180px] truncate text-xs text-[#68766b]">{user.email}</p>
                </div>
                <Button variant="ghost" size="icon-sm" aria-label="Sign out" title="Sign out" onClick={handleSignOut}>
                  <LogOut />
                </Button>
              </div>
            </div>
            <AnimatePresence initial={false}>
              {mobileNavOpen && (
                <motion.div
                  key="mobile-navigation"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.18 }}
                  className="overflow-hidden border-t border-[#e7e9e2] bg-[#fbfbf8] px-4 lg:hidden"
                >
                  <Navigation activeView={activeView} onNavigate={navigate} id="mobile" />
                </motion.div>
              )}
            </AnimatePresence>
          </header>

          <main className="px-4 pb-10 pt-7 sm:px-7 lg:px-10 lg:pt-9">
            <motion.div
              key={activeView}
              initial={{ opacity: 0, y: 7 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, ease: "easeOut" }}
              className="mx-auto max-w-[1320px]"
            >
              <div className="mb-6 flex items-end justify-between gap-4 sm:hidden">
                <div>
                  <p className="text-xs font-medium text-[#68766b]">Blanket Run / {activeView === "overview" ? "Overview" : "Requests"}</p>
                  <h1 className="type-page mt-1 font-semibold text-[#25382c]">{pageTitle}</h1>
                </div>
                <Button size="icon" aria-label="Create a request" onClick={() => setCreateOpen(true)}>
                  <Plus />
                </Button>
              </div>

              {activeView === "overview" ? (
                <Overview
                  requests={requests}
                  stats={stats}
                  loading={loading}
                  error={requestError}
                  userId={user.id}
                  busyId={busyId}
                  onRefresh={loadRequests}
                  onNavigate={navigate}
                  onCreate={() => setCreateOpen(true)}
                  onClaim={(request) => updateStatus(request, "claimed")}
                  onDeliver={(request) => updateStatus(request, "delivered")}
                  onRelease={(request) => updateStatus(request, "open")}
                />
              ) : (
                <RequestsPage
                  requests={filteredRequests}
                  total={requests.length}
                  stats={stats}
                  loading={loading}
                  error={requestError}
                  search={search}
                  onSearch={setSearch}
                  filter={filter}
                  onFilter={setFilter}
                  categoryFilter={categoryFilter}
                  onCategoryFilter={setCategoryFilter}
                  userId={user.id}
                  busyId={busyId}
                  onRefresh={loadRequests}
                  onCreate={() => setCreateOpen(true)}
                  onClaim={(request) => updateStatus(request, "claimed")}
                  onDeliver={(request) => updateStatus(request, "delivered")}
                  onRelease={(request) => updateStatus(request, "open")}
                />
              )}
              <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-[#e7e9e2] pt-5 text-xs text-[#68766b]">
                <span>© 2026 Blanket Run</span>
                <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5" /> Community care, handled securely</span>
              </footer>
            </motion.div>
          </main>
        </div>
      </div>

      <CreateRequestDialog
        open={createOpen}
        onOpenChange={(open) => {
          setCreateOpen(open);
          if (!open) setFormError(null);
        }}
        submitting={submitting}
        error={formError}
        onSubmit={handleCreateRequest}
      />
    </div>
  );
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-[#234b3a] text-white">
        <Snowflake className="h-[19px] w-[19px]" />
      </div>
      {!compact && (
        <div className="min-w-0">
          <p className="text-[15px] font-bold tracking-[-.045em] text-[#263b2f]">Blanket Run</p>
          <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-[.1em] text-[#68766b]">Warmth, delivered together</p>
        </div>
      )}
    </div>
  );
}

function Navigation({ activeView, onNavigate, id }: { activeView: View; onNavigate: (view: View) => void; id: string }) {
  const items: { view: View; label: string; icon: ReactNode }[] = [
    { view: "overview", label: "Overview", icon: <LayoutDashboard className="h-4 w-4" /> },
    { view: "requests", label: "Requests", icon: <PackageCheck className="h-4 w-4" /> },
  ];
  return (
    <nav aria-label="Main navigation" className="mt-3 space-y-1">
      {items.map((item) => (
        <button
          key={item.view}
          type="button"
          aria-current={activeView === item.view ? "page" : undefined}
          onClick={() => onNavigate(item.view)}
          className={`relative flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#527d61] ${
            activeView === item.view ? "text-[#234b3a]" : "text-[#7a877d] hover:bg-[#f0f3ee] hover:text-[#34483a]"
          }`}
        >
          {activeView === item.view && (
            <motion.span
              layoutId={`active-navigation-${id}`}
              className="absolute inset-0 rounded-xl bg-[#e8efe7]"
              transition={{ type: "spring", stiffness: 420, damping: 34 }}
            />
          )}
          <span className="relative z-[1]">{item.icon}</span>
          <span className="relative z-[1]">{item.label}</span>
        </button>
      ))}
    </nav>
  );
}

function Overview({
  requests,
  stats,
  loading,
  error,
  userId,
  busyId,
  onRefresh,
  onNavigate,
  onCreate,
  onClaim,
  onDeliver,
  onRelease,
}: {
  requests: RequestRow[];
  stats: { total: number; open: number; claimed: number; delivered: number; deliveredItems: number };
  loading: boolean;
  error: string | null;
  userId: string;
  busyId: string | null;
  onRefresh: () => void;
  onNavigate: (view: View) => void;
  onCreate: () => void;
  onClaim: (request: RequestRow) => void;
  onDeliver: (request: RequestRow) => void;
  onRelease: (request: RequestRow) => void;
}) {
  const metricCards = [
    { label: "Total requests", value: stats.total, detail: "Shared with the community", icon: <PackageCheck />, color: "forest" as const },
    { label: "Open requests", value: stats.open, detail: "Waiting for a helping hand", icon: <HandHeart />, color: "sage" as const },
    { label: "In progress", value: stats.claimed, detail: "Being handled by volunteers", icon: <Clock3 />, color: "amber" as const },
    { label: "Delivered", value: stats.delivered, detail: "Completed with care", icon: <CheckCircle2 />, color: "blue" as const },
  ];

  return (
    <>
      <section className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-[#66766b]">Community overview</p>
          <h2 className="type-page mt-1.5 font-semibold text-[#23372b]">
            Warmth, delivered together.
          </h2>
          <p className="mt-2 text-base leading-7 text-[#626d64]">
            See what neighbours need nearby, or share a request.
          </p>
        </div>
        <Button className="shrink-0" onClick={onCreate}>
          <Plus /> New request
        </Button>
      </section>

      <motion.section
        variants={requestGridVariants}
        initial="hidden"
        animate="visible"
        aria-label="Community request statistics"
        className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        {metricCards.map((metric) => (
          <motion.div key={metric.label} variants={cardVariants} whileHover={{ y: -2 }} transition={{ duration: 0.18 }}>
            <MetricCard {...metric} />
          </motion.div>
        ))}
      </motion.section>

      <section className="mt-8 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-[#66766b]">Community board</p>
              <h2 className="type-page mt-1 font-semibold text-[#263b2f]">Recent requests</h2>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon-sm" aria-label="Refresh requests" title="Refresh requests" disabled={loading} onClick={onRefresh}>
                <RefreshCw className={loading ? "animate-spin" : ""} />
              </Button>
              <Button variant="outline" size="sm" onClick={() => onNavigate("requests")}>
                View all <ArrowUpRight />
              </Button>
            </div>
          </div>
          {error ? (
            <ErrorState message={error} onRetry={onRefresh} />
          ) : loading && requests.length === 0 ? (
            <RequestSkeleton />
          ) : requests.length === 0 ? (
            <EmptyState onCreate={onCreate} />
          ) : (
            <motion.div variants={requestGridVariants} initial="hidden" animate="visible" className="grid gap-3 md:grid-cols-2">
              {requests.slice(0, 4).map((request) => (
                <RequestCard
                  key={request.id}
                  request={request}
                  userId={userId}
                  busy={busyId === request.id}
                  onClaim={() => onClaim(request)}
                  onDeliver={() => onDeliver(request)}
                  onRelease={() => onRelease(request)}
                />
              ))}
            </motion.div>
          )}
        </div>

        <aside className="space-y-4">
          <Card className="border-[#e5e9e2] bg-white p-5 shadow-card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-[#66766b]">Community impact</p>
                <h3 className="mt-1 text-lg font-semibold text-[#304339]">Care in motion</h3>
              </div>
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#edf3eb] text-[#42684a]"><HeartHandshake className="h-[18px] w-[18px]" /></span>
            </div>
            <div className="mt-5 flex items-end gap-2">
              <span className="text-4xl font-semibold leading-none tracking-[-.06em] text-[#234b3a]">{stats.deliveredItems}</span>
              <span className="pb-0.5 text-sm text-[#68766b]">items delivered</span>
            </div>
            <p className="mt-2 text-sm leading-6 text-[#68766b]">
              Based on {stats.delivered} {stats.delivered === 1 ? "completed request" : "completed requests"} in this community.
            </p>
            <div className="mt-5 border-t border-[#edf0eb] pt-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#7d897f]">Still need a volunteer</span>
                <span className="font-semibold text-[#395441]">{stats.open}</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#eef1eb]">
                <div
                  className="h-full rounded-full bg-[#6f9472] transition-[width] duration-300"
                  style={{ width: `${stats.total ? (stats.delivered / stats.total) * 100 : 0}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-[#68766b]">Progress reflects requests marked delivered.</p>
            </div>
          </Card>
          <div className="rounded-2xl border border-[#e5e9e2] bg-[#f0f4ee] p-4">
            <div className="flex gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-[#55755a]"><ShieldCheck className="h-4 w-4" /></span>
              <div>
                <p className="text-sm font-semibold text-[#3d5943]">Keep neighbours safe</p>
                <p className="mt-1 text-sm leading-6 text-[#68766b]">Share a neighbourhood, not an exact home address or personal phone number.</p>
              </div>
            </div>
          </div>
        </aside>
      </section>
    </>
  );
}

function RequestsPage({
  requests,
  total,
  stats,
  loading,
  error,
  search,
  onSearch,
  filter,
  onFilter,
  categoryFilter,
  onCategoryFilter,
  userId,
  busyId,
  onRefresh,
  onCreate,
  onClaim,
  onDeliver,
  onRelease,
}: {
  requests: RequestRow[];
  total: number;
  stats: { total: number; open: number; claimed: number; delivered: number };
  loading: boolean;
  error: string | null;
  search: string;
  onSearch: (value: string) => void;
  filter: StatusFilter;
  onFilter: (value: StatusFilter) => void;
  categoryFilter: Category | "all";
  onCategoryFilter: (value: Category | "all") => void;
  userId: string;
  busyId: string | null;
  onRefresh: () => void;
  onCreate: () => void;
  onClaim: (request: RequestRow) => void;
  onDeliver: (request: RequestRow) => void;
  onRelease: (request: RequestRow) => void;
}) {
  return (
    <>
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.14em] text-[#66766b]">A LITTLE HELP GOES A LONG WAY</p>
          <h2 className="type-page mt-2 font-semibold text-[#263b2f]">Requests from your community</h2>
          <p className="mt-2 text-base leading-7 text-[#626d64]">
            {total} {total === 1 ? "request" : "requests"} shared by your neighbours.
          </p>
        </div>
        <Button onClick={onCreate}><Plus /> New request</Button>
      </section>

      <section aria-label="Request filters" className="mt-6 rounded-2xl border border-[#e5e9e2] bg-white p-4 shadow-card sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <label className="relative block w-full lg:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#96a097]" />
            <Input
              value={search}
              onChange={(event) => onSearch(event.target.value)}
              placeholder="Search title, neighbourhood…"
              aria-label="Search requests"
              className="h-10 rounded-xl border-[#e5e9e2] bg-[#fbfcfa] pl-9 text-sm"
            />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="category-filter" className="sr-only">Filter by category</label>
            <select
              id="category-filter"
              value={categoryFilter}
              onChange={(event) => onCategoryFilter(event.target.value as Category | "all")}
              className="h-10 min-w-40 rounded-xl border border-[#e2e7df] bg-white px-3 text-sm font-medium text-[#536257] outline-none transition-[border-color,box-shadow] focus-visible:border-[#527d61] focus-visible:ring-2 focus-visible:ring-[#527d61]/30 focus-visible:shadow-focus"
            >
              <option value="all">All categories</option>
              {categories.map((category) => (
                <option key={category.value} value={category.value}>{category.label}</option>
              ))}
            </select>
            <Button variant="ghost" size="icon" aria-label="Refresh requests" title="Refresh requests" onClick={onRefresh} disabled={loading}>
              <RefreshCw className={loading ? "animate-spin" : ""} />
            </Button>
          </div>
        </div>
        <div className="mt-4 flex gap-1 overflow-x-auto border-t border-[#edf0eb] pt-3" role="group" aria-label="Filter by request status">
          {statusFilters.map((status) => {
            const count = status.value === "all" ? stats.total : stats[status.value];
            const selected = filter === status.value;
            return (
              <button
                key={status.value}
                type="button"
                aria-pressed={selected}
                onClick={() => onFilter(status.value)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#527d61] ${
                  selected ? "bg-[#eaf0e8] text-[#2e5338]" : "text-[#7f8a80] hover:bg-[#f5f6f2] hover:text-[#46584b]"
                }`}
              >
                {status.label}<span className={selected ? "text-[#55775b]" : "text-[#a0a9a0]"}>{count}</span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="mt-5 flex items-center justify-between">
        <p className="text-sm font-medium text-[#68766b]">
          Showing {requests.length} {requests.length === 1 ? "request" : "requests"}
        </p>
        <p className="hidden text-xs text-[#68766b] sm:block">Updated from the live community board</p>
      </div>

      <section aria-live="polite" className="mt-3">
        {error ? (
          <ErrorState message={error} onRetry={onRefresh} />
        ) : loading && requests.length === 0 ? (
          <RequestSkeleton />
        ) : requests.length === 0 ? (
          <EmptyState onCreate={onCreate} filtered={total > 0} />
        ) : (
          <motion.div
            variants={requestGridVariants}
            initial="hidden"
            animate="visible"
            className="grid gap-3 md:grid-cols-2 xl:grid-cols-3"
          >
            {requests.map((request) => (
              <RequestCard
                key={request.id}
                request={request}
                userId={userId}
                busy={busyId === request.id}
                onClaim={() => onClaim(request)}
                onDeliver={() => onDeliver(request)}
                onRelease={() => onRelease(request)}
              />
            ))}
          </motion.div>
        )}
      </section>
    </>
  );
}

function MetricCard({
  label,
  value,
  detail,
  icon,
  color,
}: {
  label: string;
  value: number;
  detail: string;
  icon: ReactNode;
  color: "forest" | "sage" | "amber" | "blue";
}) {
  const colors = {
    forest: "bg-[#eaf0e8] text-[#315d45]",
    sage: "bg-[#eff4ed] text-[#668068]",
    amber: "bg-[#faf1df] text-[#a2782e]",
    blue: "bg-[#edf1f3] text-[#58717b]",
  };
  return (
    <Card className="border-[#e5e9e2] bg-white p-4 shadow-card transition-[box-shadow,border-color] hover:border-[#cbd8cc] hover:shadow-card-hover sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-[#66766b]">{label}</p>
          <p className="mt-2 text-[clamp(2rem,4vw,2.5rem)] font-semibold leading-none tracking-[-.06em] text-[#263b2f]">{value}</p>
        </div>
        <span className={`grid h-9 w-9 place-items-center rounded-xl ${colors[color]}`}>{icon}</span>
      </div>
      <p className="mt-3 text-xs text-[#68766b]">{detail}</p>
    </Card>
  );
}

function RequestCard({
  request,
  userId,
  busy,
  onClaim,
  onDeliver,
  onRelease,
}: {
  request: RequestRow;
  userId: string;
  busy: boolean;
  onClaim: () => void;
  onDeliver: () => void;
  onRelease: () => void;
}) {
  const claimedByMe = request.claimed_by === userId;
  const statusLabel = request.status === "open" ? "Open" : request.status === "claimed" ? "In progress" : "Delivered";
  const icon = request.category === "food"
    ? <UtensilsCrossed className="h-[18px] w-[18px]" />
    : request.category === "clothing"
      ? <Shirt className="h-[18px] w-[18px]" />
      : request.category === "other"
        ? <HeartHandshake className="h-[18px] w-[18px]" />
        : <Snowflake className="h-[18px] w-[18px]" />;

  return (
    <motion.article variants={cardVariants} whileHover={{ y: -2 }} transition={{ duration: 0.16 }} className="h-full">
      <Card className="h-full border-[#e5e9e2] bg-white p-4 shadow-card transition-[box-shadow,border-color] hover:border-[#cbd8cc] hover:shadow-card-hover sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#edf3eb] text-[#42684a]">{icon}</span>
          <div className="flex flex-wrap justify-end gap-1.5">
            <StatusBadge status={request.status}>{statusLabel}</StatusBadge>
            {request.urgency === "urgent" && <Badge variant="outline" className="border-[#ecd9ad] bg-[#fbf4e5] text-[#90691e]">Urgent</Badge>}
          </div>
        </div>
        <div className="mt-4">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold leading-6 tracking-[-.02em] text-[#2b4034]">{request.item}</h3>
          </div>
          <p className="mt-1 text-xs font-medium text-[#68766b]">{categoryLabel(request.category)}</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-[#68766b]">
            <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-[#8da18f]" />{request.area}</span>
            <span>{request.quantity} {request.quantity === 1 ? "item" : "items"}</span>
            <span>{formatDate(request.created_at)}</span>
          </div>
          {request.note && <p className="mt-3 line-clamp-3 text-sm leading-6 text-[#626d64]">{request.note}</p>}
        </div>
        <div className="mt-4 border-t border-[#edf0eb] pt-3">
          {request.status === "open" ? (
            <Button className="w-full" size="sm" onClick={onClaim} disabled={busy}>
              {busy ? <LoaderCircle className="animate-spin" /> : <HandHeart />} I can help
            </Button>
          ) : request.status === "claimed" && (claimedByMe || request.owner_id === userId) ? (
            <div className="grid grid-cols-2 gap-2">
              {claimedByMe ? (
                <Button size="sm" onClick={onDeliver} disabled={busy}>
                  {busy ? <LoaderCircle className="animate-spin" /> : <Check />} Mark delivered
                </Button>
              ) : (
                <span className="col-span-2 flex items-center text-sm text-[#68766b]">A volunteer is helping</span>
              )}
              <Button
                size="sm"
                variant="outline"
                className={claimedByMe ? "" : "col-span-2"}
                onClick={onRelease}
                disabled={busy}
              >
                {request.owner_id === userId && !claimedByMe ? "Clear claim" : "Release"}
              </Button>
            </div>
          ) : request.status === "claimed" ? (
            <div className="flex items-center gap-2 text-sm font-medium text-[#997332]"><Clock3 className="h-4 w-4" /> A volunteer is helping</div>
          ) : (
            <div className="flex items-center gap-2 text-sm font-medium text-[#4c654f]"><CheckCircle2 className="h-4 w-4" /> Delivered with care</div>
          )}
        </div>
      </Card>
    </motion.article>
  );
}

function StatusBadge({ status, children }: { status: RequestStatus; children: ReactNode }) {
  const style = status === "open"
    ? "border-[#dce9dc] bg-[#edf4ec] text-[#456b4b]"
    : status === "claimed"
      ? "border-[#ecdfc3] bg-[#fbf5e9] text-[#96712e]"
      : "border-[#dce5df] bg-[#eff4f1] text-[#547261]";
  return <Badge variant="outline" className={style}>{children}</Badge>;
}

function RequestSkeleton() {
  return (
    <div className="grid gap-3 md:grid-cols-2" aria-label="Loading requests" aria-busy="true">
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="animate-pulse rounded-2xl border border-[#e5e9e2] bg-white p-5">
          <div className="flex justify-between"><div className="h-10 w-10 rounded-xl bg-[#edf1eb]" /><div className="h-5 w-20 rounded-full bg-[#f0f2ed]" /></div>
          <div className="mt-5 h-4 w-2/3 rounded bg-[#edf1eb]" />
          <div className="mt-3 h-3 w-1/2 rounded bg-[#f1f3ef]" />
          <div className="mt-7 h-8 rounded-lg bg-[#f1f3ef]" />
        </div>
      ))}
    </div>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="rounded-2xl border border-[#efd9d5] bg-[#fff9f7] px-5 py-8 text-center">
      <span className="mx-auto grid h-10 w-10 place-items-center rounded-xl bg-[#fbece8] text-[#a15343]"><AlertCircle className="h-5 w-5" /></span>
      <h3 className="mt-3 text-base font-semibold text-[#68443e]">Couldn’t load requests</h3>
      <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-[#805a52]">{message}</p>
      <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}><RefreshCw /> Try again</Button>
    </div>
  );
}

function EmptyState({ onCreate, filtered = false }: { onCreate: () => void; filtered?: boolean }) {
  return (
    <div className="rounded-2xl border border-dashed border-[#dfe5dc] bg-white/70 px-6 py-12 text-center">
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#edf3eb] text-[#54775e]"><PackageCheck className="h-5 w-5" /></span>
      <h3 className="mt-4 text-base font-semibold text-[#33483a]">{filtered ? "No requests match these filters" : "Start the community board"}</h3>
      <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-[#68766b]">
        {filtered ? "Try a different search or filter, or share a new request." : "Be the first to share a need. Neighbours can offer help and follow through."}
      </p>
      <Button size="sm" className="mt-4" onClick={onCreate}><Plus /> Create a request</Button>
    </div>
  );
}

function CreateRequestDialog({
  open,
  onOpenChange,
  submitting,
  error,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  submitting: boolean;
  error: string | null;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-lg overflow-y-auto rounded-2xl border-[#e5e9e2] bg-[#fffefa] p-0 shadow-dialog sm:max-w-lg">
        <DialogHeader className="border-b border-[#edf0eb] px-5 py-5 sm:px-6">
          <div className="flex items-start gap-3 pr-7">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#eaf0e8] text-[#315d45]"><HandHeart className="h-5 w-5" /></span>
            <div>
              <DialogTitle className="text-lg font-semibold tracking-[-.025em] text-[#293d31]">Share a community request</DialogTitle>
              <DialogDescription className="mt-1 text-sm leading-6 text-[#66746a]">
                Add the details a neighbour needs to offer the right kind of help.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4 px-5 py-5 sm:px-6">
          <Field label="Request title">
            <Input name="title" placeholder="e.g. Warm blankets for two" maxLength={100} required autoFocus className="h-10 rounded-xl border-[#e1e6de] bg-white" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category">
              <select name="category" defaultValue="winter" className="h-10 w-full rounded-xl border border-[#e1e6de] bg-white px-3 text-sm text-[#36483b] outline-none transition-[border-color,box-shadow] focus-visible:border-[#527d61] focus-visible:ring-2 focus-visible:ring-[#527d61]/30 focus-visible:shadow-focus">
                {categories.map((category) => <option key={category.value} value={category.value}>{category.label}</option>)}
              </select>
            </Field>
            <Field label="Quantity">
              <Input name="quantity" type="number" min={1} max={100} defaultValue={1} required className="h-10 rounded-xl border-[#e1e6de] bg-white" />
            </Field>
          </div>
          <Field label="Neighbourhood">
            <Input name="area" placeholder="Neighbourhood or nearby landmark" maxLength={90} required className="h-10 rounded-xl border-[#e1e6de] bg-white" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Urgency">
              <select name="urgency" defaultValue="normal" className="h-10 w-full rounded-xl border border-[#e1e6de] bg-white px-3 text-sm text-[#36483b] outline-none transition-[border-color,box-shadow] focus-visible:border-[#527d61] focus-visible:ring-2 focus-visible:ring-[#527d61]/30 focus-visible:shadow-focus">
                <option value="low">Flexible</option>
                <option value="normal">Normal</option>
                <option value="urgent">Urgent</option>
              </select>
            </Field>
            <p className="self-end pb-2 text-xs leading-5 text-[#68766b]">Urgent requests should need help soon.</p>
          </div>
          <Field label="Description" optional>
            <Textarea name="note" placeholder="Share useful details for a volunteer. Please don’t include exact addresses or phone numbers." maxLength={260} rows={3} className="min-h-24 resize-y rounded-xl border-[#e1e6de] bg-white" />
          </Field>
          {error && <p role="alert" className="rounded-lg bg-[#fff1ed] px-3 py-2.5 text-sm leading-6 text-[#8e493b]">{error}</p>}
          <div className="flex items-start gap-2 rounded-xl bg-[#f3f6f1] p-3 text-sm leading-6 text-[#536257]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#65806a]" />
            Your request is visible to signed-in community members. Share only neighbourhood-level location details.
          </div>
          <DialogFooter className="-mx-5 -mb-5 flex-row justify-end border-t border-[#edf0eb] bg-transparent px-5 py-4 sm:-mx-6 sm:-mb-5 sm:px-6">
            <DialogClose render={<Button type="button" variant="outline" disabled={submitting} />}>Cancel</DialogClose>
            <Button type="submit" disabled={submitting}>
              {submitting ? <LoaderCircle className="animate-spin" /> : <Plus />}
              {submitting ? "Publishing…" : "Publish request"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, optional = false, dark = false, children }: { label: string; optional?: boolean; dark?: boolean; children: ReactNode }) {
  return (
    <label className={`block space-y-1.5 text-sm font-semibold ${dark ? "text-neutral-300" : "text-[#536257]"}`}>
      <span>{label}{optional && <span className={`ml-1 font-normal ${dark ? "text-neutral-500" : "text-[#68766b]"}`}>Optional</span>}</span>
      {children}
    </label>
  );
}

function AuthScreen({
  authMode,
  setAuthMode,
  authBusy,
  onSubmit,
  intent,
}: {
  authMode: "signup" | "signin";
  setAuthMode: (mode: "signup" | "signin") => void;
  authBusy: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  intent: "request" | "volunteer" | null;
}) {
  return (
    <main className="grid min-h-screen items-center bg-[#FAFAF7] px-5 py-10 text-[#252925] sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(340px,440px)] lg:gap-16 lg:px-16">
      <section className="mx-auto w-full max-w-xl py-4 lg:py-0">
        <Link href="/" className="inline-flex items-center gap-2 rounded-lg text-sm font-semibold text-[#536257] transition hover:text-[#244C3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#527d61]">
          <Brand compact /> Blanket Run
        </Link>
        <div className="mt-10 sm:mt-16">
          <p className="text-xs font-semibold uppercase tracking-[.14em] text-[#66766b]">A community that shows up</p>
          <h1 className="type-section mt-3 max-w-lg font-semibold text-[#252925]">
            Warmth, delivered <span className="text-[#244C3A]">together.</span>
          </h1>
          <p className="mt-4 max-w-lg text-base leading-7 text-[#626d64]">
            {intent === "request"
              ? "Create an account or sign in to share what your household needs with the community."
              : intent === "volunteer"
                ? "Sign in or join the community to find an open request and offer a hand."
                : "Sign in or join the community to share a need or help a neighbour."}
          </p>
          <div className="mt-8 grid max-w-md gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#e4e9e2] bg-white p-4">
              <HandHeart className="size-5 text-[#42684a]" aria-hidden="true" />
              <p className="mt-3 text-base font-semibold text-[#405246]">Ask for help</p>
              <p className="mt-1 text-sm leading-6 text-[#68766b]">Share a winter need with your neighbourhood.</p>
            </div>
            <div className="rounded-2xl border border-[#e4e9e2] bg-white p-4">
              <PackageCheck className="size-5 text-[#42684a]" aria-hidden="true" />
              <p className="mt-3 text-base font-semibold text-[#405246]">Offer a hand</p>
              <p className="mt-1 text-sm leading-6 text-[#68766b]">Volunteer, deliver, and make a difference.</p>
            </div>
          </div>
        </div>
      </section>
      <section className="mx-auto flex w-full max-w-[480px] items-center py-5 sm:py-0">
        <Card className="w-full border-[#e4e9e2] bg-white shadow-card">
          <CardContent className="px-5 pb-6 pt-6 sm:px-6 sm:pt-7">
            <Link href="/" className="mb-4 inline-flex h-10 w-fit items-center gap-1 rounded-lg px-3 text-sm font-medium text-[#68766b] transition-colors hover:bg-[#f1f4ef] hover:text-[#244C3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#527d61]">
              <ArrowLeft className="size-3.5" /> Back to home
            </Link>
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#E8EFE9] text-[#315d45]"><Snowflake className="h-5 w-5" /></span>
            <h2 className="mt-5 text-xl font-semibold tracking-[-.025em] text-[#2e4134]">
              {authMode === "signup" ? "Join the community" : "Welcome back"}
            </h2>
            <p className="mt-1 text-sm leading-6 text-[#68766b]">
              {authMode === "signup" ? "Create an account to ask or offer help." : "Sign in to see what your neighbours need."}
            </p>
            <form onSubmit={onSubmit} className="mt-6 space-y-4">
              <Field label="Email address">
                <Input name="email" type="email" autoComplete="email" placeholder="you@example.com" required className="h-11 rounded-lg border-[#dfe5dd] bg-[#fbfcfa] text-[#252925] placeholder:text-[#9ca69e]" />
              </Field>
              <Field label="Password">
                <Input name="password" type="password" autoComplete={authMode === "signup" ? "new-password" : "current-password"} placeholder="At least 8 characters" minLength={8} required className="h-11 rounded-lg border-[#dfe5dd] bg-[#fbfcfa] text-[#252925] placeholder:text-[#9ca69e]" />
              </Field>
              <Button className="mt-1 w-full" size="lg" disabled={authBusy} type="submit">
                {authBusy && <LoaderCircle className="animate-spin" />}
                {authMode === "signup" ? "Create your account" : "Sign in"}
              </Button>
            </form>
            <p className="mt-5 text-center text-sm text-[#68766b]">
              {authMode === "signup" ? "Already part of the community?" : "New to Blanket Run?"}{" "}
              <button
                type="button"
                className="font-semibold text-[#315d45] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#527d61]"
                onClick={() => setAuthMode(authMode === "signup" ? "signin" : "signup")}
              >
                {authMode === "signup" ? "Sign in" : "Create an account"}
              </button>
            </p>
            <div className="mt-6 flex items-center justify-center gap-2 border-t border-[#edf0eb] pt-5 text-xs text-[#68766b]">
              <ShieldCheck className="h-3.5 w-3.5" /> Your account is securely managed by AWS.
            </div>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
