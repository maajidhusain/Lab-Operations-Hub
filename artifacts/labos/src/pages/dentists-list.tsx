import {
  useListDentists,
  useGetMe,
  useCreateDentist,
  getListDentistsQueryKey,
} from "@workspace/api-client-react";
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
import { Search, Plus } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";

const createSchema = z.object({
  practiceName: z.string().trim().min(1, "Practice name is required"),
  dentistName: z.string().trim().min(1, "Dentist name is required"),
  email: z.string().trim().email("Valid email is required"),
  phone: z.string().optional(),
  paymentTerms: z.string().min(1, "Payment terms are required"),
});

type CreateValues = z.infer<typeof createSchema>;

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
  const { data: dentists, isLoading } = useListDentists();
  const createDentist = useCreateDentist();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const form = useForm<CreateValues>({
    resolver: zodResolver(createSchema),
    defaultValues: {
      practiceName: "",
      dentistName: "",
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

      <div className="flex items-center gap-4">
        <div className="relative w-full sm:max-w-md">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by practice or dentist name..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <Table className="min-w-[680px]">
            <TableHeader>
              <TableRow>
                <TableHead>Practice / Dentist</TableHead>
                <TableHead className="text-right">Open Cases</TableHead>
                <TableHead className="text-right">Total Cases</TableHead>
                <TableHead className="text-right">Fit Rate</TableHead>
                <TableHead className="text-right">Remake Rate</TableHead>
                <TableHead className="text-right">LTV</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredDentists.map((d) => {
                const isHighRemake = d.remakeRate >= 0.2;
                return (
                  <TableRow
                    key={d.id}
                    className={`cursor-pointer hover:bg-muted/50 ${isHighRemake ? "bg-red-50/50 dark:bg-red-950/20" : ""}`}
                    onClick={() => setLocation(`/dentists/${d.id}`)}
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
                        {isHighRemake && (
                          <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300">
                            High remake
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {d.openCases}
                    </TableCell>
                    <TableCell className="text-right">{d.totalCases}</TableCell>
                    <TableCell className="text-right text-emerald-600 font-medium">
                      {(d.firstPassFitRate * 100).toFixed(1)}%
                    </TableCell>
                    <TableCell
                      className={`text-right font-semibold ${isHighRemake ? "text-red-600 dark:text-red-400" : "text-amber-600"}`}
                    >
                      {(d.remakeRate * 100).toFixed(1)}%
                    </TableCell>
                    <TableCell className="text-right">
                      ${d.lifetimeRevenue.toLocaleString()}
                    </TableCell>
                  </TableRow>
                );
              })}
              {filteredDentists.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={6}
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
