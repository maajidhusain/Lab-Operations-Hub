import {
  useListDentists,
  useGetMe,
  useCreateDentist,
  getListDentistsQueryKey,
} from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useLocation } from "wouter";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Search, Plus, ArrowUp, ArrowDown, ArrowUpDown, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";

const createSchema = z.object({
  practiceName: z.string().trim().min(1, "Practice name is required"),
  dentistName: z.string().trim().min(1, "Dentist name is required"),
  addressLine1: z.string().trim().optional(),
  addressLine2: z.string().trim().optional(),
  city: z.string().trim().optional(),
  state: z.string().trim().optional(),
  zip: z.string().trim().optional(),
  email: z.string().trim().email("Valid email is required"),
  phone: z.string().optional(),
  paymentTerms: z.string().min(1, "Payment terms are required"),
});

type CreateValues = z.infer<typeof createSchema>;

type SortKey =
  | "practiceName"
  | "revenueThisMonth"
  | "revenueGrowthPct"
  | "casesThisMonth"
  | "casesGrowthPct"
  | "firstPassFitRate"
  | "openCases"
  | "lifetimeRevenue";

function GrowthDelta({ pct }: { pct: number | null | undefined }) {
  if (pct == null) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        <Minus className="h-3 w-3" /> new
      </span>
    );
  }
  if (pct > 0) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
        <TrendingUp className="h-3 w-3" />+{pct.toFixed(1)}%
      </span>
    );
  }
  if (pct < 0) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-red-600 dark:text-red-400">
        <TrendingDown className="h-3 w-3" />
        {pct.toFixed(1)}%
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
      <Minus className="h-3 w-3" />
      0%
    </span>
  );
}

