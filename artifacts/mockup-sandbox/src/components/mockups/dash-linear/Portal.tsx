import React from 'react';
import './_group.css';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Plus, ArrowRight, FileText } from 'lucide-react';

const KPIData = [
  { label: 'CASES IN PRODUCTION', value: '14' },
  { label: 'CLARIFICATIONS PENDING', value: '2', alert: true },
  { label: 'READY FOR REVIEW', value: '3' },
];

const NeedsAttentionCases = [
  { id: 'CS-8902', product: 'Zirconia Crown', patient: 'J.M.', type: 'Clarification', message: 'Margin unclear on distal aspect.', date: 'Today' },
  { id: 'CS-8885', product: 'Full Denture', patient: 'R.L.', type: 'Fit Review', message: 'Please report try-in fit outcome.', date: 'Yesterday' },
];

const RecentCases = [
  { id: 'CS-8914', product: 'E.max Crown', patient: 'P.K.', stage: 'design', due: 'Oct 24' },
  { id: 'CS-8910', product: 'Night Guard', patient: 'S.W.', stage: 'qa', due: 'Oct 22' },
  { id: 'CS-8908', product: 'Implant Abutment', patient: 'M.B.', stage: 'milling', due: 'Oct 23' },
  { id: 'CS-8899', product: 'PFM Bridge', patient: 'T.R.', stage: 'finishing', due: 'Oct 21' },
  { id: 'CS-8890', product: 'Veneers', patient: 'A.D.', stage: 'shipping', due: 'Oct 20' },
];

const StageColors: Record<string, string> = {
  design: 'bg-blue-400',
  milling: 'bg-amber-400',
  finishing: 'bg-purple-400',
  qa: 'bg-teal-400',
  shipping: 'bg-green-400',
};

export function Portal() {
  return (
    <div className="dash-linear min-h-screen bg-background text-foreground font-sans p-8 flex flex-col gap-8 max-w-5xl mx-auto">
      {/* Header */}
      <header className="flex items-end justify-between border-b border-border pb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Welcome, Dr. Chen</h1>
          <p className="text-sm text-muted-foreground font-mono mt-1">CRESTLINE DENTAL LAB // PORTAL</p>
        </div>
        <div className="flex items-center gap-4">
          <Button className="h-9 px-4 bg-primary text-primary-foreground font-mono text-xs hover:bg-primary/90 flex items-center gap-2">
            <Plus className="w-3 h-3" />
            SUBMIT NEW CASE
            <kbd className="font-mono text-[10px] text-muted-foreground opacity-70 ml-2 border border-primary-foreground/20 px-1">N</kbd>
          </Button>
        </div>
      </header>

      {/* KPIs */}
      <div className="grid grid-cols-3 gap-px bg-border">
        {KPIData.map((kpi, i) => (
          <div key={i} className="bg-background p-5 border border-transparent hover:border-border transition-colors">
            <div className="text-[10px] font-mono text-muted-foreground mb-3 flex items-center justify-between">
              {kpi.label}
              {kpi.alert && <div className="w-1.5 h-1.5 bg-[hsl(var(--accent))]" />}
            </div>
            <div className="text-3xl font-semibold tracking-tighter">{kpi.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-8">
        {/* Needs Attention */}
        <div className="flex flex-col">
          <div className="flex items-center justify-between border-b border-border pb-3 mb-4">
            <h2 className="text-sm font-semibold tracking-tight uppercase">Action Required</h2>
            <Badge variant="outline" className="font-mono text-[10px] bg-[hsl(var(--accent))]/10 border-[hsl(var(--accent))]/20 text-[hsl(var(--accent-foreground))]">
              {NeedsAttentionCases.length} PENDING
            </Badge>
          </div>
          
          <div className="flex flex-col gap-3">
            {NeedsAttentionCases.map((item) => (
              <div key={item.id} className="border border-border p-4 hover:border-foreground/20 transition-colors cursor-pointer group">
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className={`w-1.5 h-1.5 ${item.type === 'Clarification' ? 'bg-[hsl(var(--accent))]' : 'bg-blue-400'}`} />
                    <span className="font-mono text-xs">{item.id}</span>
                    <span className="text-xs text-muted-foreground font-mono">[{item.patient}]</span>
                  </div>
                  <span className="text-[10px] font-mono text-muted-foreground">{item.date}</span>
                </div>
                <h3 className="text-sm font-medium mb-1">{item.product}</h3>
                <p className="text-sm text-muted-foreground mb-3">{item.message}</p>
                <div className="flex items-center text-xs font-mono group-hover:text-[hsl(var(--accent))] transition-colors">
                  RESPOND <ArrowRight className="w-3 h-3 ml-1" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Cases */}
        <div className="flex flex-col">
          <div className="flex items-center justify-between border-b border-border pb-3 mb-4">
            <h2 className="text-sm font-semibold tracking-tight uppercase">Recent Submissions</h2>
            <Button variant="ghost" className="h-auto p-0 font-mono text-[10px] text-muted-foreground hover:text-foreground hover:bg-transparent">
              VIEW ALL <ArrowRight className="w-3 h-3 ml-1" />
            </Button>
          </div>
          
          <div className="flex flex-col border border-border">
            <div className="grid grid-cols-12 gap-4 p-3 border-b border-border bg-secondary/50 text-[10px] font-mono text-muted-foreground">
              <div className="col-span-3">CASE ID</div>
              <div className="col-span-1">PT</div>
              <div className="col-span-4">PRODUCT</div>
              <div className="col-span-2">STAGE</div>
              <div className="col-span-2 text-right">DUE</div>
            </div>
            {RecentCases.map((caseItem) => (
              <div key={caseItem.id} className="grid grid-cols-12 gap-4 p-3 items-center text-sm border-b border-border last:border-0 hover:bg-secondary/20 cursor-pointer">
                <div className="col-span-3 font-mono text-xs flex items-center gap-2">
                  <FileText className="w-3 h-3 text-muted-foreground" />
                  {caseItem.id}
                </div>
                <div className="col-span-1 font-mono text-xs">{caseItem.patient}</div>
                <div className="col-span-4 text-muted-foreground">{caseItem.product}</div>
                <div className="col-span-2 flex items-center gap-2">
                  <div className={`w-1.5 h-1.5 rounded-full ${StageColors[caseItem.stage] || 'bg-gray-400'}`} />
                  <span className="capitalize text-xs text-muted-foreground">{caseItem.stage}</span>
                </div>
                <div className="col-span-2 text-right font-mono text-xs">
                  {caseItem.due}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}