import React from "react";
import "./_group.css";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Plus, Activity, Clock, AlertCircle, CheckCircle2, ChevronRight, MessageSquare, AlertTriangle } from "lucide-react";

export function Admin() {
  const needsAttention = [
    { id: "CAS-9012", dentist: "Dr. Lin", product: "Zirconia Crown", patient: "J.M.", stage: "milling", due: "Today", isClarification: false, urgent: true },
    { id: "CAS-9013", dentist: "Dr. Patel", product: "PFM Bridge", patient: "A.K.", stage: "design", due: "Tomorrow", isClarification: true, urgent: true },
    { id: "CAS-9014", dentist: "Dr. Okafor", product: "All-on-4 Provisional", patient: "T.R.", stage: "qa", due: "Today", isClarification: false, urgent: true },
    { id: "CAS-9015", dentist: "Dr. Chen", product: "Night Guard", patient: "S.B.", stage: "shipping", due: "Overdue", isClarification: false, urgent: true },
  ];

  const recentActivity = [
    { time: "10:42 AM", user: "Sarah T.", action: "moved CAS-9008 to Sintering" },
    { time: "10:15 AM", user: "System", action: "received new case CAS-9022 from Dr. Lin" },
    { time: "09:50 AM", user: "Mike R.", action: "marked CAS-8991 ready for QA" },
    { time: "09:12 AM", user: "Dr. Patel", action: "replied to clarification on CAS-8902" },
    { time: "08:30 AM", user: "Sarah T.", action: "started design on CAS-9010" },
  ];

  return (
    <div className="cockpit-theme min-h-[100dvh] flex bg-background text-foreground antialiased selection:bg-primary/20">
      
      {/* Left Rail */}
      <aside className="cockpit-rail w-64 flex flex-col h-[100dvh] sticky top-0 shrink-0 shadow-[1px_0_3px_rgba(11,19,43,0.04)]">
        <div className="p-6 border-b border-border flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase mb-1">Station 01</span>
            <span className="text-sm font-medium">Crestline Dental Lab</span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto py-6 px-4 space-y-6">
          <Button className="w-full justify-start bg-primary text-primary-foreground hover:bg-primary/90 rounded-sm shadow-md hover:shadow-lg ring-1 ring-primary/30 transition-shadow">
            <Plus className="mr-2 h-4 w-4" /> New Case
          </Button>

          <div className="space-y-3 pt-4">
            <div className="flex flex-col space-y-1 bg-card border border-border rounded-sm p-3 shadow-sm hover:shadow-md transition-shadow">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Total Open</span>
              <span className="text-3xl font-mono tracking-tight">64</span>
            </div>

            <div className="flex flex-col space-y-1 bg-card border border-border border-l-2 border-l-warning rounded-sm p-3 shadow-sm hover:shadow-md transition-shadow">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold flex items-center text-warning">
                <AlertCircle className="w-3 h-3 mr-1" /> Pending Reply
              </span>
              <span className="text-3xl font-mono tracking-tight">12</span>
            </div>

            <div className="flex flex-col space-y-1 bg-card border border-border border-l-2 border-l-destructive rounded-sm p-3 shadow-sm hover:shadow-md transition-shadow">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold flex items-center text-destructive">
                <AlertTriangle className="w-3 h-3 mr-1" /> Due / Overdue
              </span>
              <span className="text-3xl font-mono tracking-tight">8</span>
            </div>

            <div className="flex flex-col space-y-1 bg-card border border-border border-l-2 border-l-success rounded-sm p-3 shadow-sm hover:shadow-md transition-shadow">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold flex items-center text-success">
                <CheckCircle2 className="w-3 h-3 mr-1" /> MTD Revenue
              </span>
              <span className="text-3xl font-mono tracking-tight">$82.4k</span>
              <span className="text-xs text-muted-foreground mt-1">98.2% Fit Rate</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Canvas */}
      <main className="flex-1 flex flex-col min-w-0">
        
        {/* Status Strip */}
        <header className="cockpit-status-strip h-14 flex items-center px-6 justify-between shrink-0 shadow-[0_1px_3px_rgba(11,19,43,0.06)] z-10">
          <div className="flex items-center space-x-3 text-sm">
            <div className="flex items-center space-x-2 px-3 py-1.5 rounded-sm bg-success/10 border border-success/20 shadow-sm">
              <div className="w-2 h-2 rounded-full bg-success animate-pulse shadow-[0_0_6px_rgba(34,197,94,0.6)]"></div>
              <span className="text-success font-medium text-xs uppercase tracking-wider">System Nominal</span>
            </div>
            <div className="flex items-center space-x-2 px-3 py-1.5 rounded-sm bg-card border border-border shadow-sm">
              <span className="text-muted-foreground text-xs uppercase tracking-wider">Milling Units</span>
              <span className="font-mono text-sm font-semibold">4/5 Active</span>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <span className="text-xs text-muted-foreground font-mono px-2 py-1 rounded-sm bg-secondary/40 border border-border">10:44 AM PST</span>
            <div className="w-8 h-8 rounded bg-secondary flex items-center justify-center text-xs font-medium text-secondary-foreground shadow-sm ring-1 ring-border">
              ST
            </div>
          </div>
        </header>

        {/* Content Area */}
        <div className="flex-1 p-8 overflow-y-auto">
          <div className="max-w-6xl mx-auto space-y-8">
            
            <section>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-foreground flex items-center">
                  <Activity className="w-4 h-4 mr-2 text-primary" /> Needs Attention
                </h2>
              </div>
              
              <div className="bg-card border border-border rounded-sm overflow-hidden shadow-md ring-1 ring-black/[0.02]">
                <table className="w-full text-sm text-left">
                  <thead className="bg-secondary/60 border-b-2 border-border text-xs text-muted-foreground uppercase tracking-wider shadow-[inset_0_-1px_0_rgba(11,19,43,0.04)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold border-r border-border/50">Case</th>
                      <th className="px-4 py-3 font-semibold border-r border-border/50">Dentist</th>
                      <th className="px-4 py-3 font-semibold border-r border-border/50">Product</th>
                      <th className="px-4 py-3 font-semibold border-r border-border/50">Patient</th>
                      <th className="px-4 py-3 font-semibold border-r border-border/50">Stage</th>
                      <th className="px-4 py-3 font-semibold border-r border-border/50">Due</th>
                      <th className="px-4 py-3 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {needsAttention.map((c, i) => (
                      <tr key={c.id} className={`hover:bg-muted/60 hover:shadow-[inset_3px_0_0_hsl(var(--primary))] transition-all group cursor-pointer ${i % 2 === 1 ? 'bg-secondary/15' : ''}`}>
                        <td className="px-4 py-3 font-mono text-xs border-r border-border/40">{c.id}</td>
                        <td className="px-4 py-3 border-r border-border/40">{c.dentist}</td>
                        <td className="px-4 py-3 border-r border-border/40">{c.product}</td>
                        <td className="px-4 py-3 border-r border-border/40">{c.patient}</td>
                        <td className="px-4 py-3 border-r border-border/40">
                          <Badge variant="outline" className="rounded-sm font-normal text-[10px] uppercase bg-background shadow-sm border-border">
                            {c.stage}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 border-r border-border/40">
                          <span className={`font-medium ${c.due === 'Overdue' ? 'text-destructive' : 'text-warning'}`}>
                            {c.due}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {c.isClarification ? (
                            <Badge variant="secondary" className="rounded-sm bg-warning/10 text-warning hover:bg-warning/20 font-normal shadow-sm border border-warning/20">
                              <MessageSquare className="w-3 h-3 mr-1" /> Awaiting Reply
                            </Badge>
                          ) : (
                            <Button variant="ghost" size="sm" className="h-8 px-2 text-muted-foreground group-hover:text-foreground border border-transparent group-hover:border-border group-hover:bg-card group-hover:shadow-sm transition-all">
                              Review <ChevronRight className="w-4 h-4 ml-1" />
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-foreground flex items-center">
                  <Clock className="w-4 h-4 mr-2 text-primary" /> Live Operations Feed
                </h2>
              </div>
              
              <div className="bg-card border border-border rounded-sm p-4 shadow-md ring-1 ring-black/[0.02]">
                <div className="space-y-2">
                  {recentActivity.map((act, i) => (
                    <div key={i} className="flex items-start space-x-3 text-sm p-3 rounded-sm bg-background/50 border border-border/60 shadow-sm hover:shadow-md hover:border-border transition-all">
                      <span className="font-mono text-xs text-muted-foreground w-16 pt-0.5 shrink-0 border-r border-border pr-3">{act.time}</span>
                      <div className="flex items-center space-x-2 min-w-0 flex-1">
                        <div className="w-2 h-2 rounded-full bg-primary ring-2 ring-primary/20 shrink-0"></div>
                        <span className="truncate">
                          <span className="font-medium text-foreground">{act.user}</span>{" "}
                          <span className="text-muted-foreground">{act.action}</span>
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

          </div>
        </div>
      </main>
    </div>
  );
}