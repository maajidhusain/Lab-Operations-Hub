import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import {
  useGetMe,
  useGetSlaConfig,
  useUpdateSlaConfig,
  getGetSlaConfigQueryKey,
} from "@workspace/api-client-react";
import type { SlaConfig } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { RotateCcw, AlertTriangle, Timer, Save } from "lucide-react";

export function Settings() {
  const { data: me, isLoading } = useGetMe();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [resetting, setResetting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const { data: slaConfig, isLoading: isSlaLoading } = useGetSlaConfig();

  const [slaForm, setSlaForm] = useState<SlaConfig | null>(null);
  const [slaChanged, setSlaChanged] = useState(false);

  useEffect(() => {
    if (slaConfig && !slaForm) {
      setSlaForm(structuredClone(slaConfig));
    }
  }, [slaConfig, slaForm]);

  const updateSlaMutation = useUpdateSlaConfig();

  useEffect(() => {
    if (!isLoading) {
      if (!me) setLocation("/login");
      else if (me.role !== "lab_admin") setLocation("/");
    }
  }, [me, isLoading, setLocation]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48 mb-2" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!me || me.role !== "lab_admin") return null;

  const handleReset = async () => {
    setResetting(true);
    try {
      const base = (import.meta.env.VITE_API_BASE_URL ?? "/api").replace(/\/$/, "");
      const res = await fetch(`${base}/dev/reseed`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.message || `Reset failed (${res.status})`);
      }
      toast({ title: "Demo data reset", description: "All cases and invoices restored to seed state." });
      await queryClient.invalidateQueries();
      setConfirmOpen(false);
    } catch (err) {
      toast({
        title: "Reset failed",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setResetting(false);
    }
  };

  const handleSlaStageChange = (stage: keyof SlaConfig["stageTargetDays"], value: string) => {
    if (!slaForm) return;
    const num = parseInt(value, 10);
    if (isNaN(num) || num < 1) return;
    setSlaForm({
      ...slaForm,
      stageTargetDays: { ...slaForm.stageTargetDays, [stage]: num },
    });
    setSlaChanged(true);
  };

  const handleSlaCategoryChange = (cat: keyof SlaConfig["overallTurnaroundByCategory"], value: string) => {
    if (!slaForm) return;
    const num = parseInt(value, 10);
    if (isNaN(num) || num < 1) return;
    setSlaForm({
      ...slaForm,
      overallTurnaroundByCategory: { ...slaForm.overallTurnaroundByCategory, [cat]: num },
    });
    setSlaChanged(true);
  };

  const handleSlaThresholdChange = (value: string) => {
    if (!slaForm) return;
    const num = parseInt(value, 10);
    if (isNaN(num) || num < 1 || num > 99) return;
    setSlaForm({ ...slaForm, atRiskThresholdPct: num });
    setSlaChanged(true);
  };

  const handleSaveSla = () => {
    if (!slaForm) return;
    updateSlaMutation.mutate(
      { data: slaForm },
      {
        onSuccess: () => {
          toast({ title: "SLA configuration saved" });
          setSlaChanged(false);
          queryClient.invalidateQueries({ queryKey: getGetSlaConfigQueryKey() });
        },
        onError: (err) => {
          toast({
            title: "Save failed",
            description: err instanceof Error ? err.message : "Unknown error",
            variant: "destructive",
          });
        },
      }
    );
  };

  const STAGE_LABELS: Record<string, string> = {
    received: "Received → Production",
    awaiting_clarification: "Awaiting Clarification",
    in_production: "In Production",
    qa: "QA",
  };

  const CATEGORY_LABELS: Record<string, string> = {
    Crown: "Crown",
    Bridge: "Bridge",
    Veneer: "Veneer",
    Implant: "Implant Crown",
    Appliance: "Appliance",
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-2xl">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground mt-1">Manage your lab and demo environment.</p>
      </div>

      {/* SLA Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Timer className="h-5 w-5" />
            SLA Configuration
          </CardTitle>
          <CardDescription>
            Configure turnaround targets for each stage and product category. Cases exceeding these targets will be flagged as at-risk or overdue.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {isSlaLoading || !slaForm ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <>
              <div>
                <h3 className="text-sm font-semibold mb-3 text-muted-foreground uppercase tracking-wider">
                  Stage Target Days
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  {(Object.keys(STAGE_LABELS) as (keyof SlaConfig["stageTargetDays"])[]).map((stage) => (
                    <div key={stage} className="space-y-1">
                      <Label htmlFor={`stage-${stage}`} className="text-xs">{STAGE_LABELS[stage]}</Label>
                      <div className="flex items-center gap-2">
                        <Input
                          id={`stage-${stage}`}
                          type="number"
                          min={1}
                          step={1}
                          className="h-8 text-sm"
                          value={slaForm.stageTargetDays[stage]}
                          onChange={(e) => handleSlaStageChange(stage, e.target.value)}
                        />
                        <span className="text-xs text-muted-foreground shrink-0">days</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold mb-3 text-muted-foreground uppercase tracking-wider">
                  Overall Turnaround by Product Category
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  {(Object.keys(CATEGORY_LABELS) as (keyof SlaConfig["overallTurnaroundByCategory"])[]).map((cat) => (
                    <div key={cat} className="space-y-1">
                      <Label htmlFor={`cat-${cat}`} className="text-xs">{CATEGORY_LABELS[cat]}</Label>
                      <div className="flex items-center gap-2">
                        <Input
                          id={`cat-${cat}`}
                          type="number"
                          min={1}
                          step={1}
                          className="h-8 text-sm"
                          value={slaForm.overallTurnaroundByCategory[cat]}
                          onChange={(e) => handleSlaCategoryChange(cat, e.target.value)}
                        />
                        <span className="text-xs text-muted-foreground shrink-0">days</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold mb-3 text-muted-foreground uppercase tracking-wider">
                  At-Risk Threshold
                </h3>
                <div className="flex items-center gap-3 max-w-xs">
                  <Input
                    type="number"
                    min={1}
                    max={99}
                    step={1}
                    className="h-8 text-sm"
                    value={slaForm.atRiskThresholdPct}
                    onChange={(e) => handleSlaThresholdChange(e.target.value)}
                  />
                  <span className="text-xs text-muted-foreground shrink-0">% of overall turnaround remaining</span>
                </div>
                <p className="text-xs text-muted-foreground mt-1.5">
                  Cases will be flagged "at risk" when {slaForm.atRiskThresholdPct}% or less of the overall turnaround time remains.
                </p>
              </div>

              <Button
                onClick={handleSaveSla}
                disabled={!slaChanged || updateSlaMutation.isPending}
                className="w-full sm:w-auto"
              >
                <Save className="h-4 w-4 mr-2" />
                {updateSlaMutation.isPending ? "Saving…" : "Save SLA Configuration"}
              </Button>
            </>
          )}
        </CardContent>
      </Card>

      {/* Demo data reset */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <RotateCcw className="h-5 w-5" />
            Demo Data
          </CardTitle>
          <CardDescription>
            Restore all cases, invoices, dentists, and outcomes to the original seed state. Useful before a fresh demo run.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!confirmOpen ? (
            <Button variant="outline" onClick={() => setConfirmOpen(true)}>
              <RotateCcw className="h-4 w-4 mr-2" />
              Reset Demo Data
            </Button>
          ) : (
            <div className="rounded-md border border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-900 p-4 space-y-3">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                <div className="text-sm">
                  <p className="font-medium text-amber-900 dark:text-amber-100">This will replace all current data.</p>
                  <p className="text-amber-800 dark:text-amber-200 mt-1">
                    Every case, invoice, message, and outcome will be deleted and recreated from the seed. This cannot be undone.
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="destructive"
                  onClick={handleReset}
                  disabled={resetting}
                >
                  {resetting ? "Resetting…" : "Yes, reset everything"}
                </Button>
                <Button variant="ghost" onClick={() => setConfirmOpen(false)} disabled={resetting}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
