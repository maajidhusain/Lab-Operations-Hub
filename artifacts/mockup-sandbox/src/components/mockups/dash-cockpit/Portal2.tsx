import React from "react";
import "./_group.css";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Plus, Activity, Clock, AlertCircle, CheckCircle2, ChevronRight, MessageSquare, AlertTriangle, FileText } from "lucide-react";

export function Portal2() {
  const needsAttention = [
    { id: "CAS-8902", product: "E.max Crown", patient: "L.D.", type: "Clarification Needed", detail: "Margin unclear on mesial", date: "Today" },
    { id: "CAS-8850", product: "Full Denture", patient: "M.W.", type: "Review Outcomes", detail: "Delivered yesterday", date: "Yesterday" },
  ];

  const recentCases = [
    { id: "CAS-9022", product: "Zirconia Crown", patient: "J.M.", stage: "design", due: "Oct 24" },
    { id: "CAS-8991", product: "Veneers (lithium disilicate)", patient: "R.S.", stage: "qa", due: "Oct 22" },
    { id: "CAS-8970", product: "Implant Abutment", patient: "K.L.", stage: "shipping", due: "Oct 21" },
    { id: "CAS-8945", product: "Night Guard", patient: "T.H.", stage: "delivered", due: "Oct 18" },
  ];

  return (
    <div className="cockpit-theme min-h-[100dvh] flex bg-background text-foreground antialiased selection:bg-primary/20">
      
      {/* Left Rail */}
      <aside className="cockpit-rail w-64 flex flex-col h-[100dvh] sticky top-0 shrink-0">
        <div className="p-6 border-b border-border flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase mb-1">Practitioner</span>
            <span className="text-sm font-medium">Dr. Chen</span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto py-6 px-4 space-y-6">
          <Button className="w-full justify-start bg-primary text-primary-foreground hover:bg-primary/90 shadow-none rounded-sm">
            <Plus className="mr-2 h-4 w-4" /> Submit New Case
          </Button>

          <div className="space-y-4 pt-4">
            <div className="flex flex-col space-y-1">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold flex items-center">
                 In Production
              </span>
              <span className="text-3xl font-mono tracking-tight">14</span>
            </div>

            <div className="flex flex-col space-y-1 pt-2 border-t border-border">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold flex items-center text-warning">
                <AlertCircle className="w-3 h-3 mr-1" /> Lab Needs Reply
              </span>
              <span className="text-3xl font-mono tracking-tight">1</span>
            </div>

            <div className="flex flex-col space-y-1 pt-2 border-t border-border">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold flex items-center text-primary">
                <CheckCircle2 className="w-3 h-3 mr-1" /> Ready for Review
              </span>
              <span className="text-3xl font-mono tracking-tight">2</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Canvas */}
      <main className="flex-1 flex flex-col min-w-0">
        
        {/* Status Strip */}
        <header className="cockpit-status-strip h-14 flex items-center px-6 justify-between shrink-0">
          <div className="flex items-center space-x-6 text-sm">
            <span className="font-medium">Crestline Dental Lab Portal</span>
          </div>
          <div className="flex items-center space-x-4">
            <span className="text-xs text-muted-foreground font-mono">10:44 AM PST</span>
            <div className="w-8 h-8 rounded bg-secondary flex items-center justify-center text-xs font-medium text-secondary-foreground">
              Dr
            </div>
          </div>
        </header>

        {/* Content Area */}
        <div className="flex-1 p-8 overflow-y-auto">
          <div className="max-w-5xl mx-auto space-y-8">
            
            <section>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-foreground flex items-center">
                  <AlertTriangle className="w-4 h-4 mr-2 text-warning" /> Action Required
                </h2>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {needsAttention.map((item) => (
                  <div key={item.id} className="bg-card border border-border p-4 rounded-sm shadow-sm hover:border-primary/50 cursor-pointer transition-colors group">
                    <div className="flex justify-between items-start mb-2">
                      <div className="flex items-center space-x-2">
                        <Badge variant="outline" className={`rounded-sm font-normal text-[10px] uppercase bg-background ${item.type.includes('Clarification') ? 'text-warning border-warning/50' : 'text-primary border-primary/50'}`}>
                          {item.type}
                        </Badge>
                        <span className="text-xs font-mono text-muted-foreground">{item.date}</span>
                      </div>
                      <span className="font-mono text-xs">{item.id}</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="font-medium">{item.patient} - {item.product}</span>
                      <span className="text-sm text-muted-foreground mt-1">{item.detail}</span>
                    </div>
                    <div className="mt-4 flex justify-end">
                      <Button variant="ghost" size="sm" className="h-8 px-2 text-primary group-hover:bg-primary/10">
                        Resolve <ChevronRight className="w-4 h-4 ml-1" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-foreground flex items-center">
                  <FileText className="w-4 h-4 mr-2 text-primary" /> Active Cases
                </h2>
                <Button variant="link" size="sm" className="text-muted-foreground">View All</Button>
              </div>
              
              <div className="bg-card border border-border rounded-sm overflow-hidden shadow-sm">
                <table className="w-full text-sm text-left">
                  <thead className="bg-secondary/50 border-b border-border text-xs text-muted-foreground uppercase tracking-wider">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Case</th>
                      <th className="px-4 py-3 font-semibold">Patient</th>
                      <th className="px-4 py-3 font-semibold">Product</th>
                      <th className="px-4 py-3 font-semibold">Stage</th>
                      <th className="px-4 py-3 font-semibold">Est. Delivery</th>
                      <th className="px-4 py-3 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {recentCases.map((c) => (
                      <tr key={c.id} className="hover:bg-muted/50 transition-colors group cursor-pointer">
                        <td className="px-4 py-3 font-mono text-xs">{c.id}</td>
                        <td className="px-4 py-3 font-medium">{c.patient}</td>
                        <td className="px-4 py-3 text-muted-foreground">{c.product}</td>
                        <td className="px-4 py-3">
                          <Badge variant="outline" className="rounded-sm font-normal text-[10px] uppercase bg-background">
                            {c.stage}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-medium text-foreground">{c.due}</span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button variant="ghost" size="sm" className="h-8 px-2 text-muted-foreground group-hover:text-foreground">
                            View <ChevronRight className="w-4 h-4 ml-1" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

          </div>
        </div>
      </main>
    </div>
  );
}