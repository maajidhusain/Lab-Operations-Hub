import {
  AlertCircle,
  Clock,
  DollarSign,
  ArrowRight,
  CheckCircle2,
  LayoutDashboard,
  Folders,
  Users,
  Receipt,
  UserCircle,
  Settings as SettingsIcon,
} from "lucide-react";

const KPI = [
  {
    label: "Total Open Cases",
    value: "47",
    sub: "Active production",
    accent: "border-l-blue-500",
    icon: <FoldersIcon className="h-4 w-4 text-blue-500" />,
  },
  {
    label: "Clarifications Pending",
    value: "6",
    sub: "Awaiting dentist response",
    accent: "border-l-amber-500",
    icon: <AlertCircle className="h-4 w-4 text-amber-500" />,
  },
  {
    label: "Due Today / Overdue",
    value: "8",
    valueRight: "/ 2",
    sub: "Requires immediate action",
    accent: "border-l-destructive",
    icon: <Clock className="h-4 w-4 text-destructive" />,
  },
  {
    label: "Revenue This Month",
    value: "$84,320",
    sub: "94% fit rate",
    accent: "",
    icon: <DollarSign className="h-4 w-4 text-emerald-500" />,
  },
];

const NEEDS_ATTENTION = [
  {
    initials: "MR",
    caseNumber: "CASE-1024",
    dentist: "Dr. Patel · Sunrise Dental",
    product: "Zirconia Crown #14",
    badge: "Awaiting Reply",
    badgeClass: "bg-amber-100 text-amber-800",
    due: "Due May 4",
  },
  {
    initials: "JS",
    caseNumber: "CASE-1019",
    dentist: "Dr. Nguyen · Bayview Family",
    product: "All-on-4 Arch",
    badge: "In Production",
    badgeClass: "bg-muted text-foreground/70",
    due: "Due May 5",
  },
  {
    initials: "AT",
    caseNumber: "CASE-1031",
    dentist: "Dr. Roberts · Lakeside Smiles",
    product: "PFM Bridge 7-9",
    badge: "Awaiting Reply",
    badgeClass: "bg-amber-100 text-amber-800",
    due: "Due May 6",
  },
  {
    initials: "KP",
    caseNumber: "CASE-1027",
    dentist: "Dr. Singh · Cedar Pediatric",
    product: "Night Guard",
    badge: "Try-In",
    badgeClass: "bg-muted text-foreground/70",
    due: "Due May 6",
  },
];

const RECENT_ACTIVITY = [
  { name: "Maya R.", stage: "Shipped", when: "May 2, 9:14 AM" },
  { name: "Jorge L.", stage: "Quality Check", when: "May 2, 8:42 AM" },
  { name: "Priya N.", stage: "In Production", when: "May 1, 4:18 PM" },
  { name: "Sam B.", stage: "Design Review", when: "May 1, 2:05 PM" },
];