export function DentistsList() {
  const { data: me, isLoading: isMeLoading } = useGetMe();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!isMeLoading) {
      if (!me) setLocation("/login");
      else if (me.role === "dentist") setLocation("/portal");
    }
  }, [me, isMeLoading, setLocation]);

  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<SortKey>("revenueThisMonth");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [showInactive, setShowInactive] = useState(false);
  const { data: dentists, isLoading } = useListDentists({
    includeInactive: showInactive ? true : undefined,
  });
  const createDentist = useCreateDentist();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const form = useForm<CreateValues>({
    resolver: zodResolver(createSchema),
    defaultValues: {
      practiceName: "",
      dentistName: "",
      addressLine1: "",
      addressLine2: "",
      city: "",
      state: "",
      zip: "",
      email: "",
      phone: "",
      paymentTerms: "net_30",
    },
  });

  const onSubmit = (values: CreateValues) => {
    setServerError(null);
    createDentist.mutate(
      {
        data: {
          practiceName: values.practiceName.trim(),
          dentistName: values.dentistName.trim(),
          email: values.email.trim().toLowerCase(),
          phone: values.phone?.trim() ? values.phone.trim() : null,
          paymentTerms: values.paymentTerms,
          addressLine1: values.addressLine1?.trim() || null,
          addressLine2: values.addressLine2?.trim() || null,
          city: values.city?.trim() || null,
          state: values.state?.trim() || null,
          zip: values.zip?.trim() || null,
        },
      },
      {
        onSuccess: (created) => {
          queryClient.invalidateQueries({
            queryKey: getListDentistsQueryKey(),
          });
          toast({ title: "Practice created" });
          setDialogOpen(false);
          form.reset();
          setLocation(`/dentists/${created.id}`);
        },
        onError: (err) => {
          setServerError(
            err instanceof Error ? err.message : "Failed to create practice",
          );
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

  if (!me || me.role === "dentist") return null;

  const filteredDentists =
    dentists?.filter(
      (d) =>
        d.dentistName.toLowerCase().includes(search.toLowerCase()) ||
        d.practiceName.toLowerCase().includes(search.toLowerCase()),
    ) || [];

  const sortedDentists = [...filteredDentists].sort((a, b) => {
    const dir = sortDir === "asc" ? 1 : -1;
    if (sortBy === "practiceName") {
      return a.practiceName.localeCompare(b.practiceName) * dir;
    }
    const av = a[sortBy];
    const bv = b[sortBy];
    const an = av == null ? -Infinity : (av as number);
    const bn = bv == null ? -Infinity : (bv as number);
    if (an === bn) return 0;
    return (an < bn ? -1 : 1) * dir;
  });

  const toggleSort = (key: SortKey) => {
    if (sortBy === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(key);
      setSortDir(key === "practiceName" ? "asc" : "desc");
    }
  };

  const SortHeader = ({
    label,
    sortKey,
    align = "right",
  }: {
    label: string;
    sortKey: SortKey;
    align?: "left" | "right";
  }) => {
    const active = sortBy === sortKey;
    const Icon = active
      ? sortDir === "asc"
        ? ArrowUp
        : ArrowDown
      : ArrowUpDown;
    return (
      <button
        type="button"
        onClick={() => toggleSort(sortKey)}
        className={`inline-flex items-center gap-1 hover:text-foreground transition-colors ${align === "right" ? "ml-auto" : ""} ${active ? "text-foreground" : "text-muted-foreground"}`}
      >
        {label}
        <Icon className="h-3 w-3" />
      </button>
    );
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dentist Clients</h1>
          <p className="text-muted-foreground mt-1">
            Manage your lab's network of dentists.
          </p>
        </div>
        {me.role === "lab_admin" && (
          <Button
            onClick={() => {
              setServerError(null);
              setDialogOpen(true);
            }}
          >
            <Plus className="mr-2 h-4 w-4" /> New Practice
          </Button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="relative w-full sm:max-w-md">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by practice or dentist name..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2 sm:ml-auto">
          <Switch
            id="show-inactive"
            checked={showInactive}
            onCheckedChange={setShowInactive}
            data-testid="switch-show-inactive"
          />
          <Label htmlFor="show-inactive" className="text-sm cursor-pointer">
            Show deactivated
          </Label>
        </div>
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <Table className="min-w-[920px]">
            <TableHeader>
              <TableRow>
                <TableHead>
                  <SortHeader
                    label="Practice / Dentist"
                    sortKey="practiceName"
                    align="left"
                  />
                </TableHead>
                <TableHead className="text-right">
                  <SortHeader
                    label="Revenue (MTD)"
                    sortKey="revenueThisMonth"
                  />
                </TableHead>
                <TableHead className="text-right">
                  <SortHeader
                    label="Revenue Δ"
                    sortKey="revenueGrowthPct"
                  />
                </TableHead>
                <TableHead className="text-right">
                  <SortHeader label="Cases (MTD)" sortKey="casesThisMonth" />
                </TableHead>
                <TableHead className="text-right">
                  <SortHeader label="Cases Δ" sortKey="casesGrowthPct" />
                </TableHead>
                <TableHead className="text-right">
                  <SortHeader label="Fit Rate" sortKey="firstPassFitRate" />
                </TableHead>
                <TableHead className="text-right">
                  <SortHeader label="Open" sortKey="openCases" />
                </TableHead>
                <TableHead className="text-right">
                  <SortHeader label="LTV" sortKey="lifetimeRevenue" />
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedDentists.map((d) => {
                const isHighRemake = d.remakeRate >= 0.2;
                return (
                  <TableRow
                    key={d.id}
                    className={`cursor-pointer hover:bg-muted/50 ${isHighRemake ? "bg-red-50/50 dark:bg-red-950/20" : ""} ${!d.isActive ? "opacity-60" : ""}`}
                    onClick={() => setLocation(`/dentists/${d.id}`)}
                    data-testid={`row-dentist-${d.id}`}
                  >
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div>
                          <div className="font-medium text-primary">
                            {d.practiceName}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {d.dentistName}
                          </div>
                        </div>
                        {!d.isActive && (
                          <Badge variant="secondary" className="text-[10px]">
                            Inactive
                          </Badge>
                        )}
                        {isHighRemake && (
                          <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300">
                            High remake
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="font-medium">
                        ${d.revenueThisMonth.toLocaleString()}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        prev ${d.revenueLastMonth.toLocaleString()}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <GrowthDelta pct={d.revenueGrowthPct} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="font-medium">{d.casesThisMonth}</div>
                      <div className="text-xs text-muted-foreground">
                        prev {d.casesLastMonth}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <GrowthDelta pct={d.casesGrowthPct} />
                    </TableCell>
                    <TableCell className="text-right text-emerald-600 font-medium">
                      {(d.firstPassFitRate * 100).toFixed(1)}%
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {d.openCases}
                    </TableCell>
                    <TableCell className="text-right">
                      ${d.lifetimeRevenue.toLocaleString()}
                    </TableCell>
                  </TableRow>
                );
              })}
              {sortedDentists.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={8}
                    className="text-center h-24 text-muted-foreground"
                  >
                    No clients found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) {
            form.reset();
            setServerError(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle>New Practice</DialogTitle>
            <DialogDescription>
              Add a dental practice and auto-provision a portal login for the
              dentist.
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(onSubmit)}
              className="space-y-4"
            >
              <FormField
                control={form.control}
                name="practiceName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Practice Name</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. Smile Dental" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="dentistName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Dentist Name</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. Dr. Jane Doe" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          placeholder="dentist@example.com"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone</FormLabel>
                      <FormControl>
                        <Input placeholder="(555) 123-4567" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="addressLine1"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Practice Address (optional)</FormLabel>
                    <FormControl>
                      <Input placeholder="Street address" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="addressLine2"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Input placeholder="Suite / unit (optional)" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-3 gap-4">
                <FormField
                  control={form.control}
                  name="city"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <Input placeholder="City" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="state"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <Input placeholder="State" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="zip"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <Input placeholder="ZIP" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="paymentTerms"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Payment Terms</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select terms" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="due_on_receipt">
                          Due on Receipt
                        </SelectItem>
                        <SelectItem value="net_15">Net 15</SelectItem>
                        <SelectItem value="net_30">Net 30</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {serverError && (
                <div className="text-sm rounded-md border border-destructive/30 bg-destructive/10 text-destructive px-3 py-2">
                  {serverError}
                </div>
              )}
              <DialogFooter>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setDialogOpen(false)}
                  disabled={createDentist.isPending}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={createDentist.isPending}>
                  {createDentist.isPending ? "Creating…" : "Create Practice"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
