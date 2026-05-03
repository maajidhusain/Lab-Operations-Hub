import { useGetCase, useListCaseMessages, useSendCaseMessage, useAdvanceCase, useAssignCase, useSendClarification, useCreateRemake, useListUsers, useGetMe, useGetLabSettings, getGetCaseQueryKey, getGetLabSettingsQueryKey, getListCaseMessagesQueryKey, getGetCaseQueryOptions, RemakeReasonCode, type AppliedPreference } from "@workspace/api-client-react";
import { Link, useLocation } from "wouter";
import { useEffect, useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useQueryClient } from "@tanstack/react-query";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Send, FileText, Activity, MessageSquare, Plus, AlertCircle, RefreshCw, BookOpen, CheckCircle2, XCircle, AlertTriangle, Timer, GitCommitHorizontal, Download } from "lucide-react";
import { StageTimeline } from "@/components/stage-timeline";
import { ToothChart, ToothChartSummary } from "@/components/tooth-chart";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

const REMAKE_REASONS = [
  { code: "poor_impression", label: "Poor Impression / Scan" },
  { code: "bite_issue", label: "Bite Issue" },
  { code: "shade_mismatch", label: "Shade Mismatch" },
  { code: "fit_proximal", label: "Fit \u2013 Proximal" },
  { code: "fit_occlusal", label: "Fit \u2013 Occlusal" },
  { code: "fracture_breakage", label: "Fracture / Breakage" },
  { code: "patient_preference", label: "Patient Preference" },
  { code: "lab_error", label: "Lab Error" },
  { code: "open_margin", label: "Open Margin" },
  { code: "open_contact", label: "Open Contact" },
  { code: "other", label: "Other" },
];

const REMAKE_REASON_LABEL: Record<string, string> = Object.fromEntries(
  REMAKE_REASONS.map((r) => [r.code, r.label]),
);

