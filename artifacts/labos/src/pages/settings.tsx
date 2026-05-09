import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import {
  useGetMe,
  useGetSlaConfig,
  useUpdateSlaConfig,
  getGetSlaConfigQueryKey,
  useGetNotificationPrefs,
  useUpdateNotificationPrefs,
  getGetNotificationPrefsQueryKey,
  useListDentists,
  useUpdateDentist,
  getListDentistsQueryKey,
  useGetLabSettings,
  useUpdateLabSettings,
  getGetLabSettingsQueryKey,
  clearCsrfToken,
} from "@workspace/api-client-react";
import type {
  SlaConfig,
  NotificationPrefs,
  LabSettings,
  UpdateLabSettingsBody,
} from "@workspace/api-client-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { RotateCcw, AlertTriangle, Timer, Save, Bell, Truck } from "lucide-react";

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

  const { data: dentists, isLoading: isDentistsLoading } = useListDentists();
  const [dentistOverrides, setDentistOverrides] = useState<Record<number, string>>({});
  const [dentistOverridesInit, setDentistOverridesInit] = useState(false);
  const updateDentistMutation = useUpdateDentist();
  const [savingDentistId, setSavingDentistId] = useState<number | null>(null);

  useEffect(() => {
    if (dentists && !dentistOverridesInit) {
      const init: Record<number, string> = {};
      for (const d of dentists) {
        const v = d.slaOverrides?.overallTurnaroundDays;
        init[d.id] = v != null ? String(v) : "";
      }
      setDentistOverrides(init);
      setDentistOverridesInit(true);
    }
  }, [dentists, dentistOverridesInit]);

  const handleSaveDentistOverride = (id: number) => {
    const raw = dentistOverrides[id]?.trim() ?? "";
    let body: { slaOverrides: { overallTurnaroundDays: number } | null };
    if (raw === "") {
      body = { slaOverrides: null };
    } else {
      const num = Number(raw);
      if (!Number.isFinite(num) || !Number.isInteger(num) || num < 1) {
        toast({
          title: "Invalid override",
          description: "Turnaround days must be a positive whole number.",
          variant: "destructive",
        });
        return;
      }
      body = { slaOverrides: { overallTurnaroundDays: num } };
    }
    setSavingDentistId(id);
    updateDentistMutation.mutate(
      { id, data: body },
      {
        onSuccess: () => {
          toast({ title: "Per-client SLA override saved" });
          queryClient.invalidateQueries({ queryKey: getListDentistsQueryKey() });
        },
        onError: (err) => {
          toast({
            title: "Save failed",
            description: err instanceof Error ? err.message : "Unknown error",
            variant: "destructive",
          });
        },
        onSettled: () => setSavingDentistId(null),
      },
    );
  };

  const { data: labSettings, isLoading: isLabSettingsLoading } = useGetLabSettings();
  const [labForm, setLabForm] = useState<UpdateLabSettingsBody | null>(null);
  const [labChanged, setLabChanged] = useState(false);
  const updateLabSettingsMutation = useUpdateLabSettings();

  useEffect(() => {
    if (labSettings && !labForm) {
      setLabForm({
        shippingCarrier: labSettings.shippingCarrier ?? null,
        shippingAccountNumber: labSettings.shippingAccountNumber ?? null,
        returnAddressLine1: labSettings.returnAddressLine1 ?? null,
        returnAddressLine2: labSettings.returnAddressLine2 ?? null,
        returnCity: labSettings.returnCity ?? null,
        returnState: labSettings.returnState ?? null,
        returnZip: labSettings.returnZip ?? null,
        returnCountry: labSettings.returnCountry ?? null,
        returnContactPhone: labSettings.returnContactPhone ?? null,
      });
    }
  }, [labSettings, labForm]);

  const setLabField = <K extends keyof UpdateLabSettingsBody>(k: K, v: UpdateLabSettingsBody[K]) => {
    setLabForm((prev) => (prev ? { ...prev, [k]: v } : prev));
    setLabChanged(true);
  };

  const handleSaveLabSettings = () => {
    if (!labForm) return;
    const payload: UpdateLabSettingsBody = {};
    for (const [k, v] of Object.entries(labForm)) {
      const trimmed = typeof v === "string" ? v.trim() : v;
      (payload as Record<string, unknown>)[k] = trimmed === "" ? null : trimmed;
    }
    updateLabSettingsMutation.mutate(
      { data: payload },
      {
        onSuccess: () => {
          toast({ title: "Shipping settings saved" });
          setLabChanged(false);
          queryClient.invalidateQueries({ queryKey: getGetLabSettingsQueryKey() });
        },
        onError: (err) => {
          toast({
            title: "Save failed",
            description: err instanceof Error ? err.message : "Unknown error",
            variant: "destructive",
          });
        },
      },
    );
  };

  const { data: notifPrefs, isLoading: isNotifLoading } = useGetNotificationPrefs();
  const [notifForm, setNotifForm] = useState<NotificationPrefs | null>(null);
  const [notifChanged, setNotifChanged] = useState(false);
  const updateNotifMutation = useUpdateNotificationPrefs();

  useEffect(() => {
    if (notifPrefs && !notifForm) {
      setNotifForm(structuredClone(notifPrefs));
    }
  }, [notifPrefs, notifForm]);

  const handleSaveNotif = () => {
    if (!notifForm) return;
    updateNotifMutation.mutate(
      { data: notifForm },
      {
        onSuccess: () => {
          toast({ title: "Notification preferences saved" });
          setNotifChanged(false);
          queryClient.invalidateQueries({
            queryKey: getGetNotificationPrefsQueryKey(),
          });
        },
        onError: (err) => {
          toast({
            title: "Save failed",
            description: err instanceof Error ? err.message : "Unknown error",
            variant: "destructive",
          });
        },
      },
    );
  };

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
      const csrfBase = base.replace(/\/api$/, "");
      const csrfTokenRes = await fetch(`${csrfBase}/api/auth/csrf-token`, { credentials: "include" });
      const csrfData = csrfTokenRes.ok ? (await csrfTokenRes.json() as { token: string }) : null;
      clearCsrfToken();
      const res = await fetch(`${base}/dev/reseed`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(csrfData ? { "X-CSRF-Token": csrfData.token } : {}),
        },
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

      {/* Per-client SLA overrides */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Timer className="h-5 w-5" />
            Per-Client SLA Overrides
          </CardTitle>
          <CardDescription>
            Override the overall turnaround target (in days) for individual dentist
            practices. Leave blank to fall back to the lab default for that case's
            product category.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {isDentistsLoading || !dentistOverridesInit ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : !dentists || dentists.length === 0 ? (
            <p className="text-sm text-muted-foreground">No dentist clients yet.</p>
          ) : (
            <div className="space-y-2">
              {dentists.map((d) => {
                const current = dentistOverrides[d.id] ?? "";
                const initial =
                  d.slaOverrides?.overallTurnaroundDays != null
                    ? String(d.slaOverrides.overallTurnaroundDays)
                    : "";
                const dirty = current.trim() !== initial;
                const isSaving = savingDentistId === d.id;
                return (
                  <div
                    key={d.id}
                    className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 border rounded-md p-3"
                    data-testid={`dentist-sla-override-row-${d.id}`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">
                        {d.practiceName}
                      </div>
                      <div className="text-xs text-muted-foreground truncate">
                        {d.dentistName}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        min={1}
                        step={1}
                        placeholder="Default"
                        className="h-8 w-24 text-sm"
                        value={current}
                        onChange={(e) =>
                          setDentistOverrides((prev) => ({
                            ...prev,
                            [d.id]: e.target.value,
                          }))
                        }
                        data-testid={`input-dentist-sla-${d.id}`}
                      />
                      <span className="text-xs text-muted-foreground shrink-0">
                        days
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!dirty || isSaving}
                        onClick={() => handleSaveDentistOverride(d.id)}
                        data-testid={`button-save-dentist-sla-${d.id}`}
                      >
                        {isSaving ? "Saving…" : "Save"}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Shipping & Return Address */}
      <Card data-testid="card-shipping-settings">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Truck className="h-5 w-5" />
            Shipping Account & Return Address
          </CardTitle>
          <CardDescription>
            Used to print prepaid shipping labels for physical-impression cases.
            Dentists download a label addressed to your lab; you provide the
            carrier and account number that will be billed.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLabSettingsLoading || !labForm ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Carrier</Label>
                  <Select
                    value={labForm.shippingCarrier ?? "_none"}
                    onValueChange={(v) =>
                      setLabField(
                        "shippingCarrier",
                        v === "_none" ? null : (v as "FedEx" | "UPS" | "USPS"),
                      )
                    }
                  >
                    <SelectTrigger className="h-9 text-sm" data-testid="select-shipping-carrier">
                      <SelectValue placeholder="Select carrier" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_none">— None —</SelectItem>
                      <SelectItem value="FedEx">FedEx</SelectItem>
                      <SelectItem value="UPS">UPS</SelectItem>
                      <SelectItem value="USPS">USPS</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Account Number</Label>
                  <Input
                    className="h-9 text-sm"
                    value={labForm.shippingAccountNumber ?? ""}
                    onChange={(e) => setLabField("shippingAccountNumber", e.target.value)}
                    placeholder="e.g. 123456789"
                    data-testid="input-shipping-account"
                  />
                </div>
              </div>

              <div className="pt-2">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
                  Return Address (Lab)
                </h4>
                <div className="space-y-2">
                  <Input
                    className="h-9 text-sm"
                    placeholder="Address line 1"
                    value={labForm.returnAddressLine1 ?? ""}
                    onChange={(e) => setLabField("returnAddressLine1", e.target.value)}
                    data-testid="input-return-line1"
                  />
                  <Input
                    className="h-9 text-sm"
                    placeholder="Address line 2 (optional)"
                    value={labForm.returnAddressLine2 ?? ""}
                    onChange={(e) => setLabField("returnAddressLine2", e.target.value)}
                    data-testid="input-return-line2"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <Input
                      className="h-9 text-sm"
                      placeholder="City"
                      value={labForm.returnCity ?? ""}
                      onChange={(e) => setLabField("returnCity", e.target.value)}
                      data-testid="input-return-city"
                    />
                    <Input
                      className="h-9 text-sm"
                      placeholder="State"
                      value={labForm.returnState ?? ""}
                      onChange={(e) => setLabField("returnState", e.target.value)}
                      data-testid="input-return-state"
                    />
                    <Input
                      className="h-9 text-sm"
                      placeholder="ZIP"
                      value={labForm.returnZip ?? ""}
                      onChange={(e) => setLabField("returnZip", e.target.value)}
                      data-testid="input-return-zip"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      className="h-9 text-sm"
                      placeholder="Country (default USA)"
                      value={labForm.returnCountry ?? ""}
                      onChange={(e) => setLabField("returnCountry", e.target.value)}
                      data-testid="input-return-country"
                    />
                    <Input
                      className="h-9 text-sm"
                      placeholder="Contact phone"
                      value={labForm.returnContactPhone ?? ""}
                      onChange={(e) => setLabField("returnContactPhone", e.target.value)}
                      data-testid="input-return-phone"
                    />
                  </div>
                </div>
              </div>

              <Button
                onClick={handleSaveLabSettings}
                disabled={!labChanged || updateLabSettingsMutation.isPending}
                className="w-full sm:w-auto"
                data-testid="button-save-shipping"
              >
                <Save className="h-4 w-4 mr-2" />
                {updateLabSettingsMutation.isPending ? "Saving…" : "Save Shipping Settings"}
              </Button>
            </>
          )}
        </CardContent>
      </Card>

      {/* Notification Preferences */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5" />
            SLA Alert Notifications
          </CardTitle>
          <CardDescription>
            Choose how the lab is notified when a case becomes at-risk or overdue.
            Duplicate alerts for the same case are suppressed for 24 hours.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {isNotifLoading || !notifForm ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-sm font-medium">In-app alerts</Label>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Show new SLA alerts in the bell icon at the top of the dashboard.
                  </p>
                </div>
                <Switch
                  checked={notifForm.inAppEnabled}
                  onCheckedChange={(v) => {
                    setNotifForm({ ...notifForm, inAppEnabled: v });
                    setNotifChanged(true);
                  }}
                  data-testid="switch-in-app-enabled"
                />
              </div>

              <div>
                <Label htmlFor="recheck-interval" className="text-sm font-medium">
                  Recheck interval
                </Label>
                <p className="text-xs text-muted-foreground mt-0.5 mb-2">
                  How often the background scheduler re-evaluates SLA status.
                </p>
                <div className="flex items-center gap-2 max-w-xs">
                  <Input
                    id="recheck-interval"
                    type="number"
                    min={1}
                    max={1440}
                    step={1}
                    className="h-8 text-sm"
                    value={notifForm.recheckIntervalMinutes}
                    onChange={(e) => {
                      const v = parseInt(e.target.value, 10);
                      if (isNaN(v) || v < 1 || v > 1440) return;
                      setNotifForm({ ...notifForm, recheckIntervalMinutes: v });
                      setNotifChanged(true);
                    }}
                    data-testid="input-recheck-interval"
                  />
                  <span className="text-xs text-muted-foreground shrink-0">
                    minutes
                  </span>
                </div>
              </div>

              <Button
                onClick={handleSaveNotif}
                disabled={!notifChanged || updateNotifMutation.isPending}
                className="w-full sm:w-auto"
                data-testid="button-save-notifications"
              >
                <Save className="h-4 w-4 mr-2" />
                {updateNotifMutation.isPending
                  ? "Saving…"
                  : "Save Notification Preferences"}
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
