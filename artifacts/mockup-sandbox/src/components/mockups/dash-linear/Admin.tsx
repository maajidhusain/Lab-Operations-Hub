import React from 'react';
import './_group.css';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Search, Plus, Clock, AlertCircle, CheckCircle2, ChevronRight } from 'lucide-react';

const KPIData = [
  { label: 'TOTAL OPEN CASES', value: '64', trend: null },
  { label: 'CLARIFICATIONS PENDING', value: '12', trend: '+2' },
  { label: 'DUE TODAY / OVERDUE', value: '8 / 3', trend: null, alert: true },
  { label: 'REVENUE THIS MONTH', value: '$84,250', trend: '98.2% Fit Rate' },
];

const NeedsAttentionCases = [
  { id: 'CS-8902', dentist: 'Dr. Lin', product: 'Zirconia Crown', patient: 'J.M.', stage: 'design', due: 'Today', clarification: true },
  { id: 'CS-8905', dentist: 'Dr. Patel', product: 'E.max Crown', patient: 'A.K.', stage: 'milling', due: 'Tomorrow', clarification: false },
  { id: 'CS-8899', dentist: 'Dr. Okafor', product: 'PFM Bridge', patient: 'T.R.', stage: 'finishing', due: 'Overdue', clarification: false },
  { id: 'CS-8910', dentist: 'Dr. Lin', product: 'Night Guard', patient: 'S.W.', stage: 'qa', due: 'Today', clarification: false },
];

const TimelineActivity = [
  { user: 'Sarah T.', action: 'moved CS-8905 to Milling', time: '10:42 AM' },
  { user: 'Mike R.', action: 'requested clarification on CS-8902', time: '09:15 AM' },
  { user: 'Dr. Chen', action: 'approved design for CS-8888', time: '08:30 AM' },
  { user: 'System', action: 'auto-assigned CS-8912 to Design Queue', time: '08:05 AM' },
];

const StageColors: Record<string, string> = {
  design: 'bg-blue-400',
  milling: 'bg-amber-400',
  finishing: 'bg-purple-400',
  qa: 'bg-teal-400',
  shipping: 'bg-green-400',
};

export function Admin() {
  return (
    <div className="dash-linear min-h-screen bg-background text-foreground font-sans p-8 flex flex-col gap-8">
      {/* Header */}
      <header className="flex items-end justify-between border-b border-border pb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Crestline Dental Lab</h1>
          <p className="text-sm text-muted-foreground font-mono mt-1">OPERATIONS DASHBOARD // ALL QUEUES</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input 
              type="text" 
              placeholder="Search cases..." 
              className="h-9 w-64 border border-border bg-transparent pl-9 pr-4 text-sm font-mono focus:outline-none focus:ring-1 focus:ring-ring placeholder:text-muted-foreground"
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
              <kbd className="font-mono text-[10px] text-muted-foreground border border-border px-1">⌘</kbd>
              <kbd className="font-mono text-[10px] text-muted-foreground border border-border px-1">K</kbd>
            </div>
          </div>
          <Button className="h-9 px-4 bg-primary text-primary-foreground font-mono text-xs hover:bg-primary/90 flex items-center gap-2">
            <Plus className="w-3 h-3" />
            NEW CASE
            <kbd className="font-mono text-[10px] text-muted-foreground opacity-70 ml-2 border border-primary-foreground/20 px-1">N</kbd>
          </Button>
        </div>
      </header>

      {/* KPIs */}
      <div className="grid grid-cols-4 gap-px bg-border">
        {KPIData.map((kpi, i) => (
          <div key={i} className="bg-background p-5 border border-transparent hover:border-border transition-colors">
            <div className="text-[10px] font-mono text-muted-foreground mb-3 flex items-center justify-between">
              {kpi.label}
              {kpi.alert && <div className="w-1.5 h-1.5 bg-destructive rounded-full" />}
            </div>
            <div className="flex items-baseline gap-3">
              <span className="text-3xl font-semibold tracking-tighter">{kpi.value}</span>
              {kpi.trend && (
                <span className="text-xs font-mono text-muted-foreground">{kpi.trend}</span>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-8">
        {/* Needs Attention */}
        <div className="col-span-2 flex flex-col">
          <div className="flex items-center justify-between border-b border-border pb-3 mb-4">
            <h2 className="text-sm font-semibold tracking-tight uppercase">Needs Attention</h2>
            <Badge variant="outline" className="font-mono text-[10px] bg-transparent border-border text-foreground">
              {NeedsAttentionCases.length} ITEMS
            </Badge>
          </div>
          
          <div className="flex flex-col border border-border">
            {/* Table Header */}
            <div className="grid grid-cols-12 gap-4 p-3 border-b border-border bg-secondary/50 text-[10px] font-mono text-muted-foreground">
              <div className="col-span-2">CASE ID</div>
              <div className="col-span-2">DENTIST</div>
              <div className="col-span-3">PRODUCT</div>
              <div className="col-span-1">PT</div>
              <div className="col-span-2">STAGE</div>
              <div className="col-span-2 text-right">DUE</div>
            </div>
            {/* Table Rows */}
            {NeedsAttentionCases.map((caseItem, i) => (
              <div key={caseItem.id} className={`grid grid-cols-12 gap-4 p-3 items-center text-sm border-b border-border last:border-0 hover:bg-secondary/20 cursor-pointer ${caseItem.clarification ? 'bg-[hsl(var(--accent))]/5' : ''}`}>
                <div className="col-span-2 font-mono text-xs flex items-center gap-2">
                  {caseItem.clarification && <div className="w-1.5 h-1.5 bg-[hsl(var(--accent))]" />}
                  {caseItem.id}
                </div>
                <div className="col-span-2">{caseItem.dentist}</div>
                <div className="col-span-3 text-muted-foreground">{caseItem.product}</div>
                <div className="col-span-1 font-mono text-xs">{caseItem.patient}</div>
                <div className="col-span-2 flex items-center gap-2">
                  <div className={`w-1.5 h-1.5 rounded-full ${StageColors[caseItem.stage] || 'bg-gray-400'}`} />
                  <span className="capitalize text-xs text-muted-foreground">{caseItem.stage}</span>
                </div>
                <div className={`col-span-2 text-right font-mono text-xs ${caseItem.due === 'Overdue' ? 'text-destructive' : ''}`}>
                  {caseItem.due}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Timeline */}
        <div className="col-span-1 flex flex-col">
          <div className="flex items-center justify-between border-b border-border pb-3 mb-4">
            <h2 className="text-sm font-semibold tracking-tight uppercase">Recent Activity</h2>
          </div>
          <div className="flex flex-col border border-border p-4 gap-6">
            {TimelineActivity.map((activity, i) => (
              <div key={i} className="flex gap-4 relative">
                {i !== TimelineActivity.length - 1 && (
                  <div className="absolute left-1 top-4 bottom-[-24px] w-px bg-border" />
                )}
                <div className="w-2 h-2 mt-1.5 rounded-full border border-foreground bg-background z-10" />
                <div className="flex flex-col gap-1">
                  <div className="text-sm">
                    <span className="font-semibold">{activity.user}</span>{' '}
                    <span className="text-muted-foreground">{activity.action}</span>
                  </div>
                  <div className="text-[10px] font-mono text-muted-foreground">{activity.time}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}