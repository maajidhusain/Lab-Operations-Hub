import { useEffect, useState } from "react";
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
} from "lucide-react";

type State = "loading" | "ready" | "error";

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
      <div className="min-h-screen w-full flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (state === "error") {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-background text-muted-foreground text-sm">
        Demo unavailable
      </div>
    );
  }

  return (
    <div className="min-h-screen flex w-full bg-muted/30">
      <aside className="hidden md:flex w-56 shrink-0 flex-col bg-background border-r">
        <div className="border-b px-5 py-4 flex items-center gap-2 font-semibold text-lg">
          <div className="w-6 h-6 rounded-md bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">
            M
          </div>
          <span>Margin OS</span>
        </div>
        <nav className="flex-1 px-2 py-4 text-sm">
          <p className="px-3 pb-2 text-[11px] uppercase tracking-wider text-muted-foreground">Overview</p>
          <NavItem icon={<LayoutDashboard className="h-4 w-4" />} label="Dashboard" active />
          <NavItem icon={<Folders className="h-4 w-4" />} label="Cases" />
          <NavItem icon={<Users className="h-4 w-4" />} label="Dentists" />
          <NavItem icon={<Receipt className="h-4 w-4" />} label="Invoices" />
          <NavItem icon={<Package className="h-4 w-4" />} label="Products" />
          <p className="px-3 pt-4 pb-2 text-[11px] uppercase tracking-wider text-muted-foreground">Settings</p>
          <NavItem icon={<Users2 className="h-4 w-4" />} label="Team" />
          <NavItem icon={<Settings className="h-4 w-4" />} label="Settings" />
        </nav>
        <div className="border-t p-3 flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm font-medium">S</div>
          <div className="text-xs">
            <p className="font-medium">Sarah Chen</p>
            <p className="text-muted-foreground">lab admin</p>
          </div>
        </div>
      </aside>
      <main className="flex-1 min-w-0 flex flex-col overflow-hidden">
        <AdminDashboard />
      </main>
    </div>
  );
}

function NavItem({ icon, label, active }: { icon: React.ReactNode; label: string; active?: boolean }) {
  return (
    <div className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm ${active ? "bg-accent text-accent-foreground font-medium" : "text-foreground/70 hover:text-foreground"}`}>
      {icon}
      <span>{label}</span>
    </div>
  );
}
