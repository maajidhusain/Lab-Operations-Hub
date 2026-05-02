import React from "react";
import "./_group.css";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, AlertCircle, Clock, CheckCircle2, MessageSquare, ArrowRight, Activity } from "lucide-react";

export function Admin() {
  const kpis = [
    { label: "Total Open Cases", value: "64", trend: "+3 this week" },
    { label: "Clarifications Pending", value: "8", trend: "Needs dentist reply" },
    { label: "Due Today / Overdue", value: "3", trend: "2 overdue" },
    { label: "Revenue This Month", value: "$84.2k", trend: "98.2% fit rate" },
  ];

  const needsAttention = [
    {
      id: "RX-8492",
      dentist: "Dr. Lin",
      product: "Zirconia Crown",
      patient: "A.K.",
      stage: "design",
      due: "Today",
      urgent: true,
      issue: "Overdue in Design",
    },
    {
      id: "RX-8495",
      dentist: "Dr. Patel",
      product: "PFM Bridge",
      patient: "T.R.",
      stage: "qa",
      due: "Tomorrow",
      urgent: true,
      issue: "Pending QA Approval",
    },
    {
      id: "RX-8501",
      dentist: "Dr. Okafor",
      product: "All-on-4 Provisional",
      patient: "J.M.",
      stage: "milling",
      due: "Oct 24",
      urgent: false,
      issue: "Awaiting Dentist Reply",
    },
  ];

  const activity = [
    { time: "10 min ago", text: "Alex moved RX-8490 to Sintering", type: "stage" },
    { time: "25 min ago", text: "Dr. Chen replied to clarification on RX-8482", type: "message" },
    { time: "1 hr ago", text: "Sarah completed QA for RX-8475", type: "stage" },
    { time: "2 hrs ago", text: "New case RX-8504 submitted by Dr. Lin", type: "new" },
  ];

  return (
    <div className="pulse-theme min-h-screen bg-background text-foreground p-8 flex justify-center">
      <div className="max-w-6xl w-full space-y-8 animate-fade-in-up">
        {/* Header */}
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Crestline Dental Lab</h1>
            <p className="text-muted-foreground text-sm mt-1">Good morning. Here is what needs you right now.</p>
          </div>
          <Button className="bg-foreground text-background hover:bg-foreground/90">
            <Plus className="w-4 h-4 mr-2" />
            New Case
          </Button>
        </header>

        {/* Hero: The Single Most Urgent Thing */}
        <section>
          <Card className="border-destructive/30 bg-destructive/5 shadow-sm urgent-ring animate-pulse-subtle">
            <CardContent className="p-8 flex items-center justify-between">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-destructive font-medium text-sm">
                  <AlertCircle className="w-4 h-4" />
                  CRITICAL ACTION REQUIRED
                </div>
                <h2 className="text-3xl font-semibold tracking-tight">RX-8492 is overdue in Design</h2>
                <p className="text-muted-foreground max-w-2xl">
                  Zirconia Crown for patient A.K. (Dr. Lin) was due to move to milling yesterday. Design needs to be finalized immediately to meet the Friday delivery date.
                </p>
              </div>
              <Button variant="destructive" size="lg" className="shrink-0">
                Review Design Now
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </CardContent>
          </Card>
        </section>

        <div className="grid grid-cols-12 gap-8">
          {/* Main Column */}
          <div className="col-span-8 space-y-8">
            <section>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-medium flex items-center gap-2">
                  <Activity className="w-4 h-4 text-muted-foreground" />
                  Needs Attention
                </h3>
              </div>
              <div className="space-y-3">
                {needsAttention.map((caseItem) => (
                  <Card key={caseItem.id} className={`transition-colors hover:bg-muted/50 ${caseItem.urgent ? 'border-destructive/20 border-l-2 border-l-destructive' : ''}`}>
                    <CardContent className="p-4 flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded bg-muted flex items-center justify-center text-sm font-medium text-muted-foreground shrink-0">
                          {caseItem.patient}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm">{caseItem.id}</span>
                            <span className="text-muted-foreground text-sm">•</span>
                            <span className="text-sm font-medium">{caseItem.product}</span>
                            {caseItem.urgent && (
                              <Badge variant="destructive" className="h-5 px-1.5 text-[10px] uppercase font-bold tracking-wider">Urgent</Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                            <span>{caseItem.dentist}</span>
                            <span>•</span>
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              Due {caseItem.due}
                            </span>
                            <span>•</span>
                            <span className="capitalize">{caseItem.stage}</span>
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-medium text-destructive mb-2">{caseItem.issue}</div>
                        <Button variant="outline" size="sm">Action</Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>

            <section>
              <h3 className="text-lg font-medium mb-4 text-muted-foreground">Key Metrics</h3>
              <div className="grid grid-cols-4 gap-4">
                {kpis.map((kpi, i) => (
                  <div key={i} className="border-t pt-3">
                    <p className="text-xs text-muted-foreground mb-1 font-medium tracking-wide uppercase">{kpi.label}</p>
                    <p className="text-2xl font-semibold">{kpi.value}</p>
                    <p className="text-xs text-muted-foreground mt-1">{kpi.trend}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Sidebar Column */}
          <div className="col-span-4 space-y-8">
            <section>
              <h3 className="text-lg font-medium mb-4 flex items-center gap-2">
                <Clock className="w-4 h-4 text-muted-foreground" />
                Recent Activity
              </h3>
              <Card className="border-none shadow-none bg-transparent">
                <CardContent className="p-0">
                  <div className="space-y-6 border-l border-border ml-2 pl-6 relative">
                    {activity.map((act, i) => (
                      <div key={i} className="relative">
                        <div className="absolute -left-[29px] top-1 w-2 h-2 rounded-full bg-border" />
                        <p className="text-sm text-foreground">{act.text}</p>
                        <p className="text-xs text-muted-foreground mt-1">{act.time}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
