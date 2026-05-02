import React from "react";
import "./_group.css";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, AlertCircle, Clock, ArrowRight, Activity, Info } from "lucide-react";

export function Portal() {
  const kpis = [
    { label: "Open Cases", value: "12", trend: "In production" },
    { label: "Clarifications Pending", value: "2", trend: "Lab needs your reply" },
    { label: "Ready For Review", value: "4", trend: "Please report fit outcome" },
  ];

  const needsAttention = [
    {
      id: "RX-8501",
      patient: "J.M.",
      product: "All-on-4 Provisional",
      issue: "Clarification Needed",
      detail: "Lab needs confirmation on the margin design before milling.",
      urgent: true,
      action: "Reply to Lab"
    },
    {
      id: "RX-8460",
      patient: "S.P.",
      product: "E.max Crown",
      issue: "Fit Outcome Needed",
      detail: "Delivered 3 days ago. Please confirm fit.",
      urgent: false,
      action: "Report Fit"
    }
  ];

  const recentCases = [
    {
      id: "RX-8504",
      patient: "L.B.",
      product: "Zirconia Crown",
      stage: "design",
      due: "Oct 28",
    },
    {
      id: "RX-8495",
      patient: "T.R.",
      product: "PFM Bridge",
      stage: "qa",
      due: "Oct 25",
    },
    {
      id: "RX-8488",
      patient: "K.W.",
      product: "Night Guard",
      stage: "shipping",
      due: "Oct 23",
    }
  ];

  return (
    <div className="pulse-theme min-h-screen bg-background text-foreground p-8 flex justify-center">
      <div className="max-w-4xl w-full space-y-8 animate-fade-in-up">
        {/* Header */}
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Welcome, Dr. Chen</h1>
            <p className="text-muted-foreground text-sm mt-1">Here is the status of your active cases.</p>
          </div>
          <Button className="bg-foreground text-background hover:bg-foreground/90">
            <Plus className="w-4 h-4 mr-2" />
            Submit New Case
          </Button>
        </header>

        {/* Hero: The Single Most Urgent Thing */}
        <section>
          <Card className="border-destructive/30 bg-destructive/5 shadow-sm urgent-ring animate-pulse-subtle">
            <CardContent className="p-8 flex items-center justify-between">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-destructive font-medium text-sm">
                  <AlertCircle className="w-4 h-4" />
                  ACTION REQUIRED
                </div>
                <h2 className="text-3xl font-semibold tracking-tight">Production blocked for RX-8501</h2>
                <p className="text-muted-foreground max-w-xl">
                  The lab has a question about the margin design for J.M.'s All-on-4 Provisional. Production is paused until we hear from you.
                </p>
              </div>
              <Button variant="destructive" size="lg" className="shrink-0">
                Review & Reply
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </CardContent>
          </Card>
        </section>

        <section>
          <h3 className="text-lg font-medium mb-4 text-muted-foreground">Overview</h3>
          <div className="grid grid-cols-3 gap-6">
            {kpis.map((kpi, i) => (
              <div key={i} className="border-t pt-3">
                <p className="text-xs text-muted-foreground mb-1 font-medium tracking-wide uppercase">{kpi.label}</p>
                <p className="text-2xl font-semibold">{kpi.value}</p>
                <p className="text-xs text-muted-foreground mt-1">{kpi.trend}</p>
              </div>
            ))}
          </div>
        </section>

        <div className="grid grid-cols-2 gap-8 pt-4">
          {/* Needs Attention Column */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium flex items-center gap-2">
              <Activity className="w-4 h-4 text-muted-foreground" />
              Needs Attention
            </h3>
            <div className="space-y-3">
              {needsAttention.map((item) => (
                <Card key={item.id} className={`transition-colors hover:bg-muted/50 ${item.urgent ? 'border-destructive/20 border-l-2 border-l-destructive' : ''}`}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm">{item.id}</span>
                          <span className="text-muted-foreground text-sm">•</span>
                          <span className="text-sm font-medium">{item.patient}</span>
                        </div>
                        <div className="text-sm text-muted-foreground mt-0.5">{item.product}</div>
                      </div>
                      {item.urgent && (
                        <Badge variant="destructive" className="h-5 px-1.5 text-[10px] uppercase font-bold tracking-wider">Urgent</Badge>
                      )}
                    </div>
                    <div className="bg-background rounded p-3 text-sm border border-border/50 mb-3">
                      <div className="font-medium text-foreground mb-1 flex items-center gap-1.5">
                        <Info className="w-3.5 h-3.5 text-muted-foreground" />
                        {item.issue}
                      </div>
                      <div className="text-muted-foreground">{item.detail}</div>
                    </div>
                    <Button variant="outline" size="sm" className="w-full">{item.action}</Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          {/* Recent Cases Column */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium flex items-center gap-2 text-muted-foreground">
              <Clock className="w-4 h-4" />
              Recent Submissions
            </h3>
            <div className="space-y-3">
              {recentCases.map((caseItem) => (
                <Card key={caseItem.id} className="transition-colors hover:bg-muted/50 shadow-none">
                  <CardContent className="p-4 flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm">{caseItem.id}</span>
                        <span className="text-muted-foreground text-sm">•</span>
                        <span className="text-sm font-medium">{caseItem.patient}</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                        <span>{caseItem.product}</span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          Due {caseItem.due}
                        </span>
                      </div>
                    </div>
                    <Badge variant="secondary" className="capitalize font-medium tracking-wide">
                      {caseItem.stage}
                    </Badge>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