export function CaseDetail({ id }: { id: number }) {
  const { data: me, isLoading: isMeLoading } = useGetMe();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!isMeLoading) {
      if (!me) setLocation("/login");
      else if (me.role === "dentist") setLocation("/portal");
    }
  }, [me, isMeLoading, setLocation]);

  const { data: detail, isLoading } = useGetCase(id, { query: { queryKey: getGetCaseQueryKey(id), enabled: !!id && (!me || me.role !== 'dentist') }});
  const { data: labSettings } = useGetLabSettings({ query: { queryKey: getGetLabSettingsQueryKey(), enabled: !!me && me.role !== "dentist" } });
  const isAwaitingClarification = detail?.case.stage === "awaiting_clarification";
  const messagesQuery = useListCaseMessages(id, {
    query: {
      queryKey: getListCaseMessagesQueryKey(id),
      enabled: !!id && (!me || me.role !== 'dentist'),
      refetchInterval: isAwaitingClarification ? 5000 : false,
      refetchIntervalInBackground: false,
    },
  });
  const messages = messagesQuery.data ?? [];
  const messagesUpdatedAt = messagesQuery.dataUpdatedAt;
  const { data: users } = useListUsers();

  const assignCase = useAssignCase();
  const advanceCase = useAdvanceCase();
  const createRemake = useCreateRemake();

  const [remakeModalOpen, setRemakeModalOpen] = useState(false);
  const [remakeReasonCode, setRemakeReasonCode] = useState<RemakeReasonCode | "">("");
  const [remakeReasonNote, setRemakeReasonNote] = useState("");

  const initializedRef = useRef(false);
  const lastSeenMessageIdRef = useRef<number | null>(null);
  useEffect(() => {
    if (!messagesUpdatedAt) return;
    const latestId = messages.length > 0 ? messages[messages.length - 1].id : null;
    if (!initializedRef.current) {
      initializedRef.current = true;
      lastSeenMessageIdRef.current = latestId;
      return;
    }
    if (latestId === lastSeenMessageIdRef.current) return;
    const prevId = lastSeenMessageIdRef.current ?? 0;
    const newMessages = messages.filter((m) => m.id > prevId);
    const dentistReply = newMessages.find((m) => m.senderRole === "dentist");
    lastSeenMessageIdRef.current = latestId;
    if (dentistReply && isAwaitingClarification) {
      toast({
        title: "Dentist replied",
        description: `${dentistReply.senderName} responded — case is back in your queue.`,
      });
      queryClient.invalidateQueries({ queryKey: getGetCaseQueryKey(id) });
    }
  }, [messages, messagesUpdatedAt, isAwaitingClarification, id, queryClient, toast]);

  if (isMeLoading || isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48 mb-2" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!me || me.role === "dentist" || !detail) return null;

  const handleAssign = (userId: string) => {
    assignCase.mutate(
      { id, data: { assignedTechnicianId: parseInt(userId) } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetCaseQueryKey(id) });
          toast({ title: "Assigned successfully" });
        }
      }
    );
  };

  const handleAdvance = (stage: string) => {
    advanceCase.mutate(
      { id, data: { toStage: stage } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetCaseQueryKey(id) });
          toast({ title: "Stage advanced" });
        }
      }
    );
  };

  const handleCreateRemake = () => {
    if (!remakeReasonCode) {
      toast({ title: "Please select a reason", variant: "destructive" });
      return;
    }
    createRemake.mutate(
      { id, data: { reasonCode: remakeReasonCode as RemakeReasonCode, reasonNote: remakeReasonNote.trim() || null } },
      {
        onSuccess: (newCase) => {
          setRemakeModalOpen(false);
          setRemakeReasonCode("");
          setRemakeReasonNote("");
          toast({ title: "Remake case created", description: `Case ${newCase.caseNumber} opened as rescue priority.` });
          queryClient.invalidateQueries({ queryKey: getGetCaseQueryKey(id) });
        },
        onError: (err) => {
          toast({ title: "Failed to create remake", description: err instanceof Error ? err.message : "Please try again.", variant: "destructive" });
        },
      }
    );
  };

  const stages = ['received', 'awaiting_clarification', 'in_production', 'qa', 'shipped', 'invoiced', 'cancelled'];
  const canCreateRemake = !detail.case.isRemake && !["remake", "cancelled"].includes(detail.case.stage);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 md:gap-3 flex-wrap">
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight">{detail.case.caseNumber}</h1>
            <Badge variant="outline" className="text-xs md:text-sm uppercase">{detail.case.stage.replace('_', ' ')}</Badge>
            {detail.case.isRemake && <Badge variant="destructive" className="text-xs md:text-sm">Remake</Badge>}
            {detail.sla && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    {detail.sla.status === "overdue" ? (
                      <Badge className="text-xs md:text-sm bg-destructive/10 text-destructive border border-destructive/40 hover:bg-destructive/20 cursor-default">
                        <AlertTriangle className="w-3 h-3 mr-1" />
                        SLA Overdue
                      </Badge>
                    ) : detail.sla.status === "at_risk" ? (
                      <Badge className="text-xs md:text-sm bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-100 cursor-default">
                        <Timer className="w-3 h-3 mr-1" />
                        SLA At Risk
                      </Badge>
                    ) : (
                      <Badge className="text-xs md:text-sm bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-50 cursor-default">
                        <CheckCircle2 className="w-3 h-3 mr-1" />
                        SLA On Track
                      </Badge>
                    )}
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>{detail.sla.reason}</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
            {detail.case.intakeMethod === "physical_pickup" && (
              <Badge className="text-xs md:text-sm bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-100">
                Physical impression — pickup requested
              </Badge>
            )}
            {detail.case.intakeMethod === "physical_ship" && (
              <Badge className="text-xs md:text-sm bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-100">
                Physical impression — shipping inbound
              </Badge>
            )}
          </div>
          <p className="text-sm md:text-base text-muted-foreground mt-1">Patient: {detail.case.patientInitials} • Due: {new Date(detail.case.dueDate).toLocaleDateString()}</p>
          {detail.sla && detail.sla.status !== "on_track" && (
            <p className="text-xs text-muted-foreground mt-1">
              <span className={detail.sla.status === "overdue" ? "text-destructive font-medium" : "text-amber-700 font-medium"}>
                SLA: {detail.sla.reason}
              </span>
            </p>
          )}
          {detail.case.isRemake && (
            <p className="text-xs text-muted-foreground mt-1">
              Remake reason:{" "}
              {detail.case.remakeReasonCode ? (
                <>
                  <span className="font-medium text-foreground">{REMAKE_REASON_LABEL[detail.case.remakeReasonCode] ?? detail.case.remakeReasonCode}</span>
                  {detail.case.remakeReasonNote && <> — {detail.case.remakeReasonNote}</>}
                </>
              ) : (
                <span className="italic">Reason not recorded.</span>
              )}
            </p>
          )}
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
          {canCreateRemake && (
            <Button
              variant="outline"
              size="sm"
              className="w-full sm:w-auto border-destructive/50 text-destructive hover:bg-destructive/10"
              onClick={() => setRemakeModalOpen(true)}
            >
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Create Remake
            </Button>
          )}
          <Select value={detail.case.stage} onValueChange={handleAdvance} disabled={advanceCase.isPending}>
            <SelectTrigger className="w-full sm:w-[180px]">
              <SelectValue placeholder="Stage" />
            </SelectTrigger>
            <SelectContent>
              {stages.map(s => <SelectItem key={s} value={s}>{s.replace('_', ' ')}</SelectItem>)}
            </SelectContent>
          </Select>
          
          <Select value={detail.case.assignedTechnicianId?.toString() || ""} onValueChange={handleAssign} disabled={assignCase.isPending}>
            <SelectTrigger className="w-full sm:w-[180px]">
              <SelectValue placeholder="Unassigned" />
            </SelectTrigger>
            <SelectContent>
              {users?.map(u => <SelectItem key={u.id} value={u.id.toString()}>{u.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Prescription & Requirements</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Product:</span>
                  <p className="font-medium">{detail.product.name}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Dentist:</span>
                  <p className="font-medium">{detail.dentist.dentistName} ({detail.dentist.practiceName})</p>
                </div>
                {detail.case.priority && (
                  <div>
                    <span className="text-muted-foreground">Priority:</span>
                    <p className="font-medium capitalize">{detail.case.priority}</p>
                  </div>
                )}
                {detail.case.notes && (
                  <div className="sm:col-span-2">
                    <span className="text-muted-foreground">Notes:</span>
                    <p className="font-medium whitespace-pre-wrap">{detail.case.notes}</p>
                  </div>
                )}
                {detail.case.intakeMethod && detail.case.intakeMethod !== "digital_scan" && (
                  <div className="sm:col-span-2 mt-2 p-3 rounded-md border border-amber-300 bg-amber-50">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-semibold uppercase tracking-wide text-amber-900">
                        {detail.case.intakeMethod === "physical_pickup"
                          ? "Pickup requested"
                          : "Shipping inbound"}
                      </span>
                      <Badge variant="outline" className="bg-white text-amber-900 border-amber-300 text-[10px] uppercase">
                        Physical impression
                      </Badge>
                    </div>
                    {detail.case.intakeMethod === "physical_pickup" && detail.case.pickupWindow && (
                      <p className="text-sm text-amber-900">
                        Window: <span className="font-medium">{detail.case.pickupWindow}</span>
                      </p>
                    )}
                    {detail.case.intakeMethod === "physical_ship" && detail.case.shippingNote && (
                      <p className="text-sm text-amber-900 whitespace-pre-wrap">{detail.case.shippingNote}</p>
                    )}
                    {((detail.case.intakeMethod === "physical_pickup" && !detail.case.pickupWindow) ||
                      (detail.case.intakeMethod === "physical_ship" && !detail.case.shippingNote)) && (
                      <p className="text-sm text-amber-900/70 italic">No additional details provided.</p>
                    )}
                    {detail.case.intakeMethod === "physical_ship" && (() => {
                      const labReady =
                        !!labSettings?.shippingCarrier &&
                        !!labSettings?.shippingAccountNumber &&
                        !!labSettings?.returnAddressLine1 &&
                        !!labSettings?.returnCity &&
                        !!labSettings?.returnState &&
                        !!labSettings?.returnZip;
                      const dentistReady =
                        !!detail.dentist.addressLine1 &&
                        !!detail.dentist.city &&
                        !!detail.dentist.state &&
                        !!detail.dentist.zip;
                      const ready = labReady && dentistReady;
                      const reason = !labReady
                        ? "Lab shipping settings are incomplete — fill them out in Settings."
                        : !dentistReady
                          ? "Dentist practice address is missing — add it on the dentist profile."
                          : null;
                      return (
                        <div className="mt-3 space-y-2">
                          {ready ? (
                            <a
                              href={`${(import.meta.env.VITE_API_BASE_URL ?? "/api").replace(/\/$/, "")}/cases/${detail.case.id}/shipping-label.pdf`}
                              target="_blank"
                              rel="noreferrer"
                              data-testid="link-download-shipping-label"
                            >
                              <Button size="sm" variant="outline" className="bg-white">
                                <Download className="h-3.5 w-3.5 mr-1.5" />
                                Download Shipping Label
                              </Button>
                            </a>
                          ) : (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                className="bg-white"
                                disabled
                                data-testid="link-download-shipping-label"
                              >
                                <Download className="h-3.5 w-3.5 mr-1.5" />
                                Label unavailable
                              </Button>
                              {reason && (
                                <p className="text-xs text-amber-900/80">{reason}</p>
                              )}
                            </>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>

              {detail.prescription && (
                <div className="mt-6 p-4 bg-muted/50 rounded-lg border space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-medium flex items-center gap-2">
                      <FileText className="h-4 w-4" /> AI Extracted Details
                    </h4>
                    <Badge variant={detail.prescription.aiConfidence > 0.8 ? "secondary" : "destructive"}>
                      {(detail.prescription.aiConfidence * 100).toFixed(0)}% Confidence
                    </Badge>
                  </div>
                  {detail.prescription.missingFields.length > 0 && (
                    <div className="text-sm text-destructive flex items-start gap-2">
                      <AlertCircle className="h-4 w-4 mt-0.5" />
                      <div>
                        <strong>Missing Fields:</strong>
                        <ul className="list-disc list-inside pl-4">
                          {detail.prescription.missingFields.map((f, i) => <li key={i}>{f}</li>)}
                        </ul>
                      </div>
                    </div>
                  )}
                  {detail.prescription.ambiguities.length > 0 && (
                    <div className="text-sm text-amber-600 flex items-start gap-2">
                      <AlertCircle className="h-4 w-4 mt-0.5" />
                      <div>
                        <strong>Ambiguities:</strong>
                        <ul className="list-disc list-inside pl-4">
                          {detail.prescription.ambiguities.map((f, i) => <li key={i}>{f}</li>)}
                        </ul>
                      </div>
                    </div>
                  )}
                  {detail.prescription.appliedPreferences && detail.prescription.appliedPreferences.length > 0 && (
                    <AppliedPreferencesPanel prefs={detail.prescription.appliedPreferences as AppliedPreference[]} />
                  )}
                  {detail.prescription.clarificationDraft && (
                    <ClarificationDraftPanel
                      caseId={id}
                      draft={detail.prescription.clarificationDraft}
                    />
                  )}
                  {detail.prescription.rawText && (
                    <div className="text-sm">
                      <span className="text-muted-foreground">Raw Text:</span>
                      <p className="whitespace-pre-wrap mt-1 p-2 bg-background border rounded font-mono text-xs">{detail.prescription.rawText}</p>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <CardTitle className="flex items-center gap-2">
                  <GitCommitHorizontal className="h-5 w-5" />
                  Stage Timeline
                </CardTitle>
                {detail.sla && (
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs text-muted-foreground">
                      Due {new Date(detail.sla.dueAt).toLocaleDateString()}
                    </span>
                    {detail.sla.status === "overdue" ? (
                      <Badge className="text-[10px] bg-destructive/10 text-destructive border border-destructive/40 hover:bg-destructive/20">
                        <AlertTriangle className="w-3 h-3 mr-1" />
                        Overdue
                      </Badge>
                    ) : detail.sla.status === "at_risk" ? (
                      <Badge className="text-[10px] bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-100">
                        <Timer className="w-3 h-3 mr-1" />
                        At Risk
                      </Badge>
                    ) : (
                      <Badge className="text-[10px] bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-50">
                        <CheckCircle2 className="w-3 h-3 mr-1" />
                        On Track
                      </Badge>
                    )}
                  </div>
                )}
              </div>
              {detail.sla && detail.sla.status !== "on_track" && (
                <p
                  className={`text-xs mt-1 ${
                    detail.sla.status === "overdue"
                      ? "text-destructive font-medium"
                      : "text-amber-700 font-medium"
                  }`}
                >
                  {detail.sla.reason}
                </p>
              )}
            </CardHeader>
            <CardContent>
              <StageTimeline
                currentStage={detail.case.stage}
                stageHistory={detail.stageHistory}
              />
            </CardContent>
          </Card>

          <Tabs defaultValue="teeth" className="w-full">
            <TabsList>
              <TabsTrigger value="teeth">Tooth Chart</TabsTrigger>
              <TabsTrigger value="files">Files ({detail.files.length})</TabsTrigger>
              <TabsTrigger value="history">History</TabsTrigger>
            </TabsList>
            <TabsContent value="teeth" className="p-6 border rounded-md mt-2 bg-card">
              {detail.toothRecords.length > 0 ? (
                <div className="max-w-xl mx-auto">
                  <ToothChart
                    selected={detail.toothRecords.map((t) => t.toothNumberFdi)}
                    size="lg"
                  />
                  <div className="mt-3 text-center">
                    <ToothChartSummary
                      selected={detail.toothRecords.map((t) => t.toothNumberFdi)}
                    />
                  </div>
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground text-sm">
                  No teeth specified
                </div>
              )}
            </TabsContent>
            <TabsContent value="files" className="p-4 border rounded-md mt-2 bg-card space-y-2">
              {detail.files.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">No files uploaded.</div>
              ) : (
                detail.files.map(f => (
                  <div key={f.id} className="flex items-center justify-between p-3 border rounded hover:bg-muted/50">
                    <div className="flex items-center gap-3">
                      <FileText className="h-5 w-5 text-muted-foreground" />
                      <div>
                        <a href={f.url} target="_blank" rel="noreferrer" className="font-medium hover:underline">{f.filename}</a>
                        <p className="text-xs text-muted-foreground">{f.fileType.replace('_', ' ')} • {new Date(f.uploadedAt).toLocaleDateString()}</p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </TabsContent>
            <TabsContent value="history" className="p-4 border rounded-md mt-2 bg-card">
              <div className="space-y-4">
                {detail.stageHistory.map((e, i) => {
                  const isNoteOnly = e.fromStage === e.toStage;
                  const isInvoiceLog = isNoteOnly && !!e.notes && /invoice/i.test(e.notes);
                  return (
                    <div key={e.id} className="flex gap-4 items-start relative pb-4">
                      {i !== detail.stageHistory.length - 1 && <div className="absolute top-6 left-2 bottom-0 w-px bg-border" />}
                      <div className={`w-4 h-4 mt-1 rounded-full shrink-0 z-10 border-2 ${isInvoiceLog ? 'bg-emerald-100 border-emerald-500' : 'bg-primary/20 border-primary'}`} />
                      <div>
                        {isInvoiceLog ? (
                          <p className="text-sm"><span className="font-medium">{e.byUserName}</span> sent an invoice to the dentist</p>
                        ) : isNoteOnly ? (
                          <p className="text-sm"><span className="font-medium">{e.byUserName}</span> logged a note</p>
                        ) : (
                          <p className="text-sm"><span className="font-medium">{e.byUserName}</span> changed stage to <Badge variant="outline" className="text-[10px] uppercase">{e.toStage.replace('_', ' ')}</Badge></p>
                        )}
                        <p className="text-xs text-muted-foreground mt-0.5">{new Date(e.at).toLocaleString()}</p>
                        {e.notes && <p className="text-sm mt-1 bg-muted/50 p-2 rounded">{e.notes}</p>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </TabsContent>
          </Tabs>
        </div>

        <div className="space-y-6">
          <ProfitabilityCard
            basePrice={Number(detail.product.basePrice)}
            estimatedHours={
              detail.product.category === "Implant"
                ? 2.5
                : detail.product.category === "Bridge"
                  ? 2.25
                  : detail.product.category === "Veneer"
                    ? 1.5
                    : 1.75
            }
          />
          <Card className="h-[500px] md:h-[600px] flex flex-col">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5" />
                Messages
              </CardTitle>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col overflow-hidden p-0">
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.length === 0 ? (
                  <div className="text-center text-muted-foreground py-8">No messages yet.</div>
                ) : (
                  messages.map((m) => (
                    <div key={m.id} className={`flex flex-col max-w-[85%] ${m.senderRole === 'dentist' ? 'self-start items-start' : 'self-end items-end ml-auto'}`}>
                      <span className="text-[10px] text-muted-foreground mb-1 px-1">{m.senderName} • {new Date(m.at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                      <div className={`p-3 rounded-lg text-sm whitespace-pre-wrap ${m.senderRole === 'dentist' ? 'bg-muted' : m.isClarificationRequest ? 'bg-amber-100 text-amber-900' : 'bg-primary text-primary-foreground'}`}>
                        {m.body}
                      </div>
                    </div>
                  ))
                )}
              </div>
              <div className="p-4 border-t bg-muted/20">
                <MessageInput caseId={id} />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Remake modal */}
      <Dialog open={remakeModalOpen} onOpenChange={setRemakeModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create Remake Case</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="remake-reason">Reason <span className="text-destructive">*</span></Label>
              <Select value={remakeReasonCode} onValueChange={(v) => setRemakeReasonCode(v as RemakeReasonCode)}>
                <SelectTrigger id="remake-reason">
                  <SelectValue placeholder="Select a reason code..." />
                </SelectTrigger>
                <SelectContent>
                  {REMAKE_REASONS.map((r) => (
                    <SelectItem key={r.code} value={r.code}>{r.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="remake-note">Note <span className="text-muted-foreground text-xs">(optional)</span></Label>
              <Textarea
                id="remake-note"
                placeholder="Describe the issue in more detail..."
                value={remakeReasonNote}
                onChange={(e) => setRemakeReasonNote(e.target.value)}
                className="resize-none h-24"
              />
            </div>
            <p className="text-xs text-muted-foreground">A new case will be created at rescue priority, copying teeth and product from this case.</p>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRemakeModalOpen(false)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={handleCreateRemake}
              disabled={createRemake.isPending || !remakeReasonCode}
            >
              {createRemake.isPending ? "Creating..." : "Create Remake"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MessageInput({ caseId }: { caseId: number }) {
  const [body, setBody] = useState("");
  const [isClarification, setIsClarification] = useState(false);
  const sendMessage = useSendCaseMessage();
  const sendClarification = useSendClarification();
  const queryClient = useQueryClient();

  const handleSend = () => {
    if (isClarification) {
      sendClarification.mutate({ id: caseId, data: { body } }, {
        onSuccess: () => {
          setBody("");
          setIsClarification(false);
          queryClient.invalidateQueries({ queryKey: getGetCaseQueryKey(caseId) });
          queryClient.invalidateQueries({ queryKey: getListCaseMessagesQueryKey(caseId) });
        }
      });
    } else {
      if (!body.trim()) return;
      sendMessage.mutate({ id: caseId, data: { body, isClarificationRequest: false } }, {
        onSuccess: () => {
          setBody("");
          queryClient.invalidateQueries({ queryKey: getGetCaseQueryKey(caseId) });
          queryClient.invalidateQueries({ queryKey: getListCaseMessagesQueryKey(caseId) });
        }
      });
    }
  };

  const sendDisabled =
    sendMessage.isPending ||
    sendClarification.isPending ||
    (!isClarification && !body.trim());

  return (
    <div className="space-y-3">
      <Textarea
        placeholder={isClarification ? "Add details (or leave blank to use AI draft)..." : "Type a message..."}
        value={body}
        onChange={e => setBody(e.target.value)}
        className="resize-none h-20"
      />
      <div className="flex items-center justify-between">
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input type="checkbox" checked={isClarification} onChange={e => setIsClarification(e.target.checked)} className="rounded border-gray-300" />
          Mark as Clarification Request
        </label>
        <Button onClick={handleSend} disabled={sendDisabled} size="sm">
          <Send className="h-4 w-4 mr-2" /> Send
        </Button>
      </div>
    </div>
  );
}

function ProfitabilityCard({ basePrice, estimatedHours }: { basePrice: number; estimatedHours: number }) {
  const hourlyRate = 42;
  const materialCost = +(basePrice * 0.18).toFixed(2);
  const laborCost = +(estimatedHours * hourlyRate).toFixed(2);
  const totalCost = +(materialCost + laborCost).toFixed(2);
  const margin = +(basePrice - totalCost).toFixed(2);
  const marginPct = basePrice > 0 ? (margin / basePrice) * 100 : 0;
  const marginColor = marginPct >= 50 ? "text-emerald-600" : marginPct >= 30 ? "text-amber-600" : "text-red-600";
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Case Profitability</CardTitle>
        <CardDescription className="text-xs">Estimated based on product price and tech hours</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Revenue</span>
          <span className="font-medium">${basePrice.toFixed(2)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Material cost</span>
          <span>${materialCost.toFixed(2)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Tech hours</span>
          <span>{estimatedHours.toFixed(2)}h × ${hourlyRate}/h</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Labor cost</span>
          <span>${laborCost.toFixed(2)}</span>
        </div>
        <div className="border-t pt-2 flex justify-between">
          <span className="font-medium">Margin</span>
          <span className={`font-semibold ${marginColor}`}>
            ${margin.toFixed(2)} ({marginPct.toFixed(0)}%)
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

function AppliedPreferencesPanel({ prefs }: { prefs: AppliedPreference[] }) {
  return (
    <div className="text-sm border rounded-lg bg-background p-3 space-y-2">
      <h5 className="font-medium flex items-center gap-2 text-muted-foreground">
        <BookOpen className="h-3.5 w-3.5" /> Applied Preferences
      </h5>
      <div className="space-y-1.5">
        {prefs.map((p, i) => (
          <div key={i} className="flex items-start gap-2">
            {p.action === "prefilled" ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 mt-0.5 shrink-0" />
            ) : (
              <XCircle className="h-3.5 w-3.5 text-amber-500 mt-0.5 shrink-0" />
            )}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <Badge
                  variant={p.action === "prefilled" ? "secondary" : "outline"}
                  className={`text-xs capitalize ${p.action === "conflict" ? "border-amber-500 text-amber-600" : ""}`}
                >
                  {p.action === "prefilled" ? "Prefilled" : "Conflict"}
                </Badge>
                <span className="text-xs text-muted-foreground capitalize">{p.category}</span>
              </div>
              <p className="text-xs mt-0.5">{p.detail}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ClarificationDraftPanel({ caseId, draft }: { caseId: number; draft: string }) {
  const [body, setBody] = useState(draft);
  const sendClarification = useSendClarification();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleSend = () => {
    sendClarification.mutate({ id: caseId, data: { body } }, {
      onSuccess: () => {
        toast({ title: "Clarification sent to dentist" });
        queryClient.invalidateQueries({ queryKey: getGetCaseQueryKey(caseId) });
        queryClient.invalidateQueries({ queryKey: getListCaseMessagesQueryKey(caseId) });
      }
    });
  };

  return (
    <div className="text-sm border-t pt-3 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground font-medium">AI Clarification Draft</span>
        <Button onClick={handleSend} disabled={sendClarification.isPending} size="sm" variant="default">
          <Send className="h-3 w-3 mr-1.5" /> Send to Dentist
        </Button>
      </div>
      <Textarea
        value={body}
        onChange={e => setBody(e.target.value)}
        className="resize-none h-24 font-normal text-sm bg-background"
      />
    </div>
  );
}