export function DashboardPreview() {
  return (
    <div className="h-full w-full flex bg-muted/30 text-foreground">
      {/* Sidebar */}
      <aside className="hidden md:flex w-56 shrink-0 flex-col bg-background border-r">
        <div className="border-b px-5 py-4 flex items-center gap-2 font-semibold text-lg">
          <div className="w-6 h-6 rounded-md bg-primary text-primary-foreground flex items-center justify-center text-xs">
            M
          </div>
          <span>Margin OS</span>
        </div>
        <nav className="flex-1 px-2 py-4 text-sm">
          <p className="px-3 pb-2 text-[11px] uppercase tracking-wider text-muted-foreground">
            Overview
          </p>
          <SideItem icon={<LayoutDashboard className="h-4 w-4" />} label="Dashboard" active />
          <SideItem icon={<Folders className="h-4 w-4" />} label="Cases" />
          <SideItem icon={<Users className="h-4 w-4" />} label="Dentists" />
          <SideItem icon={<Receipt className="h-4 w-4" />} label="Invoices" />
          <p className="px-3 pt-4 pb-2 text-[11px] uppercase tracking-wider text-muted-foreground">
            Settings
          </p>
          <SideItem icon={<UserCircle className="h-4 w-4" />} label="Team" />
          <SideItem icon={<SettingsIcon className="h-4 w-4" />} label="Settings" />
        </nav>
        <div className="border-t p-3 flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm font-medium">
            E
          </div>
          <div className="text-xs">
            <p className="font-medium">Elena Park</p>
            <p className="text-muted-foreground">lab admin</p>
          </div>
        </div>
      </aside>

      {/* Main panel */}
      <div className="flex-1 min-w-0 overflow-hidden flex flex-col">
        <div className="flex-1 overflow-hidden p-3 md:p-6 space-y-4 md:space-y-6">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="text-lg md:text-2xl font-bold tracking-tight">Overview</h2>
              <p className="text-xs md:text-sm text-muted-foreground">
                Here is what is happening at Northbridge Dental Lab today.
              </p>
            </div>
            <div className="hidden md:inline-flex items-center justify-center bg-accent text-accent-foreground border border-accent-border px-4 py-2 text-sm font-medium">
              New Case
            </div>
          </div>

          {/* KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {KPI.map((k) => (
              <div
                key={k.label}
                className={`rounded-xl border bg-card shadow-sm p-3 md:p-4 ${k.accent ? `border-l-4 ${k.accent}` : ""}`}
              >
                <div className="flex items-center justify-between pb-1">
                  <p className="text-[11px] md:text-xs font-medium leading-none text-foreground/80">
                    {k.label}
                  </p>
                  {k.icon}
                </div>
                <div className="text-lg md:text-2xl font-bold flex items-baseline gap-1.5">
                  <span>{k.value}</span>
                  {k.valueRight && (
                    <span className="text-xs md:text-sm text-destructive font-normal">
                      {k.valueRight}
                    </span>
                  )}
                </div>
                <p className="text-[10px] md:text-xs text-muted-foreground mt-0.5">{k.sub}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6 min-h-0">
            {/* Needs Attention */}
            <div className="lg:col-span-2 rounded-xl border bg-card shadow-sm">
              <div className="flex items-center justify-between p-3 md:p-4 border-b">
                <div>
                  <h3 className="font-semibold text-sm md:text-base">Needs Attention</h3>
                  <p className="text-[11px] md:text-xs text-muted-foreground">
                    Cases that are due soon or have pending questions
                  </p>
                </div>
                <span className="text-[11px] md:text-xs text-muted-foreground inline-flex items-center gap-1">
                  View all <ArrowRight className="h-3 w-3" />
                </span>
              </div>
              <div className="p-3 md:p-4 space-y-2">
                {NEEDS_ATTENTION.map((c) => (
                  <div
                    key={c.caseNumber}
                    className="flex items-center justify-between p-2.5 md:p-3 border rounded-lg"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 md:w-9 md:h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[11px] md:text-xs font-semibold shrink-0">
                        {c.initials}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs md:text-sm font-medium truncate">{c.caseNumber}</p>
                        <p className="text-[11px] md:text-xs text-muted-foreground truncate">
                          {c.dentist} • {c.product}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0 ml-3">
                      <span
                        className={`inline-block text-[10px] md:text-[11px] px-2 py-0.5 rounded ${c.badgeClass}`}
                      >
                        {c.badge}
                      </span>
                      <p className="text-[10px] md:text-xs text-muted-foreground mt-0.5">
                        {c.due}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Activity */}
            <div className="rounded-xl border bg-card shadow-sm">
              <div className="p-3 md:p-4 border-b">
                <h3 className="font-semibold text-sm md:text-base">Recent Activity</h3>
              </div>
              <div className="p-3 md:p-4">
                <div className="relative border-l ml-3 space-y-4 pb-2">
                  {RECENT_ACTIVITY.map((a, i) => (
                    <div key={i} className="relative pl-5">
                      <div className="absolute -left-[7px] top-1.5 w-3 h-3 rounded-full bg-background border-2 border-primary" />
                      <p className="text-xs md:text-sm">
                        <span className="font-medium">{a.name}</span> moved case to{" "}
                        <span className="inline-block text-[10px] md:text-[11px] uppercase tracking-wider bg-muted px-1.5 py-0.5 rounded">
                          {a.stage}
                        </span>
                      </p>
                      <p className="text-[10px] md:text-xs text-muted-foreground mt-0.5">
                        {a.when}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="mt-4 pt-3 border-t flex items-center gap-2 text-emerald-600 text-xs">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>All clarifications answered today</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SideItem({
  icon,
  label,
  active,
}: {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm ${active ? "bg-accent text-accent-foreground" : "text-foreground/80"}`}
    >
      {icon}
      <span>{label}</span>
    </div>
  );
}

function FoldersIcon(props: React.ComponentProps<"svg">) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z" />
    </svg>
  );
}
