"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  Heart,
  HeartHandshake,
  MapPin,
  Menu,
  PackageCheck,
  ShieldCheck,
  Shirt,
  Snowflake,
  UsersRound,
  UtensilsCrossed,
} from "lucide-react";
import {
  AnimatePresence,
  MotionConfig,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { backend } from "@/lib/backend";

type Impact = {
  total_donations: number;
  active_requests: number;
  volunteers: number;
  completed_deliveries: number;
};

type FeaturedRequest = {
  id: string;
  item: string;
  category: "winter" | "clothing" | "food" | "other";
  area: string;
  quantity: number;
  urgency: "low" | "normal" | "urgent";
  created_at: string;
};

const howItWorks = [
  {
    number: "01",
    title: "Request winter essentials",
    description: "Share what would help and the neighbourhood where it is needed.",
    icon: <HeartHandshake aria-hidden="true" />,
  },
  {
    number: "02",
    title: "Volunteers step forward",
    description: "A neighbour claims an open request and gets the essentials together.",
    icon: <UsersRound aria-hidden="true" />,
  },
  {
    number: "03",
    title: "Warmth gets delivered",
    description: "The volunteer marks it delivered so the community can see the impact.",
    icon: <PackageCheck aria-hidden="true" />,
  },
];

const impactMetrics: { key: keyof Impact; label: string; detail: string }[] = [
  { key: "total_donations", label: "Total donations", detail: "Items delivered to neighbours" },
  { key: "active_requests", label: "Open requests", detail: "Waiting for a helping hand" },
  { key: "volunteers", label: "Volunteers", detail: "Neighbours who stepped forward" },
  { key: "completed_deliveries", label: "Deliveries", detail: "Requests completed with care" },
];

function messageFrom(error: unknown, fallback: string) {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error && typeof error.message === "string") {
    return error.message;
  }
  return fallback;
}

function readCount(value: unknown, field: string) {
  const count = typeof value === "number" || typeof value === "string" ? Number(value) : Number.NaN;
  if (!Number.isSafeInteger(count) || count < 0) {
    throw new Error(`The community impact value "${field}" is invalid.`);
  }
  return count;
}

function ActionLink({
  href,
  children,
  className,
  variant = "default",
  size = "default",
  onClick,
}: {
  href: string;
  children: ReactNode;
  className?: string;
  variant?: "default" | "outline" | "secondary" | "ghost" | "link" | "destructive";
  size?: "default" | "sm" | "lg";
  onClick?: () => void;
}) {
  return (
    <Link href={href} onClick={onClick} className={buttonVariants({ variant, size, className })}>
      {children}
    </Link>
  );
}

