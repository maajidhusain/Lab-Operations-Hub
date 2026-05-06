import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetAdminDashboardQueryKey } from "@workspace/api-client-react";
import { AdminDashboard } from "@/pages/admin-dashboard";
import {
  LayoutDashboard,
  Folders,
  Users,
  Receipt,
  Package,
  Users2,
  Settings,
  ArrowRight,
} from "lucide-react";

const DESIGN_WIDTH = 1280;

type State = "loading" | "ready" | "error";
type Tab = "dashboard" | "cases" | "dentists" | "invoices" | "products" | "team" | "settings";

const TAB_META: Record<Tab, { label: string; icon: React.ReactNode; description: string }> = {
  dashboard: { label: "Dashboard", icon: <LayoutDashboard className="h-4 w-4" />, description: "" },
  cases: { label: "Cases", icon: <Folders className="h-4 w-4" />, description: "Track every case from received through shipped — with SLA timers, clarification threads, and stage history." },
  dentists: { label: "Dentists", icon: <Users className="h-4 w-4" />, description: "Manage your dentist accounts, preferences, remake rates, and portal access from one place." },
  invoices: { label: "Invoices", icon: <Receipt className="h-4 w-4" />, description: "Generate, send, and track invoices automatically when cases ship. No manual data entry." },
  products: { label: "Products", icon: <Package className="h-4 w-4" />, description: "Set up your product catalog with turnaround targets and pricing — the foundation of your SLA tracking." },
  team: { label: "Team", icon: <Users2 className="h-4 w-4" />, description: "Add technicians, assign cases, and see workload distribution across your bench." },
  settings: { label: "Settings", icon: <Settings className="h-4 w-4" />, description: "Configure your lab profile, SLA rules, shipping zones, and notification preferences." },
};

const NAV_GROUPS = [
  { heading: "Overview", tabs: ["dashboard", "cases", "dentists", "invoices", "products"] as Tab[] },
  { heading: "Settings", tabs: ["team", "settings"] as Tab[] },
];

export function LabPreview() {
  const queryClient = useQueryClient();
  const [state, setState] = useState<State>("loading");

  useEffect(() => {
    const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";
    fetch(`${BASE}/api/public/demo-dashboard`, { credentials: "omit" })
      .then((r) => {
        if (!r.ok) throw new Error("demo fetch failed");
        return r.json();
      })
      .then((data) => {
        queryClient.setQueryData(getGetAdminDashboardQueryKey(), data);
        setState("ready");
      })
      .catch(() => setState("error"));
  }, [queryClient]);

  if (state === "loading") {
    return (
      <div className="w-full h-full flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (state === "error") {
    return (
      <div className="w-full h-full flex items-center justify-center bg-background text-muted-foreground text-sm">
        Demo unavailable
      </div>
    );
  }

  return <ScaledDashboard />;
}

function ScaledDashboard() {
  const outerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [activeTab, setActiveTab] = useState<Tab>("dashboard");

  useLayoutEffect(() => {
    const update = () => {
      const w = outerRef.current?.clientWidth ?? window.innerWidth;
      setScale(Math.min(1, w / DESIGN_WIDTH));
    };
    update();
    const ro = new ResizeObserver(update);
    if (outerRef.current) ro.observe(outerRef.current);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={outerRef} className="w-full h-full overflow-hidden bg-muted/30">
      <div
        style={{
          width: DESIGN_WIDTH,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
          height: scale > 0 ? `${100 / scale}%` : "100%",
        }}
        className="flex"
      >
        {/* Sidebar */}
        <aside className="w-56 shrink-0 flex flex-col bg-background border-r">
          <div className="border-b px-5 py-4 flex items-center gap-2 font-semibold text-lg">
            <div className="w-6 h-6 rounded-md bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">
              M
            </div>
            <span>Margin OS</span>
          </div>
          <nav className="flex-1 px-2 py-4 text-sm">
            {NAV_GROUPS.map((group) => (
              <div key={group.heading}>
                <p className="px-3 pb-2 pt-1 text-[11px] uppercase tracking-wider text-muted-foreground">{group.heading}</p>
                {group.tabs.map((tab) => (
                  <NavItem
                    key={tab}
                    icon={TAB_META[tab].icon}
                    label={TAB_META[tab].label}
                    active={activeTab === tab}
                    onClick={() => setActiveTab(tab)}
                  />
                ))}
              </div>
            ))}
          </nav>
          <div className="border-t p-3 flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm font-medium">S</div>
            <div className="text-xs">
              <p className="font-medium">Sarah Chen</p>
              <p className="text-muted-foreground">lab admin</p>
            </div>
          </div>
        </aside>

        {/* Main content */}
        <main className="flex-1 min-w-0 overflow-hidden">
          {activeTab === "dashboard" ? (
            <AdminDashboard />
          ) : (
            <SignUpPrompt tab={activeTab} />
          )}
        </main>
      </div>
    </div>
  );
}

function SignUpPrompt({ tab }: { tab: Tab }) {
  const meta = TAB_META[tab];
  return (
    <div className="h-full flex flex-col items-center justify-center gap-6 px-12 text-center bg-background">
      <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
        <span className="scale-150">{meta.icon}</span>
      </div>
      <div className="space-y-2 max-w-sm">
        <h3 className="text-xl font-bold">{meta.label}</h3>
        <p className="text-muted-foreground text-sm leading-relaxed">{meta.description}</p>
      </div>
      <a
        href="/onboarding"
        className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow hover:opacity-90 transition-opacity"
      >
        Onboard your lab
        <ArrowRight className="h-4 w-4" />
      </a>
    </div>
  );
}

function NavItem({
  icon,
  label,
  active,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm transition-colors cursor-pointer ${
        active
          ? "bg-accent text-accent-foreground font-medium"
          : "text-foreground/70 hover:bg-accent/50 hover:text-foreground"
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
