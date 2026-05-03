import { useGetCase, useListCaseMessages, useSendCaseMessage, useRecordCaseOutcome, useGetMe, getGetCaseQueryKey, getListCaseMessagesQueryKey, type RecordOutcomeBodyOutcome } from "@workspace/api-client-react";
import { Link, useLocation } from "wouter";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useQueryClient } from "@tanstack/react-query";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Send, FileText, MessageSquare, ArrowLeft, CheckCircle2, GitCommitHorizontal, Download, Truck } from "lucide-react";
import { StageTimeline } from "@/components/stage-timeline";
import { ToothChart, ToothChartSummary } from "@/components/tooth-chart";

export function PortalCaseDetail({ id }: { id: number }) {
  const { data: me, isLoading: isMeLoading } = useGetMe();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!isMeLoading) {
      if (!me) setLocation("/portal/login");
      else if (me.role !== "dentist") setLocation("/");
    }
  }, [me, isMeLoading, setLocation]);

  const { data: detail, isLoading } = useGetCase(id, {
    query: {
      queryKey: getGetCaseQueryKey(id),
      enabled: !!id && !!me && me.role === "dentist",
      refetchInterval: 5000,
    },
  });
  const { data: messages = [] } = useListCaseMessages(id, {
    query: {
      queryKey: getListCaseMessagesQueryKey(id),
      enabled: !!id && !!me && me.role === "dentist",
      refetchInterval: 5000,
    },
  });

  if (isMeLoading || isLoading) {
    return (
      <div className="space-y-6 max-w-6xl mx-auto">
        <Skeleton className="h-8 w-48 mb-2" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!me || me.role !== "dentist" || !detail) return null;

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/portal/cases"><ArrowLeft className="h-4 w-4" /></Link>
          </Button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-3xl font-bold tracking-tight">Case {detail.case.caseNumber}</h1>
              <Badge variant="outline" className="text-sm uppercase">{detail.case.stage.replace('_', ' ')}</Badge>
            </div>
            <p className="text-muted-foreground mt-1">Patient: {detail.case.patientInitials} • Due: {new Date(detail.case.dueDate).toLocaleDateString()}</p>
          </div>
        </div>
        
        {detail.case.stage === 'shipped' && (
          <ReportFitModal caseId={id} />
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <GitCommitHorizontal className="h-5 w-5" />
                Stage Timeline
              </CardTitle>
            </CardHeader>
            <CardContent>
              <StageTimeline
                currentStage={detail.case.stage}
                stageHistory={detail.stageHistory}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Case Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Product:</span>
                  <p className="font-medium">{detail.product.name}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Priority:</span>
                  <p className="font-medium capitalize">{detail.case.priority}</p>
                </div>
                {detail.case.notes && (
                  <div className="col-span-2">
                    <span className="text-muted-foreground">Instructions:</span>
                    <p className="font-medium whitespace-pre-wrap">{detail.case.notes}</p>
                  </div>
                )}
              </div>
              {detail.case.intakeMethod === "physical_ship" && (() => {
                const dentistReady =
                  !!detail.dentist.addressLine1 &&
                  !!detail.dentist.city &&
                  !!detail.dentist.state &&
                  !!detail.dentist.zip;
                return (
                  <div className="mt-4 p-3 rounded-md border border-amber-300 bg-amber-50 flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-2 text-sm text-amber-900">
                      <Truck className="h-4 w-4" />
                      <span>
                        {dentistReady
                          ? "Ship the physical impression to the lab using the prepaid label."
                          : "Your practice address is missing — ask the lab to add it before printing the label."}
                      </span>
                    </div>
                    {dentistReady ? (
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
                    )}
                  </div>
                );
              })()}
            </CardContent>
          </Card>

          <Tabs defaultValue="teeth" className="w-full">
            <TabsList>
              <TabsTrigger value="teeth">Tooth Chart</TabsTrigger>
              <TabsTrigger value="files">Files ({detail.files.length})</TabsTrigger>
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
          </Tabs>
        </div>

        <div className="space-y-6">
          <Card className="h-[600px] flex flex-col">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5" />
                Lab Messages
              </CardTitle>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col overflow-hidden p-0">
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.length === 0 ? (
                  <div className="text-center text-muted-foreground py-8">No messages.</div>
                ) : (
                  messages.map((m) => (
                    <div key={m.id} className={`flex flex-col max-w-[85%] ${m.senderRole !== 'dentist' ? 'self-start items-start' : 'self-end items-end ml-auto'}`}>
                      <span className="text-[10px] text-muted-foreground mb-1 px-1">{m.senderName} • {new Date(m.at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                      <div className={`p-3 rounded-lg text-sm whitespace-pre-wrap ${m.senderRole !== 'dentist' ? m.isClarificationRequest ? 'bg-amber-100 text-amber-900 border border-amber-200' : 'bg-muted' : 'bg-primary text-primary-foreground'}`}>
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
    </div>
  );
}

function MessageInput({ caseId }: { caseId: number }) {
  const [body, setBody] = useState("");
  const sendMessage = useSendCaseMessage();
  const queryClient = useQueryClient();

  const handleSend = () => {
    if (!body.trim()) return;
    
    sendMessage.mutate({ id: caseId, data: { body, isClarificationRequest: false } }, {
      onSuccess: () => {
        setBody("");
        queryClient.invalidateQueries({ queryKey: getGetCaseQueryKey(caseId) });
      }
    });
  };

  return (
    <div className="space-y-3">
      <Textarea 
        placeholder="Reply to lab..." 
        value={body} 
        onChange={e => setBody(e.target.value)}
        className="resize-none h-20 bg-background"
      />
      <div className="flex justify-end">
        <Button onClick={handleSend} disabled={sendMessage.isPending || !body.trim()} size="sm">
          <Send className="h-4 w-4 mr-2" /> Send Reply
        </Button>
      </div>
    </div>
  );
}

function ReportFitModal({ caseId }: { caseId: number }) {
  const [open, setOpen] = useState(false);
  const [outcome, setOutcome] = useState<RecordOutcomeBodyOutcome | "">("");
  const [notes, setNotes] = useState("");
  const recordOutcome = useRecordCaseOutcome();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleSubmit = () => {
    if (!outcome) return;

    recordOutcome.mutate({
      id: caseId,
      data: {
        outcome,
        notes
      }
    }, {
      onSuccess: () => {
        setOpen(false);
        toast({ title: "Fit outcome recorded. Thank you!" });
        queryClient.invalidateQueries({ queryKey: getGetCaseQueryKey(caseId) });
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-emerald-600 hover:bg-emerald-700 text-white">
          <CheckCircle2 className="h-4 w-4 mr-2" /> Report Fit
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Report Fit Outcome</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">How did the restoration fit?</label>
            <Select value={outcome} onValueChange={(v) => setOutcome(v as RecordOutcomeBodyOutcome)}>
              <SelectTrigger>
                <SelectValue placeholder="Select outcome" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="seated_well">Seated Well</SelectItem>
                <SelectItem value="minor_adjustment">Minor Adjustment Needed</SelectItem>
                <SelectItem value="did_not_fit">Did Not Fit</SelectItem>
                <SelectItem value="not_yet_seated">Not Yet Seated</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <div className="space-y-2">
            <label className="text-sm font-medium">Notes (Optional)</label>
            <Textarea 
              placeholder="Any details about the fit or adjustments..." 
              value={notes}
              onChange={e => setNotes(e.target.value)}
              className="resize-none"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={recordOutcome.isPending || !outcome}>Submit Feedback</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