async function loadImpact(): Promise<Impact> {
  const endpoint = process.env.AMPLIFY_BACKEND_URL;
  const publishableKey = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;
  if (!endpoint || !publishableKey) {
    throw new Error("AWS Amplify is not configured for the public homepage.");
  }

  const response = await fetch(new URL("/rest/rpc/community_impact", endpoint), {
    headers: { apikey: publishableKey },
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Community impact request failed with status ${response.status}.`);
  }
  const rows: unknown = await response.json();
  if (!Array.isArray(rows) || rows.length === 0 || !rows[0] || typeof rows[0] !== "object") {
    throw new Error("The community impact summary is unavailable.");
  }
  const row = rows[0] as Record<string, unknown>;
  return {
    total_donations: readCount(row.total_donations, "total_donations"),
    active_requests: readCount(row.active_requests, "active_requests"),
    volunteers: readCount(row.volunteers, "volunteers"),
    completed_deliveries: readCount(row.completed_deliveries, "completed_deliveries"),
  };
}

function categoryName(category: FeaturedRequest["category"]) {
  switch (category) {
    case "winter":
      return "Winter essentials";
    case "clothing":
      return "Clothing";
    case "food":
      return "Food & meals";
    default:
      return "Other essentials";
  }
}

function categoryIcon(category: FeaturedRequest["category"]) {
  switch (category) {
    case "winter":
      return <Snowflake aria-hidden="true" />;
    case "clothing":
      return <Shirt aria-hidden="true" />;
    case "food":
      return <UtensilsCrossed aria-hidden="true" />;
    default:
      return <Heart aria-hidden="true" />;
  }
}

export function BlanketHomepage() {
  const [impact, setImpact] = useState<Impact | null>(null);
  const [impactError, setImpactError] = useState<string | null>(null);
  const [featured, setFeatured] = useState<FeaturedRequest[]>([]);
  const [featuredError, setFeaturedError] = useState<string | null>(null);
  const [loadingRequests, setLoadingRequests] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadHomepageData() {
      let client: ReturnType<typeof backend>;
      try {
        client = backend();
      } catch (error) {
        if (active) {
          const message = messageFrom(error, "Could not connect to the community data.");
          setImpactError(message);
          setFeaturedError(message);
          setLoadingRequests(false);
        }
        return;
      }

      const featuredRequest = client
        .from("featured_requests_public")
        .select("id,item,category,area,quantity,urgency,created_at")
        .order("created_at", { ascending: false })
        .limit(3);

      void (async () => {
        try {
          const result = await loadImpact();
          if (!active) return;
          setImpact(result);
        } catch (error) {
          if (active) setImpactError(messageFrom(error, "Could not load community impact."));
        }
      })();

      void (async () => {
        try {
          const { data, error } = await featuredRequest;
          if (!active) return;
          if (error) throw error;
          setFeatured((data ?? []) as FeaturedRequest[]);
        } catch (error) {
          if (active) setFeaturedError(messageFrom(error, "Could not load open requests."));
        } finally {
          if (active) setLoadingRequests(false);
        }
      })();
    }

    void loadHomepageData();
    return () => {
      active = false;
    };
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen overflow-x-clip bg-background text-foreground">
        <SiteHeader mobileMenuOpen={mobileMenuOpen} setMobileMenuOpen={setMobileMenuOpen} />
        <main>
          <Hero />
          <ImpactSection impact={impact} error={impactError} />
          <HowItWorks />
          <FeaturedRequests
            requests={featured}
            error={featuredError}
            loading={loadingRequests}
          />
          <CommunityImpact />
          <FinalCallToAction />
        </main>
        <SiteFooter />
      </div>
    </MotionConfig>
  );
}

function SiteHeader({
  mobileMenuOpen,
  setMobileMenuOpen,
}: {
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
}) {
  const navItems = [
    { href: "#how-it-works", label: "How it works" },
    { href: "#requests", label: "Community requests" },
    { href: "#impact", label: "Our impact" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur-md">
      <nav aria-label="Main navigation" className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-5 px-5 sm:px-8">
        <Link href="/" aria-label="Blanket Run home" className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          <span className="grid size-10 place-items-center rounded-[13px] bg-primary text-primary-foreground">
            <Snowflake className="size-5" aria-hidden="true" />
          </span>
          <span>
            <span className="block text-base font-bold tracking-[-.045em] text-primary">Blanket Run</span>
            <span className="mt-0.5 block text-[11px] font-semibold uppercase tracking-[.1em] text-muted-foreground">Warmth, delivered together</span>
          </span>
        </Link>

        <div className="hidden items-center gap-7 md:flex">
          {navItems.map((item) => (
            <a key={item.href} href={item.href} className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary">
              {item.label}
            </a>
          ))}
        </div>

        <div className="hidden items-center gap-2 sm:flex">
          <ActionLink href="/dashboard" variant="ghost">Sign in</ActionLink>
          <ActionLink href="/dashboard?intent=request" className="btn-asym bg-primary text-primary-foreground hover:bg-primary/90">
            Request help <ArrowUpRight aria-hidden="true" />
          </ActionLink>
        </div>

        <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
          <SheetTrigger
            render={<Button variant="outline" size="icon" className="sm:hidden" aria-label="Open navigation menu" />}
          >
            <Menu aria-hidden="true" />
          </SheetTrigger>
          <SheetContent side="right" className="w-[min(88vw,360px)] bg-card p-5">
            <SheetTitle className="font-heading text-lg text-primary">Blanket Run</SheetTitle>
            <SheetDescription className="text-muted-foreground">Warmth, delivered together.</SheetDescription>
            <div className="mt-6 flex flex-col gap-1">
              {navItems.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg px-3 py-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-primary"
                >
                  {item.label}
                </a>
              ))}
            </div>
            <div className="mt-auto grid gap-2 pt-6">
              <ActionLink href="/dashboard" variant="outline" onClick={() => setMobileMenuOpen(false)}>
                Sign in
              </ActionLink>
              <ActionLink href="/dashboard?intent=request" className="bg-primary text-primary-foreground hover:bg-primary/90" onClick={() => setMobileMenuOpen(false)}>
                Request help <ArrowRight aria-hidden="true" />
              </ActionLink>
            </div>
          </SheetContent>
        </Sheet>
      </nav>
    </header>
  );
}

function Hero() {
  return (
    <section className="relative isolate overflow-hidden bg-gradient-to-br from-primary to-primary/90 text-primary-foreground">
      <div className="pointer-events-none absolute -right-32 -top-40 size-[520px] rounded-full bg-highlight/10 blur-3xl" aria-hidden="true" />
      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 pb-16 pt-14 sm:px-8 sm:pb-20 sm:pt-20 lg:min-h-[590px] lg:grid-cols-[1.05fr_.95fr] lg:gap-10 lg:py-20">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.48, ease: "easeOut" }}
          className="relative z-10"
        >
          <Badge variant="outline" className="h-auto gap-2 border-primary-foreground/25 bg-primary-foreground/10 px-3 py-1.5 text-xs font-semibold tracking-[.02em] text-primary-foreground">
            <span className="size-1.5 rounded-full bg-highlight" />
            Neighbours helping neighbours
          </Badge>
          <h1 className="type-display mt-6 max-w-[660px] font-semibold text-primary-foreground">
            Warmth, delivered <span className="text-highlight">together.</span>
          </h1>
          <p className="mt-6 max-w-[540px] text-base leading-7 text-primary-foreground/80 sm:text-lg sm:leading-8">
            A little help can make a cold season kinder. Blanket Run brings neighbours who need winter essentials together with people ready to help.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <ActionLink href="/dashboard?intent=request" size="lg" className="btn-asym h-11 gap-2 bg-card px-5 text-sm text-primary shadow-button transition hover:-translate-y-0.5 hover:bg-background hover:shadow-button-hover">
              Request help <ArrowRight aria-hidden="true" />
            </ActionLink>
            <ActionLink href="/dashboard?intent=volunteer" variant="outline" size="lg" className="btn-asym-mirror h-11 gap-2 border-primary-foreground/30 bg-primary-foreground/5 px-5 text-sm text-primary-foreground transition hover:-translate-y-0.5 hover:bg-primary-foreground/10">
              Become a volunteer <HeartHandshake aria-hidden="true" />
            </ActionLink>
          </div>
          <a href="#how-it-works" className="mt-9 inline-flex items-center gap-2 text-sm font-medium text-primary-foreground/75 transition-colors hover:text-primary-foreground">
            See how it works <ArrowDown className="size-3.5" aria-hidden="true" />
          </a>
        </motion.div>
        <HeroIllustration />
      </div>
    </section>
  );
}

function HeroIllustration() {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.58, delay: 0.08, ease: "easeOut" }}
      className="relative mx-auto flex aspect-[1.08] w-full max-w-[540px] items-center justify-center"
      aria-hidden="true"
    >
      <div className="absolute inset-[8%] rounded-full bg-primary-foreground/10" />
      <div className="absolute right-[10%] top-[12%] size-16 rounded-full border border-primary-foreground/20" />
      <motion.div
        animate={{ y: [0, -6, 0] }}
        transition={{ duration: 4.8, repeat: Infinity, ease: "easeInOut" }}
        className="relative z-10 grid size-[68%] place-items-center rounded-[34%_46%_38%_45%] border border-border bg-card shadow-card-hover"
      >
        <div className="relative grid size-[70%] place-items-center overflow-hidden rounded-[30%_38%_28%_38%] bg-primary">
          <div className="absolute inset-0 bg-[repeating-linear-gradient(45deg,transparent_0,transparent_12px,currentColor_13px,currentColor_14px)] text-primary-foreground opacity-20" />
          <div className="absolute inset-x-0 top-[22%] h-4 bg-highlight" />
          <div className="absolute inset-x-0 bottom-[22%] h-4 bg-highlight" />
          <span className="relative grid size-20 place-items-center rounded-3xl border border-primary-foreground/30 bg-primary-foreground/10 text-primary-foreground backdrop-blur-sm sm:size-24">
            <HeartHandshake className="size-11 stroke-[1.35]" />
          </span>
        </div>
        <span className="absolute -bottom-4 right-[8%] grid size-11 place-items-center rounded-2xl border border-border bg-card text-primary shadow-card">
          <Heart className="size-5 fill-highlight stroke-highlight" />
        </span>
      </motion.div>
      <motion.div
        animate={{ y: [0, 5, 0] }}
        transition={{ duration: 5.4, repeat: Infinity, ease: "easeInOut" }}
        className="absolute left-[3%] top-[24%] grid size-12 place-items-center rounded-2xl border border-border bg-card text-primary shadow-card sm:size-14"
      >
        <Snowflake className="size-6" />
      </motion.div>
      <span className="absolute bottom-[13%] left-[12%] grid size-11 place-items-center rounded-2xl border border-border bg-highlight/20 text-accent-foreground shadow-card">
        <PackageCheck className="size-5" />
      </span>
      <span className="absolute right-[7%] top-[25%] grid size-10 place-items-center rounded-full bg-highlight/20 text-accent-foreground">
        <span className="size-2 rounded-full bg-highlight" />
      </span>
    </motion.div>
  );
}

function CountUp({ value }: { value: number | null }) {
  const count = useMotionValue(0);
  const reducedMotion = useReducedMotion();
  const rounded = useTransform(count, (current) => Math.round(current).toLocaleString());

  useEffect(() => {
    if (value === null) return;
    if (reducedMotion) {
      count.set(value);
      return;
    }
    const controls = animate(count, value, { duration: 0.9, ease: "easeOut" });
    return () => controls.stop();
  }, [count, reducedMotion, value]);

  return value === null ? <span aria-label="Unavailable">—</span> : <motion.span>{rounded}</motion.span>;
}

function ImpactSection({ impact, error }: { impact: Impact | null; error: string | null }) {
  return (
    <section id="impact" className="border-y border-border bg-card">
      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-12">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.14em] text-muted-foreground">Real community impact</p>
            <h2 className="type-page mt-1.5 font-semibold text-primary">Every bit of warmth counts.</h2>
          </div>
          <p className="text-sm text-muted-foreground">Live numbers from the community board</p>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {impactMetrics.map((metric, index) => (
            <motion.div
              key={metric.key}
              initial={{ opacity: 0, y: 8 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.3, delay: index * 0.05 }}
              className="rounded-xl border border-border bg-card px-4 py-4 shadow-card transition-[box-shadow,border-color] hover:border-primary/25 hover:shadow-card-hover sm:px-5 sm:py-5"
            >
              <p className="text-[clamp(1.65rem,3vw,2.1rem)] font-semibold leading-none tracking-[-.055em] text-primary">
                <CountUp value={impact?.[metric.key] ?? null} />
              </p>
              <p className="mt-3 text-sm font-semibold text-primary">{metric.label}</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">{metric.detail}</p>
            </motion.div>
          ))}
        </div>
        {error && <p role="status" className="mt-4 text-sm text-destructive">Live impact is temporarily unavailable: {error}</p>}
      </div>
    </section>
  );
}

function HowItWorks() {
  return (
    <section id="how-it-works" className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-24">
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-xs font-bold uppercase tracking-[.14em] text-muted-foreground">A simple way to show up</p>
        <h2 className="type-section mt-3 font-semibold text-foreground">
          Small steps. <span className="text-primary">Real warmth.</span>
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-muted-foreground">
          Asking for help or offering it should feel simple. The community takes it from there.
        </p>
      </div>
      <div className="relative mt-11 grid gap-4 md:grid-cols-3">
        <div className="absolute left-[17%] right-[17%] top-8 hidden border-t border-dashed border-border md:block" aria-hidden="true" />
        {howItWorks.map((step, index) => (
          <motion.article
            key={step.number}
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.32, delay: index * 0.08 }}
            className="relative rounded-2xl border border-border bg-card p-5 shadow-card transition-[box-shadow,border-color] hover:border-primary/25 hover:shadow-card-hover sm:p-6"
          >
            <div className="flex items-center justify-between">
              <span className="grid size-12 place-items-center rounded-2xl bg-secondary text-primary [&_svg]:size-5">{step.icon}</span>
              <span className="grid size-7 place-items-center rounded-lg bg-accent/15 text-xs font-bold tabular-nums text-accent-foreground">
                {step.number}
              </span>
            </div>
            <h3 className="mt-5 text-lg font-semibold tracking-[-.02em] text-primary">{step.title}</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.description}</p>
          </motion.article>
        ))}
      </div>
    </section>
  );
}

function FeaturedRequests({
  requests,
  error,
  loading,
}: {
  requests: FeaturedRequest[];
  error: string | null;
  loading: boolean;
}) {
  return (
    <section id="requests" className="border-y border-border bg-secondary">
      <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.14em] text-muted-foreground">Help close to home</p>
            <h2 className="type-section mt-2 max-w-3xl font-semibold text-foreground">Open requests from the community</h2>
            <p className="mt-3 max-w-xl text-base leading-7 text-muted-foreground">A few of the latest needs neighbours have shared. Personal notes and account details stay private.</p>
          </div>
          <ActionLink href="/dashboard?intent=volunteer" variant="outline" className="gap-2 border-border bg-card text-primary">
            Explore requests <ArrowUpRight aria-hidden="true" />
          </ActionLink>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {loading ? (
            <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-7 grid gap-3 md:grid-cols-3" aria-label="Loading featured requests">
              {Array.from({ length: 3 }, (_, index) => (
                <div key={index} className="h-[210px] animate-pulse rounded-2xl border border-border bg-card/70 shadow-card" />
              ))}
            </motion.div>
          ) : error ? (
            <motion.p key="error" role="status" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-7 rounded-xl border border-border bg-card p-5 text-base leading-7 text-destructive shadow-card">
              Open requests are temporarily unavailable: {error}
            </motion.p>
          ) : requests.length === 0 ? (
            <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-7 rounded-2xl border border-dashed border-border bg-card/75 px-5 py-9 text-center shadow-card">
              <p className="text-sm font-semibold text-primary">No open requests right now.</p>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">When a neighbour shares a need, it will appear here.</p>
            </motion.div>
          ) : (
            <motion.div key="requests" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-7 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {requests.map((request, index) => (
                <motion.article
                  key={request.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: index * 0.05 }}
                  whileHover={{ y: -3 }}
                  className="rounded-2xl border border-border bg-card p-5 shadow-card transition-[box-shadow,border-color] hover:border-primary/25 hover:shadow-card-hover"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary [&_svg]:size-[18px]">{categoryIcon(request.category)}</span>
                    <Badge
                      variant={request.urgency === "urgent" ? "outline" : "secondary"}
                      className={`capitalize ${request.urgency === "urgent" ? "border-accent/40 bg-accent/15 text-accent-foreground" : ""}`}
                    >
                      {request.urgency === "urgent" ? "Urgent" : request.urgency === "normal" ? "Standard" : "Flexible"}
                    </Badge>
                  </div>
                  <p className="mt-4 text-xs font-semibold uppercase tracking-[.08em] text-muted-foreground">{categoryName(request.category)}</p>
                  <h3 className="mt-1 text-lg font-semibold tracking-[-.02em] text-primary">{request.item}</h3>
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5"><MapPin className="size-3.5 text-primary" />{request.area}</span>
                    <span>{request.quantity} {request.quantity === 1 ? "item" : "items"}</span>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                      <span className="size-1.5 rounded-full bg-primary" /> Open request
                    </span>
                    <span className="text-xs text-muted-foreground">{formatDate(request.created_at)}</span>
                  </div>
                </motion.article>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recently posted";
  return new Intl.DateTimeFormat("en", { day: "numeric", month: "short" }).format(date);
}

function CommunityImpact() {
  return (
    <section className="bg-card">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[.9fr_1.1fr]">
        <div className="relative mx-auto grid aspect-square w-full max-w-[420px] place-items-center rounded-[34px] border border-border bg-secondary">
          <div className="absolute inset-[12%] rounded-full border border-border" />
          <div className="absolute inset-[25%] rounded-full border border-border" />
          <span className="absolute left-[18%] top-[22%] grid size-12 place-items-center rounded-2xl bg-card text-primary shadow-card">
            <HeartHandshake className="size-6" />
          </span>
          <span className="absolute bottom-[22%] right-[18%] grid size-12 place-items-center rounded-2xl bg-card text-accent-foreground shadow-card">
            <PackageCheck className="size-6" />
          </span>
          <span className="relative z-10 grid size-24 place-items-center rounded-[28px] bg-primary text-primary-foreground shadow-card-hover">
            <HeartHandshake className="size-11 stroke-[1.4]" />
          </span>
          <span className="absolute right-[20%] top-[22%] size-2 rounded-full bg-highlight" />
          <span className="absolute bottom-[20%] left-[22%] size-2 rounded-full bg-primary" />
        </div>
        <div className="max-w-xl">
          <p className="text-xs font-bold uppercase tracking-[.14em] text-muted-foreground">A community care network</p>
          <h2 className="type-section mt-3 font-semibold text-foreground">
            Neighbourhood care, <span className="text-primary">made practical.</span>
          </h2>
          <p className="mt-5 text-base leading-7 text-muted-foreground">
            Blanket Run gives people one simple place to ask for winter essentials and a clear way for others to respond. Requests stay focused on what is needed and the neighbourhood, so help can find its way without sharing private details publicly.
          </p>
          <ul className="mt-6 space-y-3">
            {[
              "A clear community board for open needs",
              "A simple claim-and-deliver volunteer flow",
              "Public previews that leave personal notes private",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-base leading-6 text-muted-foreground">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-secondary text-primary"><Check className="size-3" /></span>
                {item}
              </li>
            ))}
          </ul>
          <div className="mt-7 inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2.5 text-sm text-muted-foreground">
            <ShieldCheck className="size-4 text-primary" /> Neighbourhood-level details. Private account data.
          </div>
        </div>
      </div>
    </section>
  );
}

function FinalCallToAction() {
  return (
    <section className="px-5 pb-16 sm:px-8 sm:pb-20">
      <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[28px] bg-primary px-6 py-12 text-center text-primary-foreground shadow-card-hover sm:px-12 sm:py-16">
        <div className="pointer-events-none absolute -right-10 -top-20 size-64 rounded-full border border-primary-foreground/10" aria-hidden="true" />
        <div className="pointer-events-none absolute -right-2 -top-12 size-48 rounded-full border border-primary-foreground/10" aria-hidden="true" />
        <p className="text-xs font-bold uppercase tracking-[.14em] text-highlight">There is a place for everyone</p>
        <h2 className="type-section mx-auto mt-3 max-w-2xl font-semibold">
          A little warmth can make a big difference.
        </h2>
        <p className="mx-auto mt-4 max-w-lg text-base leading-7 text-primary-foreground">
          Ask for what you need, or help a neighbour get through a colder day.
        </p>
        <div className="relative mt-7 flex flex-wrap justify-center gap-3">
          <ActionLink href="/dashboard?intent=request" size="lg" className="btn-asym h-11 bg-card px-5 text-primary hover:bg-card">
            Request help <ArrowRight aria-hidden="true" />
          </ActionLink>
          <ActionLink href="/dashboard?intent=volunteer" variant="outline" size="lg" className="btn-asym-mirror h-11 border-primary-foreground/30 bg-transparent px-5 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground">
            Become a volunteer <HeartHandshake aria-hidden="true" />
          </ActionLink>
        </div>
      </div>
    </section>
  );
}

function SiteFooter() {
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto flex max-w-7xl flex-col gap-7 px-5 py-8 sm:px-8 md:flex-row md:items-center md:justify-between">
        <Link href="/" className="flex w-fit items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground"><Snowflake className="size-[18px]" /></span>
          <span>
            <span className="block text-sm font-bold tracking-[-.04em] text-primary">Blanket Run</span>
            <span className="mt-0.5 block text-[11px] font-semibold uppercase tracking-[.1em] text-muted-foreground">Warmth, delivered together</span>
          </span>
        </Link>
        <nav aria-label="Footer navigation" className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
          <a href="#how-it-works" className="transition-colors hover:text-primary">How it works</a>
          <a href="#requests" className="transition-colors hover:text-primary">Open requests</a>
          <Link href="/dashboard" className="transition-colors hover:text-primary">Dashboard</Link>
          <a href="https://github.com/JOYSWARNAKAR/blanket-run" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 transition-colors hover:text-primary">
            GitHub <ArrowUpRight className="size-3" aria-hidden="true" />
          </a>
        </nav>
        <p className="text-xs text-muted-foreground">© {new Date().getFullYear()} Blanket Run</p>
      </div>
    </footer>
  );
}
