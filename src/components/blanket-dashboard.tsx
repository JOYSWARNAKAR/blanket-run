"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  Check,
  CheckCircle2,
  Clock3,
  HandHeart,
  HeartHandshake,
  LoaderCircle,
  LogOut,
  MapPin,
  PackageCheck,
  Plus,
  RefreshCw,
  ShieldCheck,
  Snowflake,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { backend } from "@/lib/backend";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type RequestStatus = "open" | "claimed" | "delivered";
type Urgency = "low" | "normal" | "urgent";
type RequestRow = {
  id: string;
  item: string;
  area: string;
  quantity: number;
  urgency: Urgency;
  note: string | null;
  status: RequestStatus;
  claimed_by: string | null;
  created_at: string;
};
type CurrentUser = { id: string; email: string };
type Filter = "all" | RequestStatus;

const filters: { label: string; value: Filter }[] = [
  { label: "All requests", value: "all" },
  { label: "Needs help", value: "open" },
  { label: "Claimed", value: "claimed" },
  { label: "Delivered", value: "delivered" },
];

const itemOptions = ["Blankets", "Warm clothes", "Hot meals", "Winter kits", "Other essentials"];

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recently posted";
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(date);
}

export function BlanketDashboard() {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [authMode, setAuthMode] = useState<"signup" | "signin">("signup");
  const [ready, setReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await backend()
        .from("donation_requests")
        .select("id,item,area,quantity,urgency,note,status,claimed_by,created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      setRequests((data ?? []) as RequestRow[]);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not load requests.";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    async function initialise() {
      try {
        const { data, error } = await backend().auth.getSession();
        if (error) throw error;
        if (!alive) return;
        const sessionUser = data.session?.user;
        if (sessionUser) {
          setUser({ id: sessionUser.id, email: sessionUser.email ?? "Volunteer" });
          await loadRequests();
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : "Could not connect to AWS Amplify.";
        toast.error(message);
      } finally {
        if (alive) setReady(true);
      }
    }
    initialise();
    return () => { alive = false; };
  }, [loadRequests]);

  const stats = useMemo(() => ({
    total: requests.length,
    open: requests.filter((request) => request.status === "open").length,
    claimed: requests.filter((request) => request.status === "claimed").length,
    delivered: requests.filter((request) => request.status === "delivered").length,
  }), [requests]);

  const visibleRequests = useMemo(
    () => filter === "all" ? requests : requests.filter((request) => request.status === filter),
    [filter, requests]
  );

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
      const message = error instanceof Error ? error.message : "Authentication failed.";
      toast.error(message);
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSignOut() {
    try {
      await backend().auth.signOut();
      window.location.reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not sign out.");
    }
  }

  async function handleCreateRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const currentForm = event.currentTarget;
    const form = new FormData(currentForm);
    const payload = {
      item: String(form.get("item") ?? "Blankets"),
      area: String(form.get("area") ?? "").trim(),
      quantity: Number(form.get("quantity") ?? 1),
      urgency: String(form.get("urgency") ?? "normal") as Urgency,
      note: String(form.get("note") ?? "").trim() || null,
    };
    if (!payload.area || !Number.isInteger(payload.quantity) || payload.quantity < 1 || payload.quantity > 100) {
      toast.error("Enter a neighbourhood and a quantity between 1 and 100.");
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await backend().from("donation_requests").insert(payload);
      if (error) throw error;
      currentForm.reset();
      toast.success("Your request is now on the community board.");
      await loadRequests();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not post this request.");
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
      toast.success(nextStatus === "claimed" ? "You claimed this request." : nextStatus === "delivered" ? "Marked as delivered. Thank you!" : "Request released back to the board.");
      await loadRequests();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update this request.");
    } finally {
      setBusyId(null);
    }
  }

  if (!ready) {
    return (
      <main className="grid min-h-screen place-items-center px-5">
        <div className="flex items-center gap-3 rounded-2xl border border-[#e5e9e2] bg-white px-5 py-4 text-sm text-[#65736a] shadow-sm">
          <LoaderCircle className="h-4 w-4 animate-spin" /> Connecting to Blanket Run...
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="mx-auto grid min-h-screen max-w-6xl items-center gap-12 px-5 py-12 lg:grid-cols-[1.1fr_.9fr] lg:px-10">
        <section className="max-w-xl">
          <Brand />
          <div className="mt-14 inline-flex items-center gap-2 rounded-full border border-[#dce9dc] bg-white/80 px-3 py-1.5 text-xs font-semibold text-[#54735d] shadow-sm">
            <Snowflake className="h-3.5 w-3.5" /> A little warmth goes a long way
          </div>
          <h1 className="mt-6 text-5xl font-semibold leading-[1.08] tracking-[-.055em] text-[#20372b] sm:text-6xl">
            Make winter <span className="font-serif font-normal italic text-[#77947d]">warmer.</span>
          </h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-[#6d7a70]">
            A neighbourhood board that connects people who need winter essentials with volunteers ready to bring a little comfort.
          </p>
          <div className="mt-10 grid max-w-md grid-cols-2 gap-3">
            <Feature icon={<HandHeart className="h-5 w-5" />} title="Ask for help" text="Post a need in your area." />
            <Feature icon={<PackageCheck className="h-5 w-5" />} title="Follow through" text="Claim it, deliver it, done." />
          </div>
        </section>
        <Card className="mx-auto w-full max-w-md border-[#e5e9e2] bg-white/95 p-1">
          <CardHeader className="px-6 pt-7">
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#eaf2e9] text-[#315e48]"><HeartHandshake className="h-5 w-5" /></div>
            <CardTitle className="text-2xl">{authMode === "signup" ? "Join the community" : "Welcome back"}</CardTitle>
            <CardDescription>{authMode === "signup" ? "Create an account to post a need or volunteer." : "Sign in to see what your neighbours need."}</CardDescription>
          </CardHeader>
          <CardContent className="px-6 pb-6">
            <form onSubmit={handleAuth} className="space-y-4">
              <label className="block space-y-1.5 text-sm font-medium text-[#3d4e43]">Email address
                <Input name="email" type="email" autoComplete="email" placeholder="you@example.com" required />
              </label>
              <label className="block space-y-1.5 text-sm font-medium text-[#3d4e43]">Password
                <Input name="password" type="password" autoComplete={authMode === "signup" ? "new-password" : "current-password"} placeholder="At least 8 characters" minLength={8} required />
              </label>
              <Button className="w-full" size="lg" disabled={authBusy} type="submit">
                {authBusy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
                {authMode === "signup" ? "Create free account" : "Sign in"}
              </Button>
            </form>
            <p className="mt-5 text-center text-sm text-[#7b867e]">
              {authMode === "signup" ? "Already part of the community?" : "New around here?"}{" "}
              <button className="font-semibold text-[#315e48] hover:underline" onClick={() => setAuthMode(authMode === "signup" ? "signin" : "signup")}>
                {authMode === "signup" ? "Sign in" : "Create an account"}
              </button>
            </p>
            <div className="mt-6 flex items-center justify-center gap-2 border-t border-[#edf0eb] pt-5 text-[11px] text-[#9aa39b]">
              <ShieldCheck className="h-3.5 w-3.5" /> Your community account is securely managed by AWS.
            </div>
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-screen max-w-[1440px] px-4 py-5 sm:px-7 lg:px-10 lg:py-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e7ebe4] pb-5">
        <Brand />
        <div className="flex items-center gap-3">
          <div className="hidden text-right sm:block">
            <p className="text-xs font-semibold text-[#35483d]">Community volunteer</p>
            <p className="max-w-52 truncate text-[11px] text-[#8a958c]">{user.email}</p>
          </div>
          <div className="grid h-9 w-9 place-items-center rounded-full bg-[#e5eee4] text-xs font-bold text-[#315e48]">
            {user.email.slice(0, 1).toUpperCase()}
          </div>
          <Button variant="outline" size="sm" onClick={handleSignOut}><LogOut className="h-3.5 w-3.5" /> Sign out</Button>
        </div>
      </header>

      <section className="relative mt-7 overflow-hidden rounded-[28px] bg-[#203d32] px-6 py-8 text-white shadow-[0_18px_55px_rgba(27,57,43,.13)] sm:px-9 sm:py-10">
        <div className="pointer-events-none absolute -right-10 -top-24 h-72 w-72 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -right-2 -top-16 h-56 w-56 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute bottom-[-95px] right-[20%] h-52 w-52 rounded-full bg-[#9bb59a]/10 blur-3xl" />
        <div className="relative max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-semibold tracking-wide text-[#d5e3d5]">
            <Snowflake className="h-3.5 w-3.5" /> WINTER RELIEF · COMMUNITY BOARD
          </div>
          <h1 className="mt-5 text-4xl font-semibold tracking-[-.045em] sm:text-5xl">Small acts. <span className="font-serif font-normal italic text-[#b8d0b5]">Warmer days.</span></h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-[#c6d4ca] sm:text-base">Every request is a chance to help a neighbour feel a little safer and warmer this winter.</p>
          <div className="mt-6 flex flex-wrap items-center gap-3 text-xs text-[#d2dfd3]">
            <span className="inline-flex items-center gap-1.5"><Users className="h-4 w-4" /> Neighbour-powered</span>
            <span className="h-1 w-1 rounded-full bg-white/40" />
            <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4" /> Verified community accounts</span>
          </div>
        </div>
        <div className="absolute bottom-7 right-8 hidden rotate-[-8deg] rounded-2xl border border-white/10 bg-white/10 p-4 text-[#dce8dc] backdrop-blur-sm xl:block">
          <HeartHandshake className="h-12 w-12 stroke-[1.2]" />
        </div>
      </section>

      <section className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total requests" value={stats.total} detail="Across the community" icon={<Users className="h-4 w-4" />} trend="all" />
        <StatCard label="Needs help" value={stats.open} detail="Waiting for a volunteer" icon={<HandHeart className="h-4 w-4" />} trend="open" />
        <StatCard label="In progress" value={stats.claimed} detail="Someone is on the way" icon={<Clock3 className="h-4 w-4" />} trend="claimed" />
        <StatCard label="Delivered" value={stats.delivered} detail="Warmth made it there" icon={<CheckCircle2 className="h-4 w-4" />} trend="delivered" />
      </section>

      <section className="mt-8 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_350px]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[.16em] text-[#8a998d]">THE NEIGHBOURHOOD BOARD</p>
              <h2 className="mt-1 text-2xl font-semibold tracking-[-.035em] text-[#263b2f]">Requests near you</h2>
              <p className="mt-1 text-sm text-[#869188]">Pick one small thing you can do today.</p>
            </div>
            <Button variant="outline" size="sm" onClick={loadRequests} disabled={loading}>
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
            </Button>
          </div>

          <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label="Filter requests">
            {filters.map((item) => (
              <button key={item.value} role="tab" aria-selected={filter === item.value} onClick={() => setFilter(item.value)}
                className={`rounded-full px-3.5 py-2 text-xs font-semibold transition ${filter === item.value ? "bg-[#244c40] text-white shadow-sm" : "border border-[#e2e8df] bg-white text-[#718076] hover:bg-[#f0f4ee]"}`}>
                {item.label}
                {item.value === "open" ? <span className="ml-1.5 opacity-70">{stats.open}</span> : null}
              </button>
            ))}
          </div>

          {loading && requests.length === 0 ? (
            <div className="mt-5 grid min-h-52 place-items-center rounded-2xl border border-dashed border-[#dbe4d9] text-sm text-[#8a968c]"><LoaderCircle className="mb-2 h-5 w-5 animate-spin" /> Loading community requests...</div>
          ) : visibleRequests.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-[#dbe4d9] bg-white/70 px-6 py-12 text-center">
              <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#edf3eb] text-[#54775e]"><PackageCheck className="h-5 w-5" /></div>
              <h3 className="mt-4 font-semibold text-[#33483a]">Nothing here just yet</h3>
              <p className="mx-auto mt-1 max-w-xs text-sm leading-6 text-[#879289]">Be the first to post a winter need, or check another filter.</p>
            </div>
          ) : (
            <div className="mt-5 grid gap-3 md:grid-cols-2">
              {visibleRequests.map((request) => (
                <RequestCard key={request.id} request={request} userId={user.id} busy={busyId === request.id}
                  onClaim={() => updateStatus(request, "claimed")}
                  onDeliver={() => updateStatus(request, "delivered")}
                  onRelease={() => updateStatus(request, "open")} />
              ))}
            </div>
          )}
        </div>

        <aside className="space-y-4 xl:sticky xl:top-5">
          <Card className="overflow-hidden">
            <div className="bg-[#eaf1e8] px-5 py-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#708975]">ADD TO THE BOARD</p>
                  <h3 className="mt-1 text-lg font-semibold tracking-[-.02em] text-[#294334]">Post a winter need</h3>
                </div>
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-white/80 text-[#477257]"><Plus className="h-5 w-5" /></div>
              </div>
            </div>
            <CardContent className="pt-5">
              <form onSubmit={handleCreateRequest} className="space-y-3.5">
                <label className="block space-y-1.5 text-xs font-semibold text-[#526257]">What is needed?
                  <select name="item" className="h-11 w-full rounded-xl border border-[#dfe5dd] bg-white px-3.5 text-sm font-normal text-[#26392f] outline-none focus:border-[#719883] focus:ring-4 focus:ring-[#dcebe1]">
                    {itemOptions.map((option) => <option key={option}>{option}</option>)}
                  </select>
                </label>
                <label className="block space-y-1.5 text-xs font-semibold text-[#526257]">Neighbourhood
                  <Input name="area" placeholder="e.g. Jadavpur, Kolkata" maxLength={90} required />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1.5 text-xs font-semibold text-[#526257]">Quantity
                    <Input name="quantity" type="number" min={1} max={100} defaultValue={2} required />
                  </label>
                  <label className="block space-y-1.5 text-xs font-semibold text-[#526257]">Urgency
                    <select name="urgency" className="h-11 w-full rounded-xl border border-[#dfe5dd] bg-white px-3 text-sm font-normal text-[#26392f] outline-none focus:border-[#719883] focus:ring-4 focus:ring-[#dcebe1]">
                      <option value="normal">Normal</option><option value="urgent">Urgent</option><option value="low">Low</option>
                    </select>
                  </label>
                </div>
                <label className="block space-y-1.5 text-xs font-semibold text-[#526257]">A little more context <span className="font-normal text-[#9ba59d]">(optional)</span>
                  <Textarea name="note" placeholder="Anything a volunteer should know? Avoid exact home addresses." maxLength={260} />
                </label>
                <Button className="w-full" type="submit" disabled={submitting}>
                  {submitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  Publish request
                </Button>
              </form>
              <p className="mt-3 flex items-start gap-2 text-[11px] leading-5 text-[#929d94]"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Keep personal phone numbers and exact addresses out of public requests.</p>
            </CardContent>
          </Card>
          <div className="rounded-2xl border border-[#e3e9e0] bg-[#f0f4ed] p-4">
            <div className="flex gap-3">
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-[#638168]"><HeartHandshake className="h-4 w-4" /></div>
              <div><p className="text-sm font-semibold text-[#3b5944]">One small act matters.</p><p className="mt-1 text-xs leading-5 text-[#778779]">Claim a request only when you can follow through. A neighbour is counting on it.</p></div>
            </div>
          </div>
        </aside>
      </section>
      <footer className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-[#e7ebe4] py-5 text-[11px] text-[#9aa49b]">
        <span>© 2026 Blanket Run · Made for warmer neighbourhoods.</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-[#6c9c78]" /> Connected to AWS Amplify</span>
      </footer>
    </main>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="grid h-10 w-10 place-items-center rounded-[14px] bg-[#244c40] text-white shadow-sm"><Snowflake className="h-5 w-5" /></div>
      <div><p className="text-[15px] font-bold tracking-[-.035em] text-[#263b2f]">blanket run<span className="text-[#89a18c]">.</span></p><p className="text-[9px] font-semibold uppercase tracking-[.16em] text-[#93a095]">a warmer kind of network</p></div>
    </div>
  );
}

function Feature({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return <div className="rounded-2xl border border-[#e3e9df] bg-white/80 p-4 shadow-sm"><div className="text-[#63866b]">{icon}</div><p className="mt-3 text-sm font-semibold text-[#34483a]">{title}</p><p className="mt-1 text-xs leading-5 text-[#8a968b]">{text}</p></div>;
}

function StatCard({ label, value, detail, icon, trend }: { label: string; value: number; detail: string; icon: ReactNode; trend: "all" | "open" | "claimed" | "delivered" }) {
  const accent = trend === "open" ? "bg-[#eaf3eb] text-[#477456]" : trend === "claimed" ? "bg-[#fff4e2] text-[#a17328]" : trend === "delivered" ? "bg-[#eaf0f8] text-[#657ba6]" : "bg-[#edf1e9] text-[#637866]";
  return <Card className="p-4 sm:p-5"><div className="flex items-start justify-between"><div><p className="text-xs font-medium text-[#89958c]">{label}</p><p className="mt-2 text-3xl font-semibold tracking-[-.045em] text-[#2b4034]">{value}</p><p className="mt-1 text-[11px] text-[#9ba59c]">{detail}</p></div><div className={`grid h-9 w-9 place-items-center rounded-xl ${accent}`}>{icon}</div></div></Card>;
}

function RequestCard({ request, userId, busy, onClaim, onDeliver, onRelease }: {
  request: RequestRow; userId: string; busy: boolean; onClaim: () => void; onDeliver: () => void; onRelease: () => void;
}) {
  const isMine = request.claimed_by === userId;
  const statusLabel = request.status === "open" ? "Needs help" : request.status === "claimed" ? "In progress" : "Delivered";
  const urgency = request.urgency || "normal";
  return (
    <Card className="flex h-full flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-[0_12px_35px_rgba(32,55,44,.08)]">
      <div className="flex items-start justify-between gap-3">
        <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#eff4ed] text-[#5b8062]">
          {request.item.toLowerCase().includes("meal") ? <HeartHandshake className="h-5 w-5" /> : <PackageCheck className="h-5 w-5" />}
        </div>
        <div className="flex flex-wrap justify-end gap-1.5">
          <Badge tone={request.status}>{statusLabel}</Badge>
          {urgency === "urgent" ? <Badge tone="urgent">Urgent</Badge> : null}
        </div>
      </div>
      <div className="mt-4 flex-1">
        <h3 className="text-lg font-semibold tracking-[-.025em] text-[#2c4034]">{request.item}</h3>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#859187]">
          <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{request.area}</span>
          <span>{request.quantity} {request.quantity === 1 ? "unit" : "units"}</span>
          <span>{formatDate(request.created_at)}</span>
        </div>
        {request.note ? <p className="mt-3 rounded-xl bg-[#f7f8f5] px-3 py-2.5 text-xs leading-5 text-[#748076]">{request.note}</p> : null}
      </div>
      <div className="mt-5 border-t border-[#edf0eb] pt-4">
        {request.status === "open" ? (
          <Button className="w-full" size="sm" onClick={onClaim} disabled={busy}>
            {busy ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <HandHeart className="h-3.5 w-3.5" />} I can help
          </Button>
        ) : request.status === "claimed" && isMine ? (
          <div className="grid grid-cols-2 gap-2">
            <Button className="w-full" size="sm" onClick={onDeliver} disabled={busy}>{busy ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />} Delivered</Button>
            <Button className="w-full" size="sm" variant="outline" onClick={onRelease} disabled={busy}>Release</Button>
          </div>
        ) : request.status === "claimed" ? (
          <div className="flex items-center gap-2 text-xs font-medium text-[#98712f]"><Clock3 className="h-4 w-4" /> A volunteer is helping</div>
        ) : (
          <div className="flex items-center gap-2 text-xs font-semibold text-[#6881a8]"><CheckCircle2 className="h-4 w-4" /> Delivered with care</div>
        )}
      </div>
    </Card>
  );
}
