import {
  useGetDentist,
  useUpdateDentist,
  useGetMe,
  useGetDentistDashboard,
  getGetDentistQueryKey,
  getGetDentistDashboardQueryKey,
  getListDentistsQueryKey,
  type DentistDashboard,
} from "@workspace/api-client-react";
import { useLocation, Link } from "wouter";
import { useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Building,
  Mail,
  Phone,
  Settings,
  DollarSign,
  Folders,
  AlertCircle,
  Clock,
  CheckCircle2,
  Activity,
  Users,
  TrendingUp,
  TrendingDown,
  Flag,
  Download,
} from "lucide-react";
import { exportDentistDashboardPdf } from "@/lib/dentist-dashboard-pdf";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

const STAGE_LABELS: Record<string, string> = {
  received: "Received",
  awaiting_clarification: "Awaiting Clarification",
  in_production: "In Production",
  qa: "QA",
  shipped: "Shipped",
  invoiced: "Invoiced",
};

export function DentistDetail({ id }: { id: number }) {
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

  const enabled = !!id && (!me || me.role !== "dentist");
  const { data: dentist, isLoading } = useGetDentist(id, {
    query: { queryKey: getGetDentistQueryKey(id), enabled },
  });
  const { data: dashboard, isLoading: isDashboardLoading } =
    useGetDentistDashboard(id, {
      query: {
        queryKey: getGetDentistDashboardQueryKey(id),
        enabled,
      },
    });
  const updateDentist = useUpdateDentist();

  const [practiceName, setPracticeName] = useState("");
  const [dentistName, setDentistName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [preferences, setPreferences] = useState("");
  const [paymentTerms, setPaymentTerms] = useState("");
  const [acceptsCad, setAcceptsCad] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);

  useEffect(() => {
    if (dentist && !isEditing) {
      setPracticeName(dentist.practiceName);
      setDentistName(dentist.dentistName);
      setEmail(dentist.email);
      setPhone(dentist.phone || "");
      setPreferences(dentist.preferences || "");
      setPaymentTerms(dentist.paymentTerms || "net_30");
      setAcceptsCad(dentist.acceptsDentistCad);
    }
  }, [dentist, isEditing]);

  const handleSave = () => {
    const trimmedPractice = practiceName.trim();
    const trimmedDentist = dentistName.trim();
    const trimmedEmail = email.trim();
    if (!trimmedPractice || !trimmedDentist || !trimmedEmail) {
      toast({
        title: "Missing required fields",
        description: "Practice name, dentist name, and email are required.",
        variant: "destructive",
      });
      return;
    }
    updateDentist.mutate(
      {
        id,
        data: {
          practiceName: trimmedPractice,
          dentistName: trimmedDentist,
          email: trimmedEmail,
          phone: phone.trim() ? phone.trim() : null,
          preferences,
          paymentTerms,
          acceptsDentistCad: acceptsCad,
        },
      },
      {
        onSuccess: () => {
          setIsEditing(false);
          queryClient.invalidateQueries({
            queryKey: getGetDentistQueryKey(id),
          });
          queryClient.invalidateQueries({
            queryKey: getListDentistsQueryKey().slice(0, 1),
          });
          toast({ title: "Practice updated" });
        },
        onError: (err) => {
          toast({
            title: "Failed to save",
            description:
              err instanceof Error ? err.message : "Please try again.",
            variant: "destructive",
          });
        },
      },
    );
  };

  const handleToggleActive = (nextActive: boolean) => {
    updateDentist.mutate(
      { id, data: { isActive: nextActive } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({
            queryKey: getGetDentistQueryKey(id),
          });
          queryClient.invalidateQueries({
            queryKey: getListDentistsQueryKey().slice(0, 1),
          });
          toast({
            title: nextActive ? "Practice reactivated" : "Practice deactivated",
            description: nextActive
              ? "It will appear in the active practice list again."
              : "It is hidden from the active practice list. Historical cases and invoices are preserved.",
          });
          if (!nextActive) setConfirmDeactivate(false);
        },
        onError: (err) => {
          toast({
            title: "Action failed",
            description:
              err instanceof Error ? err.message : "Please try again.",
            variant: "destructive",
          });
        },
      },
    );
  };

  if (isMeLoading || isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48 mb-2" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!me || me.role === "dentist" || !dentist) return null;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/dentists">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-3xl font-bold tracking-tight">
                {dentist.practiceName}
              </h1>
              {!dentist.isActive && (
                <Badge variant="secondary" data-testid="badge-inactive">
                  Inactive
                </Badge>
              )}
            </div>
            <p className="text-muted-foreground mt-1 text-lg">
              {dentist.dentistName}
            </p>
          </div>
        </div>
      </div>

      <Tabs defaultValue="dashboard" className="space-y-6">
        <TabsList>
          <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="dashboard" className="space-y-6">
          <div className="flex justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={() => dashboard && exportDentistDashboardPdf(dashboard)}
              disabled={!dashboard || isDashboardLoading}
              data-testid="button-export-dashboard-pdf"
            >
              <Download className="h-4 w-4 mr-2" />
              Export PDF
            </Button>
          </div>
          <DashboardView
            isLoading={isDashboardLoading}
            dashboard={dashboard}
          />
        </TabsContent>

        <TabsContent value="settings" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-1 h-fit">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Building className="h-5 w-5" /> Contact Info
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {isEditing ? (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="practice-name">Practice Name</Label>
                      <Input
                        id="practice-name"
                        value={practiceName}
                        onChange={(e) => setPracticeName(e.target.value)}
                        data-testid="input-practice-name"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="dentist-name">Dentist Name</Label>
                      <Input
                        id="dentist-name"
                        value={dentistName}
                        onChange={(e) => setDentistName(e.target.value)}
                        data-testid="input-dentist-name"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="dentist-email">Email</Label>
                      <Input
                        id="dentist-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        data-testid="input-dentist-email"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="dentist-phone">Phone</Label>
                      <Input
                        id="dentist-phone"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="(555) 123-4567"
                        data-testid="input-dentist-phone"
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-3">
                      <Mail className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm">{dentist.email}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Phone className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm">
                        {dentist.phone || "No phone on record"}
                      </span>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Settings className="h-5 w-5" /> Preferences & Settings
                </CardTitle>
                {!isEditing ? (
                  me?.role === "lab_admin" ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsEditing(true)}
                      data-testid="button-edit-practice"
                    >
                      Edit
                    </Button>
                  ) : null
                ) : (
                  <div className="flex gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsEditing(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      onClick={handleSave}
                      disabled={updateDentist.isPending}
                      data-testid="button-save-practice"
                    >
                      Save
                    </Button>
                  </div>
                )}
              </CardHeader>
              <CardContent className="space-y-6 pt-4">
                <div className="space-y-3">
                  <Label>Lab Notes & Preferences</Label>
                  <Textarea
                    value={preferences}
                    onChange={(e) => setPreferences(e.target.value)}
                    disabled={!isEditing}
                    className="min-h-[150px] resize-none"
                    placeholder="E.g. Prefers light contacts, specific margin designs..."
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-8">
                  <div className="space-y-3">
                    <Label>Payment Terms</Label>
                    <Select
                      value={paymentTerms}
                      onValueChange={setPaymentTerms}
                      disabled={!isEditing}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select terms" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="due_on_receipt">
                          Due on Receipt
                        </SelectItem>
                        <SelectItem value="net_15">Net 15</SelectItem>
                        <SelectItem value="net_30">Net 30</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-3 flex flex-col justify-end pb-2">
                    <div className="flex items-center space-x-2">
                      <Switch
                        id="cad-mode"
                        checked={acceptsCad}
                        onCheckedChange={setAcceptsCad}
                        disabled={!isEditing}
                      />
                      <Label htmlFor="cad-mode" className="cursor-pointer">
                        Accepts Dentist CAD Files
                      </Label>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {me?.role === "lab_admin" && (
            <Card className="lg:col-span-3 border-destructive/30">
              <CardHeader>
                <CardTitle className="text-lg text-destructive">
                  Danger Zone
                </CardTitle>
                <CardDescription>
                  {dentist.isActive
                    ? "Deactivate this practice to hide it from the active practice list. Historical cases and invoices are preserved."
                    : "This practice is currently deactivated. Reactivate it to bring it back into the active practice list."}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {dentist.isActive ? (
                  <Button
                    variant="destructive"
                    onClick={() => setConfirmDeactivate(true)}
                    disabled={updateDentist.isPending}
                    data-testid="button-deactivate-practice"
                  >
                    Deactivate Practice
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    onClick={() => handleToggleActive(true)}
                    disabled={updateDentist.isPending}
                    data-testid="button-reactivate-practice"
                  >
                    Reactivate Practice
                  </Button>
                )}
              </CardContent>
            </Card>
            )}
          </div>
        </TabsContent>
      </Tabs>

      <AlertDialog open={confirmDeactivate} onOpenChange={setConfirmDeactivate}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deactivate this practice?</AlertDialogTitle>
            <AlertDialogDescription>
              {dentist.practiceName} will be hidden from the active practice
              list. Historical cases and invoices are preserved and can still
              be viewed. You can reactivate the practice at any time.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={updateDentist.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleToggleActive(false);
              }}
              disabled={updateDentist.isPending}
              data-testid="button-confirm-deactivate"
            >
              Deactivate
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function DashboardView({
  isLoading,
  dashboard,
}: {
  isLoading: boolean;
  dashboard: DentistDashboard | undefined;
}) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i}>
            <CardContent className="p-6">
              <Skeleton className="h-4 w-24 mb-3" />
              <Skeleton className="h-8 w-20" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }
  if (!dashboard) return null;

  const noActivity =
    dashboard.totalCasesLifetime === 0 && dashboard.invoiceCount === 0;

  if (noActivity) {
    return (
      <Card>
        <CardContent className="py-16 flex flex-col items-center text-center">
          <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-4">
            <Folders className="h-6 w-6 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-semibold">No cases yet</h3>
          <p className="text-sm text-muted-foreground mt-1 max-w-md">
            Once this practice submits or you create cases on their behalf,
            you'll see sales, quality, and technician metrics here.
          </p>
          <Button className="mt-6" asChild>
            <Link href="/cases/new">Create First Case</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Sales KPI row */}
      <div>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground mb-3">
          Sales
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            label="Revenue This Month"
            value={`$${dashboard.revenueThisMonth.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`}
            icon={<DollarSign className="h-4 w-4" />}
            accent="emerald"
          />
          <KpiCard
            label="Outstanding A/R"
            value={`$${dashboard.outstandingAr.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`}
            icon={<DollarSign className="h-4 w-4" />}
            accent={dashboard.outstandingAr > 0 ? "amber" : "muted"}
          />
          <KpiCard
            label="Avg Invoice"
            value={`$${dashboard.averageInvoiceValue.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`}
            icon={<TrendingUp className="h-4 w-4" />}
          />
          <KpiCard
            label="Invoices"
            value={dashboard.invoiceCount.toString()}
            icon={<Folders className="h-4 w-4" />}
          />
        </div>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Revenue (last 6 months)</CardTitle>
          <CardDescription>Paid invoices for this practice</CardDescription>
        </CardHeader>
        <CardContent className="pt-2">
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={dashboard.revenueSeries}
                margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient
                    id="revGrad"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="5%"
                      stopColor="hsl(var(--primary))"
                      stopOpacity={0.35}
                    />
                    <stop
                      offset="95%"
                      stopColor="hsl(var(--primary))"
                      stopOpacity={0.02}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="hsl(var(--border))"
                />
                <XAxis
                  dataKey="month"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 12 }}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 12 }}
                  tickFormatter={(v) => `$${Number(v).toLocaleString()}`}
                  width={70}
                />
                <Tooltip
                  formatter={(v: number) => [
                    `$${Number(v).toLocaleString()}`,
                    "Revenue",
                  ]}
                  contentStyle={{
                    background: "hsl(var(--background))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: 6,
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="hsl(var(--primary))"
                  strokeWidth={2}
                  fill="url(#revGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Cases KPI row */}
      <div>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground mb-3">
          Cases
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            label="Open Cases"
            value={dashboard.openCases.toString()}
            icon={<Folders className="h-4 w-4" />}
            accent="blue"
          />
          <KpiCard
            label="Due Today"
            value={dashboard.dueToday.toString()}
            icon={<Clock className="h-4 w-4" />}
            accent={dashboard.dueToday > 0 ? "amber" : "muted"}
          />
          <KpiCard
            label="Overdue"
            value={dashboard.overdue.toString()}
            icon={<AlertCircle className="h-4 w-4" />}
            accent={dashboard.overdue > 0 ? "destructive" : "muted"}
          />
          <KpiCard
            label="Lifetime Cases"
            value={dashboard.totalCasesLifetime.toString()}
            icon={<Activity className="h-4 w-4" />}
          />
        </div>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Cases by Stage</CardTitle>
          <CardDescription>
            Lifetime breakdown for this practice
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {dashboard.caseStageCounts.map((s) => (
              <div
                key={s.stage}
                className="rounded-md border p-3 flex flex-col gap-1"
              >
                <span className="text-xs uppercase tracking-wide text-muted-foreground">
                  {STAGE_LABELS[s.stage] ?? s.stage}
                </span>
                <span className="text-xl font-semibold">{s.count}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Quality KPIs */}
      <div>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground mb-3">
          Quality
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <KpiCard
            label="First Pass Fit Rate"
            value={`${(dashboard.firstPassFitRate * 100).toFixed(1)}%`}
            icon={<CheckCircle2 className="h-4 w-4" />}
            accent="emerald"
          />
          <KpiCard
            label="Remake Rate"
            value={`${(dashboard.remakeRate * 100).toFixed(1)}%`}
            icon={<AlertCircle className="h-4 w-4" />}
            accent={dashboard.remakeRate >= 0.2 ? "destructive" : "amber"}
          />
          <KpiCard
            label="Avg Turnaround"
            value={
              dashboard.averageTurnaroundDays > 0
                ? `${dashboard.averageTurnaroundDays.toFixed(1)} days`
                : "—"
            }
            icon={<Clock className="h-4 w-4" />}
          />
        </div>
      </div>

      {/* 90-Day Remake Scorecard */}
      <Card className={dashboard.remake90Day.isFlagged ? "border-destructive/60" : ""}>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              {dashboard.remake90Day.isFlagged ? (
                <Flag className="h-4 w-4 text-destructive" />
              ) : (
                <TrendingDown className="h-4 w-4 text-muted-foreground" />
              )}
              Remake Scorecard — Last 90 Days
            </CardTitle>
            {dashboard.remake90Day.isFlagged && (
              <Badge variant="destructive" className="text-xs">Elevated Rate</Badge>
            )}
          </div>
          <CardDescription>
            Practice remake rate vs. lab-wide average. Flagged when rate ≥ 1.5× lab avg with 5+ cases.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
            <div className="rounded-md border p-3 space-y-1">
              <p className="text-xs text-muted-foreground uppercase tracking-wide">Practice Rate</p>
              <p className={`text-2xl font-bold ${dashboard.remake90Day.isFlagged ? "text-destructive" : ""}`}>
                {(dashboard.remake90Day.practiceRate * 100).toFixed(1)}%
              </p>
              <p className="text-xs text-muted-foreground">
                {dashboard.remake90Day.practiceRemakes} / {dashboard.remake90Day.practiceCases} cases
              </p>
            </div>
            <div className="rounded-md border p-3 space-y-1">
              <p className="text-xs text-muted-foreground uppercase tracking-wide">Lab Avg Rate</p>
              <p className="text-2xl font-bold text-muted-foreground">
                {(dashboard.remake90Day.labRate * 100).toFixed(1)}%
              </p>
              <p className="text-xs text-muted-foreground">
                {dashboard.remake90Day.labRemakes} / {dashboard.remake90Day.labCases} cases
              </p>
            </div>
            <div className="rounded-md border p-3 space-y-1 sm:col-span-2">
              <p className="text-xs text-muted-foreground uppercase tracking-wide">Relative Risk</p>
              {dashboard.remake90Day.labRate > 0 ? (
                <>
                  <p className={`text-2xl font-bold ${dashboard.remake90Day.isFlagged ? "text-destructive" : "text-foreground"}`}>
                    {(dashboard.remake90Day.practiceRate / dashboard.remake90Day.labRate).toFixed(2)}×
                  </p>
                  <p className="text-xs text-muted-foreground">vs. lab average</p>
                </>
              ) : (
                <p className="text-2xl font-bold text-muted-foreground">—</p>
              )}
            </div>
          </div>
          {dashboard.remake90Day.reasonBreakdown.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Reason Breakdown</p>
              <div className="space-y-1.5">
                {dashboard.remake90Day.reasonBreakdown.map((r) => (
                  <div key={r.reasonCode} className="flex items-center gap-3 text-sm">
                    <div className="w-28 shrink-0 text-muted-foreground truncate">{r.label}</div>
                    <div className="flex-1 bg-muted rounded-full h-2 overflow-hidden">
                      <div
                        className="h-2 rounded-full bg-destructive/70"
                        style={{ width: `${r.pct}%` }}
                      />
                    </div>
                    <div className="w-14 text-right text-xs text-muted-foreground shrink-0">
                      {r.count} ({r.pct}%)
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          {dashboard.remake90Day.practiceCases === 0 && (
            <p className="text-sm text-muted-foreground text-center py-2">No cases submitted in the last 90 days.</p>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="h-4 w-4" /> Technicians
            </CardTitle>
            <CardDescription>
              Technicians who have worked on this practice's cases
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {dashboard.technicians.length === 0 ? (
              <div className="px-6 py-10 text-center text-sm text-muted-foreground">
                No cases have been assigned to a technician yet.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Technician</TableHead>
                    <TableHead className="text-right">Cases</TableHead>
                    <TableHead className="text-right">Fit Rate</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {dashboard.technicians.map((t) => (
                    <TableRow key={t.technicianId}>
                      <TableCell className="font-medium">
                        {t.technicianName}
                      </TableCell>
                      <TableCell className="text-right">
                        {t.caseCount}
                      </TableCell>
                      <TableCell className="text-right">
                        {t.firstPassFitRate > 0 ? (
                          <span className="text-emerald-600 font-medium">
                            {(t.firstPassFitRate * 100).toFixed(1)}%
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Activity className="h-4 w-4" /> Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            {dashboard.recentActivity.length === 0 ? (
              <div className="py-6 text-center text-sm text-muted-foreground">
                No activity yet.
              </div>
            ) : (
              <div className="relative border-l ml-3 space-y-5 pb-2">
                {dashboard.recentActivity.map((a) => (
                  <Link
                    key={a.id}
                    href={`/cases/${a.caseId}`}
                    className="block relative pl-5 group"
                  >
                    <div className="absolute -left-1.5 top-1.5 w-3 h-3 rounded-full bg-background border-2 border-primary" />
                    <div className="text-sm">
                      <span className="font-medium">{a.actorName}</span>{" "}
                      <span className="text-muted-foreground">
                        on{" "}
                      </span>
                      <span className="font-medium group-hover:text-primary transition-colors">
                        {a.caseNumber}
                      </span>
                      {a.type === "stage_event" && a.toStage && (
                        <Badge
                          variant="secondary"
                          className="ml-2 text-[10px] uppercase tracking-wider"
                        >
                          {(STAGE_LABELS[a.toStage] ?? a.toStage).toLowerCase()}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                      {a.summary}
                    </p>
                    <p className="text-[11px] text-muted-foreground/70 mt-1">
                      {new Date(a.at).toLocaleString(undefined, {
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

const ACCENT_CLASSES: Record<string, string> = {
  emerald: "border-l-4 border-l-emerald-500",
  amber: "border-l-4 border-l-amber-500",
  blue: "border-l-4 border-l-blue-500",
  destructive: "border-l-4 border-l-destructive",
  muted: "",
};
const ICON_CLASSES: Record<string, string> = {
  emerald: "text-emerald-500",
  amber: "text-amber-500",
  blue: "text-blue-500",
  destructive: "text-destructive",
  muted: "text-muted-foreground",
};

function KpiCard({
  label,
  value,
  icon,
  accent = "muted",
}: {
  label: string;
  value: string;
  icon?: React.ReactNode;
  accent?: keyof typeof ACCENT_CLASSES;
}) {
  return (
    <Card className={ACCENT_CLASSES[accent]}>
      <CardContent className="p-5">
        <div className="flex items-center justify-between pb-2">
          <p className="text-sm font-medium leading-none">{label}</p>
          {icon && (
            <span className={ICON_CLASSES[accent]}>{icon}</span>
          )}
        </div>
        <div className="text-2xl font-bold">{value}</div>
      </CardContent>
    </Card>
  );
}
