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
      <aside className="cockpit-rail w-64 flex flex-col h-[100dvh] sticky top-0 shrink-0">
        <div className="p-6 border-b border-border flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase mb-1">Station 01</span>
            <span className="text-sm font-medium">Crestline Dental Lab</span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto py-6 px-4 space-y-6">
          <Button className="w-full justify-start bg-primary text-primary-foreground hover:bg-primary/90 shadow-none rounded-sm">
            <Plus className="mr-2 h-4 w-4" /> New Case
          </Button>

          <div className="space-y-4 pt-4">
            <div className="flex flex-col space-y-1">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Total Open</span>
              <span className="text-3xl font-mono tracking-tight">64</span>
            </div>

            <div className="flex flex-col space-y-1 pt-2 border-t border-border">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold flex items-center text-warning">
                <AlertCircle className="w-3 h-3 mr-1" /> Pending Reply
              </span>
              <span className="text-3xl font-mono tracking-tight">12</span>
            </div>

            <div className="flex flex-col space-y-1 pt-2 border-t border-border">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold flex items-center text-destructive">
                <AlertTriangle className="w-3 h-3 mr-1" /> Due / Overdue
              </span>
              <span className="text-3xl font-mono tracking-tight">8</span>
            </div>

            <div className="flex flex-col space-y-1 pt-2 border-t border-border">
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
        <header className="cockpit-status-strip h-14 flex items-center px-6 justify-between shrink-0">
          <div className="flex items-center space-x-6 text-sm">
            <div className="flex items-center space-x-2">
              <div className="w-2 h-2 rounded-full bg-success animate-pulse"></div>
              <span className="text-muted-foreground">System Nominal</span>
            </div>
            <div className="flex items-center space-x-2 border-l border-border pl-6">
              <span className="text-muted-foreground">Milling Units:</span>
              <span className="font-mono">4/5 Active</span>
            </div>
          </div>
          <div className="flex items-center space-x-4">
            <span className="text-xs text-muted-foreground font-mono">10:44 AM PST</span>
            <div className="w-8 h-8 rounded bg-secondary flex items-center justify-center text-xs font-medium text-secondary-foreground">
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
              
              <div className="bg-card border border-border rounded-sm overflow-hidden shadow-sm">
                <table className="w-full text-sm text-left">
                  <thead className="bg-secondary/50 border-b border-border text-xs text-muted-foreground uppercase tracking-wider">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Case</th>
                      <th className="px-4 py-3 font-semibold">Dentist</th>
                      <th className="px-4 py-3 font-semibold">Product</th>
                      <th className="px-4 py-3 font-semibold">Patient</th>
                      <th className="px-4 py-3 font-semibold">Stage</th>
                      <th className="px-4 py-3 font-semibold">Due</th>
                      <th className="px-4 py-3 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {needsAttention.map((c) => (
                      <tr key={c.id} className="hover:bg-muted/50 transition-colors group cursor-pointer">
                        <td className="px-4 py-3 font-mono text-xs">{c.id}</td>
                        <td className="px-4 py-3">{c.dentist}</td>
                        <td className="px-4 py-3">{c.product}</td>
                        <td className="px-4 py-3">{c.patient}</td>
                        <td className="px-4 py-3">
                          <Badge variant="outline" className="rounded-sm font-normal text-[10px] uppercase bg-background">
                            {c.stage}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`font-medium ${c.due === 'Overdue' ? 'text-destructive' : 'text-warning'}`}>
                            {c.due}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {c.isClarification ? (
                            <Badge variant="secondary" className="rounded-sm bg-warning/10 text-warning hover:bg-warning/20 font-normal">
                              <MessageSquare className="w-3 h-3 mr-1" /> Awaiting Reply
                            </Badge>
                          ) : (
                            <Button variant="ghost" size="sm" className="h-8 px-2 text-muted-foreground group-hover:text-foreground">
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
              
              <div className="bg-card border border-border rounded-sm p-4 shadow-sm">
                <div className="space-y-4">
                  {recentActivity.map((act, i) => (
                    <div key={i} className="flex items-start space-x-4 text-sm">
                      <span className="font-mono text-xs text-muted-foreground w-16 pt-0.5 shrink-0">{act.time}</span>
                      <div className="flex flex-col relative pb-4">
                        {i !== recentActivity.length - 1 && (
                          <div className="absolute left-1.5 top-5 bottom-0 w-px bg-border"></div>
                        )}
                        <div className="flex items-center space-x-2">
                          <div className="w-3 h-3 rounded-full bg-secondary border-2 border-background z-10 shrink-0"></div>
                          <span>
                            <span className="font-medium text-foreground">{act.user}</span>{" "}
                            <span className="text-muted-foreground">{act.action}</span>
                          </span>
                        </div>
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