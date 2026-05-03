import {
  useGetDentist,
  useUpdateDentist,
  useGetMe,
  useGetDentistDashboard,
  useListDentistPreferences,
  useCreateDentistPreference,
  useUpdateDentistPreference,
  useDeleteDentistPreference,
  getGetDentistQueryKey,
  getGetDentistDashboardQueryKey,
  getListDentistsQueryKey,
  getListDentistPreferencesQueryKey,
  type DentistDashboard,
  type DentistPreference,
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
  Plus,
  Trash2,
  Pencil,
  Check,
  X,
  BookOpen,
  Sparkles,
  AlertTriangle,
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

const PREFERENCE_CATEGORIES = [
  { value: "shade", label: "Shade" },
  { value: "margin design", label: "Margin Design" },
  { value: "contact tightness", label: "Contact Tightness" },
  { value: "occlusion", label: "Occlusion" },
  { value: "material", label: "Material" },
  { value: "contour", label: "Contour" },
  { value: "general note", label: "General Note" },
];

const RESTORATION_TYPES = [
  "crown",
  "bridge",
  "veneer",
  "implant",
  "appliance",
];

function PreferencesEditor({ dentistId, canEdit }: { dentistId: number; canEdit: boolean }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: prefs, isLoading } = useListDentistPreferences(dentistId, {
    query: { queryKey: getListDentistPreferencesQueryKey(dentistId) },
  });
  const createPref = useCreateDentistPreference();
  const updatePref = useUpdateDentistPreference();
  const deletePref = useDeleteDentistPreference();

  const [isAdding, setIsAdding] = useState(false);
  const [newCategory, setNewCategory] = useState("shade");
  const [newRule, setNewRule] = useState("");
  const [newAppliesTo, setNewAppliesTo] = useState("");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editCategory, setEditCategory] = useState("");
  const [editRule, setEditRule] = useState("");
  const [editAppliesTo, setEditAppliesTo] = useState("");

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getListDentistPreferencesQueryKey(dentistId) });
  };

  const handleAdd = () => {
    if (!newRule.trim()) {
      toast({ title: "Rule is required", variant: "destructive" });
      return;
    }
    createPref.mutate(
      {
        id: dentistId,
        data: {
          category: newCategory,
          rule: newRule.trim(),
          appliesTo: newAppliesTo ? { restorationType: newAppliesTo } : null,
        },
      },
      {
        onSuccess: () => {
          setIsAdding(false);
          setNewCategory("shade");
          setNewRule("");
          setNewAppliesTo("");
          invalidate();
          toast({ title: "Preference added" });
        },
        onError: () => toast({ title: "Failed to add preference", variant: "destructive" }),
      },
    );
  };

  const startEdit = (pref: DentistPreference) => {
    setEditingId(pref.id);
    setEditCategory(pref.category);
    setEditRule(pref.rule);
    setEditAppliesTo(pref.appliesTo?.restorationType ?? "");
  };

  const handleUpdate = (prefId: number) => {
    if (!editRule.trim()) {
      toast({ title: "Rule is required", variant: "destructive" });
      return;
    }
    updatePref.mutate(
      {
        id: dentistId,
        prefId,
        data: {
          category: editCategory,
          rule: editRule.trim(),
          appliesTo: editAppliesTo ? { restorationType: editAppliesTo } : null,
        },
      },
      {
        onSuccess: () => {
          setEditingId(null);
          invalidate();
          toast({ title: "Preference updated" });
        },
        onError: () => toast({ title: "Failed to update preference", variant: "destructive" }),
      },
    );
  };

  const handleDelete = (prefId: number) => {
    deletePref.mutate(
      { id: dentistId, prefId },
      {
        onSuccess: () => {
          invalidate();
          toast({ title: "Preference removed" });
        },
        onError: () => toast({ title: "Failed to remove preference", variant: "destructive" }),
      },
    );
  };

  if (isLoading) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
      </div>
    );
  }

  const categoryLabel = (val: string) =>
    PREFERENCE_CATEGORIES.find((c) => c.value === val)?.label ?? val;

  return (
    <div className="space-y-3">
      {(!prefs || prefs.length === 0) && !isAdding && (
        <p className="text-sm text-muted-foreground italic">
          No preferences set yet. Add structured rules to help the AI auto-fill Rx fields for this practice.
        </p>
      )}

      {prefs && prefs.length > 0 && (
        <div className="space-y-2">
          {prefs.map((pref) =>
            editingId === pref.id ? (
              <div key={pref.id} className="border rounded-lg p-3 space-y-2 bg-muted/30">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Category</Label>
                    <Select value={editCategory} onValueChange={setEditCategory}>
                      <SelectTrigger className="h-8 text-sm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PREFERENCE_CATEGORIES.map((c) => (
                          <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Applies to (optional)</Label>
                    <Select value={editAppliesTo || "_all"} onValueChange={(v) => setEditAppliesTo(v === "_all" ? "" : v)}>
                      <SelectTrigger className="h-8 text-sm">
                        <SelectValue placeholder="All restorations" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="_all">All restorations</SelectItem>
                        {RESTORATION_TYPES.map((t) => (
                          <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Rule</Label>
                  <Input
                    value={editRule}
                    onChange={(e) => setEditRule(e.target.value)}
                    className="h-8 text-sm"
                    placeholder="E.g. Always use heavy chamfer"
                  />
                </div>
                <div className="flex gap-2 justify-end">
                  <Button variant="ghost" size="sm" onClick={() => setEditingId(null)}>
                    <X className="h-3.5 w-3.5 mr-1" /> Cancel
                  </Button>
                  <Button size="sm" onClick={() => handleUpdate(pref.id)} disabled={updatePref.isPending}>
                    <Check className="h-3.5 w-3.5 mr-1" /> Save
                  </Button>
                </div>
              </div>
            ) : (
              <div key={pref.id} className="flex items-start justify-between gap-3 border rounded-lg px-3 py-2.5 bg-card">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="outline" className="text-xs capitalize">{categoryLabel(pref.category)}</Badge>
                    {pref.appliesTo?.restorationType && (
                      <Badge variant="secondary" className="text-xs capitalize">{pref.appliesTo.restorationType} only</Badge>
                    )}
                  </div>
                  <p className="text-sm mt-1">{pref.rule}</p>
                </div>
                {canEdit && (
                  <div className="flex gap-1 shrink-0">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => startEdit(pref)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive hover:text-destructive"
                      onClick={() => handleDelete(pref.id)}
                      disabled={deletePref.isPending}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </div>
            ),
          )}
        </div>
      )}

      {isAdding && (
        <div className="border rounded-lg p-3 space-y-2 bg-muted/30">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-xs">Category</Label>
              <Select value={newCategory} onValueChange={setNewCategory}>
                <SelectTrigger className="h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PREFERENCE_CATEGORIES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Applies to (optional)</Label>
              <Select value={newAppliesTo || "_all"} onValueChange={(v) => setNewAppliesTo(v === "_all" ? "" : v)}>
                <SelectTrigger className="h-8 text-sm">
                  <SelectValue placeholder="All restorations" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="_all">All restorations</SelectItem>
                  {RESTORATION_TYPES.map((t) => (
                    <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Rule</Label>
            <Input
              value={newRule}
              onChange={(e) => setNewRule(e.target.value)}
              className="h-8 text-sm"
              placeholder="E.g. Always use heavy chamfer"
              autoFocus
            />
          </div>
          <div className="flex gap-2 justify-end">
            <Button variant="ghost" size="sm" onClick={() => setIsAdding(false)}>
              <X className="h-3.5 w-3.5 mr-1" /> Cancel
            </Button>
            <Button size="sm" onClick={handleAdd} disabled={createPref.isPending}>
              <Check className="h-3.5 w-3.5 mr-1" /> Add
            </Button>
          </div>
        </div>
      )}

      {canEdit && !isAdding && (
        <Button variant="outline" size="sm" onClick={() => setIsAdding(true)} className="w-full">
          <Plus className="h-3.5 w-3.5 mr-1.5" /> Add Preference
        </Button>
      )}
    </div>
  );
}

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
  const [paymentTerms, setPaymentTerms] = useState("");
  const [acceptsCad, setAcceptsCad] = useState(false);
  const [addressLine1, setAddressLine1] = useState("");
  const [addressLine2, setAddressLine2] = useState("");
  const [addrCity, setAddrCity] = useState("");
  const [addrState, setAddrState] = useState("");
  const [addrZip, setAddrZip] = useState("");
  const [addrCountry, setAddrCountry] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);

  useEffect(() => {
    if (dentist && !isEditing) {
      setPracticeName(dentist.practiceName);
      setDentistName(dentist.dentistName);
      setEmail(dentist.email);
      setPhone(dentist.phone || "");
      setPaymentTerms(dentist.paymentTerms || "net_30");
      setAcceptsCad(dentist.acceptsDentistCad);
      setAddressLine1(dentist.addressLine1 ?? "");
      setAddressLine2(dentist.addressLine2 ?? "");
      setAddrCity(dentist.city ?? "");
      setAddrState(dentist.state ?? "");
      setAddrZip(dentist.zip ?? "");
      setAddrCountry(dentist.country ?? "");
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
          paymentTerms,
          acceptsDentistCad: acceptsCad,
          addressLine1: addressLine1.trim() || null,
          addressLine2: addressLine2.trim() || null,
          city: addrCity.trim() || null,
          state: addrState.trim() || null,
          zip: addrZip.trim() || null,
          country: addrCountry.trim() || null,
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
                    <div className="pt-3 border-t space-y-2">
                      <Label className="text-xs uppercase tracking-wide text-muted-foreground">Practice Address</Label>
                      <Input
                        placeholder="Address line 1"
                        value={addressLine1}
                        onChange={(e) => setAddressLine1(e.target.value)}
                        data-testid="input-address-line1"
                      />
                      <Input
                        placeholder="Address line 2 (optional)"
                        value={addressLine2}
                        onChange={(e) => setAddressLine2(e.target.value)}
                        data-testid="input-address-line2"
                      />
                      <div className="grid grid-cols-3 gap-2">
                        <Input
                          placeholder="City"
                          value={addrCity}
                          onChange={(e) => setAddrCity(e.target.value)}
                          data-testid="input-address-city"
                        />
                        <Input
                          placeholder="State"
                          value={addrState}
                          onChange={(e) => setAddrState(e.target.value)}
                          data-testid="input-address-state"
                        />
                        <Input
                          placeholder="ZIP"
                          value={addrZip}
                          onChange={(e) => setAddrZip(e.target.value)}
                          data-testid="input-address-zip"
                        />
                      </div>
                      <Input
                        placeholder="Country (default USA)"
                        value={addrCountry}
                        onChange={(e) => setAddrCountry(e.target.value)}
                        data-testid="input-address-country"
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
                    <div className="pt-3 border-t">
                      <div className="text-xs uppercase tracking-wide text-muted-foreground mb-1">
                        Practice Address
                      </div>
                      {dentist.addressLine1 ? (
                        <div className="text-sm leading-snug" data-testid="text-practice-address">
                          <div>{dentist.addressLine1}</div>
                          {dentist.addressLine2 && <div>{dentist.addressLine2}</div>}
                          <div>
                            {[dentist.city, dentist.state].filter(Boolean).join(", ")}
                            {dentist.zip ? ` ${dentist.zip}` : ""}
                          </div>
                          {dentist.country && <div>{dentist.country}</div>}
                        </div>
                      ) : (
                        <div className="text-sm italic text-muted-foreground">
                          No address on record
                        </div>
                      )}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Settings className="h-5 w-5" /> Settings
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

            <Card className="lg:col-span-3">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <BookOpen className="h-5 w-5" /> AI Preferences
                </CardTitle>
                <CardDescription>
                  Structured rules the AI applies automatically on every Rx for this practice — filling in missing fields and flagging conflicts.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <PreferencesEditor dentistId={id} canEdit={me?.role === "lab_admin"} />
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

      {/* Case + Quality row */}
      <div>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground mb-3">
          Cases & Quality
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            label="Open Cases"
            value={dashboard.openCases.toString()}
            icon={<Folders className="h-4 w-4" />}
          />
          <KpiCard
            label="Due Today"
            value={dashboard.dueToday.toString()}
            icon={<Clock className="h-4 w-4" />}
            accent={dashboard.dueToday > 0 ? "amber" : "muted"}
          />
          <KpiCard
            label="First-Pass Fit Rate"
            value={`${(dashboard.firstPassFitRate * 100).toFixed(0)}%`}
            icon={<CheckCircle2 className="h-4 w-4" />}
            accent={dashboard.firstPassFitRate >= 0.85 ? "emerald" : "amber"}
          />
          <KpiCard
            label="Remake Rate"
            value={`${(dashboard.remakeRate * 100).toFixed(0)}%`}
            icon={<AlertCircle className="h-4 w-4" />}
            accent={dashboard.remakeRate > 0.1 ? "destructive" : "muted"}
          />
        </div>
      </div>

      {/* Remake scorecard */}
      {dashboard.remake90Day && (
        <RemakeScorecard remake90Day={dashboard.remake90Day} />
      )}

      {/* Preference activity */}
      {dashboard.preferenceActivity90Day && (
        <PreferenceActivityCard
          activity={dashboard.preferenceActivity90Day}
        />
      )}

      {/* Technician performance */}
      {dashboard.technicians.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="h-4 w-4" /> Technician Performance
            </CardTitle>
            <CardDescription>For cases from this practice</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Technician</TableHead>
                  <TableHead className="text-right">Cases</TableHead>
                  <TableHead className="text-right">First-Pass Fit</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {dashboard.technicians.map((t) => (
                  <TableRow key={t.technicianId}>
                    <TableCell>{t.technicianName}</TableCell>
                    <TableCell className="text-right">{t.caseCount}</TableCell>
                    <TableCell className="text-right">
                      <span
                        className={
                          t.firstPassFitRate >= 0.85
                            ? "text-emerald-600 font-medium"
                            : t.firstPassFitRate > 0
                              ? "text-amber-600"
                              : "text-muted-foreground"
                        }
                      >
                        {t.firstPassFitRate > 0
                          ? `${(t.firstPassFitRate * 100).toFixed(0)}%`
                          : "—"}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Recent activity */}
      {dashboard.recentActivity.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Activity className="h-4 w-4" /> Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {dashboard.recentActivity.map((a) => (
                <div key={a.id} className="flex items-start gap-3 text-sm">
                  <div className="w-1.5 h-1.5 rounded-full bg-primary mt-2 shrink-0" />
                  <div>
                    <span className="font-medium">{a.actorName}</span>{" "}
                    {a.summary}{" "}
                    <span className="text-muted-foreground text-xs">
                      — {a.caseNumber} ({a.patientInitials})
                    </span>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {new Date(a.at).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function RemakeScorecard({
  remake90Day,
}: {
  remake90Day: DentistDashboard["remake90Day"];
}) {
  if (!remake90Day || remake90Day.practiceCases < 3) return null;
  return (
    <Card
      className={
        remake90Day.isFlagged ? "border-destructive/50" : ""
      }
    >
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          {remake90Day.isFlagged ? (
            <Flag className="h-4 w-4 text-destructive" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          )}
          90-Day Remake Scorecard
        </CardTitle>
        <CardDescription>
          {remake90Day.isFlagged
            ? "This practice's remake rate is significantly above the lab average."
            : "Remake rate is within normal range."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
          <div>
            <p className="text-muted-foreground text-xs">Practice Rate</p>
            <p
              className={`text-xl font-bold ${remake90Day.isFlagged ? "text-destructive" : "text-emerald-600"}`}
            >
              {(remake90Day.practiceRate * 100).toFixed(0)}%
            </p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Lab Avg Rate</p>
            <p className="text-xl font-bold">
              {(remake90Day.labRate * 100).toFixed(0)}%
            </p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Practice Cases</p>
            <p className="text-xl font-bold">{remake90Day.practiceCases}</p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Remakes</p>
            <p className="text-xl font-bold">{remake90Day.practiceRemakes}</p>
          </div>
        </div>
        {remake90Day.reasonBreakdown.length > 0 && (
          <div className="mt-4">
            <p className="text-xs font-medium text-muted-foreground mb-2">
              Remake Reasons (90d)
            </p>
            <div className="space-y-1.5">
              {remake90Day.reasonBreakdown.slice(0, 4).map((r) => (
                <div key={r.reasonCode} className="flex items-center gap-2">
                  <div
                    className="h-1.5 rounded-full bg-destructive/70"
                    style={{ width: `${Math.max(r.pct, 4)}%` }}
                  />
                  <span className="text-xs text-muted-foreground">
                    {r.label} ({r.count})
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

const PREFERENCE_CATEGORY_LABELS: Record<string, string> = {
  shade: "Shade",
  "margin design": "Margin Design",
  "contact tightness": "Contact Tightness",
  occlusion: "Occlusion",
  material: "Material",
  contour: "Contour",
  "general note": "General Note",
};

function PreferenceActivityCard({
  activity,
}: {
  activity: NonNullable<DentistDashboard["preferenceActivity90Day"]>;
}) {
  const hasAny =
    activity.totalAutoFills > 0 ||
    activity.totalConflicts > 0 ||
    activity.casesWithPreferences > 0;

  const categoryLabel = (val: string) =>
    PREFERENCE_CATEGORY_LABELS[val] ?? val;

  return (
    <Card data-testid="card-preference-activity">
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <Sparkles className="h-4 w-4" /> Preferences (last 90 days)
        </CardTitle>
        <CardDescription>
          How often this practice's saved preferences were auto-applied to
          incoming Rx, and where they conflicted with what the dentist asked
          for.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!hasAny ? (
          <p className="text-sm text-muted-foreground italic">
            No preference activity yet. Once preferences are added and Rx
            forms are processed, you'll see auto-fills and conflicts here.
          </p>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-lg border p-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1 flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" /> Auto-Fills
                </p>
                <p
                  className="text-2xl font-bold text-emerald-600"
                  data-testid="text-pref-autofills"
                >
                  {activity.totalAutoFills}
                </p>
              </div>
              <div className="rounded-lg border p-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1 flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5" /> Conflicts
                </p>
                <p
                  className={`text-2xl font-bold ${activity.totalConflicts > 0 ? "text-amber-600" : "text-foreground"}`}
                  data-testid="text-pref-conflicts"
                >
                  {activity.totalConflicts}
                </p>
              </div>
              <div className="rounded-lg border p-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1 flex items-center gap-1.5">
                  <Folders className="h-3.5 w-3.5" /> Cases w/ Preferences
                </p>
                <p
                  className="text-2xl font-bold"
                  data-testid="text-pref-cases"
                >
                  {activity.casesWithPreferences}
                </p>
              </div>
            </div>

            {activity.byCategory.length > 0 && (
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wide">
                  By Category
                </p>
                <div className="space-y-1.5">
                  {activity.byCategory.map((c) => {
                    const total = c.autoFills + c.conflicts;
                    const max = Math.max(
                      ...activity.byCategory.map(
                        (x) => x.autoFills + x.conflicts,
                      ),
                      1,
                    );
                    const fillPct = total > 0 ? (c.autoFills / max) * 100 : 0;
                    const conflictPct =
                      total > 0 ? (c.conflicts / max) * 100 : 0;
                    return (
                      <div
                        key={c.category}
                        className="grid grid-cols-[1fr_2fr_auto] items-center gap-3 text-xs"
                      >
                        <span className="capitalize truncate">
                          {categoryLabel(c.category)}
                        </span>
                        <div className="flex h-2 rounded-full overflow-hidden bg-muted">
                          <div
                            className="bg-emerald-500/70"
                            style={{ width: `${fillPct}%` }}
                            title={`${c.autoFills} auto-fills`}
                          />
                          <div
                            className="bg-amber-500/70"
                            style={{ width: `${conflictPct}%` }}
                            title={`${c.conflicts} conflicts`}
                          />
                        </div>
                        <span className="text-muted-foreground tabular-nums">
                          <span className="text-emerald-600">
                            {c.autoFills}
                          </span>
                          {" / "}
                          <span
                            className={
                              c.conflicts > 0
                                ? "text-amber-600"
                                : "text-muted-foreground"
                            }
                          >
                            {c.conflicts}
                          </span>
                        </span>
                      </div>
                    );
                  })}
                </div>
                <p className="text-[10px] text-muted-foreground mt-2">
                  <span className="text-emerald-600">Auto-fills</span>
                  {" / "}
                  <span className="text-amber-600">conflicts</span>
                </p>
              </div>
            )}

            {activity.topConflictedRules.length > 0 && (
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wide flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                  Most-Conflicted Rules
                </p>
                <div
                  className="space-y-2"
                  data-testid="list-top-conflicts"
                >
                  {activity.topConflictedRules.map((r) => (
                    <div
                      key={r.preferenceId}
                      className="flex items-start justify-between gap-3 border rounded-lg px-3 py-2 bg-amber-500/5"
                    >
                      <div className="flex-1 min-w-0">
                        <Badge
                          variant="outline"
                          className="text-[10px] capitalize mb-1"
                        >
                          {categoryLabel(r.category)}
                        </Badge>
                        <p className="text-sm">{r.rule}</p>
                      </div>
                      <Badge
                        variant="secondary"
                        className="shrink-0 bg-amber-500/15 text-amber-700 hover:bg-amber-500/20"
                      >
                        {r.conflictCount} conflict
                        {r.conflictCount === 1 ? "" : "s"}
                      </Badge>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-muted-foreground mt-2">
                  These rules were overridden most often — consider
                  reviewing them with the dentist.
                </p>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function KpiCard({
  label,
  value,
  icon,
  accent,
}: {
  label: string;
  value: string;
  icon?: React.ReactNode;
  accent?: "emerald" | "amber" | "destructive" | "muted";
}) {
  const accentClass =
    accent === "emerald"
      ? "text-emerald-600"
      : accent === "amber"
        ? "text-amber-600"
        : accent === "destructive"
          ? "text-destructive"
          : "text-foreground";
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center gap-2 text-muted-foreground mb-2">
          {icon}
          <span className="text-xs font-medium uppercase tracking-wide">
            {label}
          </span>
        </div>
        <p className={`text-2xl font-bold ${accentClass}`}>{value}</p>
      </CardContent>
    </Card>
  );
}
