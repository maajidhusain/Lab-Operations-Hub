import { useCreateCase, useListDentists, useListProducts, getListCasesQueryKey } from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { Link } from "wouter";
import { useGetMe } from "@workspace/api-client-react";
import { useEffect } from "react";

const schema = z.object({
  dentistClientId: z.string().min(1, "Dentist is required"),
  productId: z.string().min(1, "Product is required"),
  patientInitials: z.string().min(1, "Initials are required"),
  dueDate: z.string().min(1, "Due date is required"),
  priority: z.string().min(1, "Priority is required"),
  notes: z.string().optional(),
});

export function CaseNew() {
  const { data: me, isLoading: isMeLoading } = useGetMe();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!isMeLoading) {
      if (!me) setLocation("/login");
      else if (me.role === "dentist") setLocation("/portal");
    }
  }, [me, isMeLoading, setLocation]);

  const { toast } = useToast();
  const queryClient = useQueryClient();
  const createCase = useCreateCase();
  
  const { data: dentists } = useListDentists();
  const { data: products } = useListProducts();

  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      dentistClientId: "",
      productId: "",
      patientInitials: "",
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      priority: "standard",
      notes: "",
    },
  });

  const onSubmit = (values: z.infer<typeof schema>) => {
    createCase.mutate({
      data: {
        dentistClientId: parseInt(values.dentistClientId),
        productId: parseInt(values.productId),
        patientInitials: values.patientInitials,
        dueDate: new Date(values.dueDate).toISOString(),
        priority: values.priority,
        notes: values.notes,
        teeth: []
      }
    }, {
      onSuccess: (newCase) => {
        queryClient.invalidateQueries({ queryKey: getListCasesQueryKey() });
        toast({ title: "Case created successfully" });
        setLocation(`/cases/${newCase.id}`);
      }
    });
  };

  if (isMeLoading) return null;
  if (!me || me.role === "dentist") return null;

  return (
    <div className="space-y-6 max-w-2xl mx-auto animate-in fade-in duration-500">
      <div className="flex items-center gap-3 md:gap-4">
        <Button variant="ghost" size="icon" asChild className="shrink-0">
          <Link href="/cases"><ArrowLeft className="h-4 w-4" /></Link>
        </Button>
        <div className="min-w-0">
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">New Case</h1>
          <p className="text-sm md:text-base text-muted-foreground mt-1">Manually create a case on behalf of a dentist.</p>
        </div>
      </div>

      <Card>
        <CardContent className="pt-6">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="dentistClientId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Dentist</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select dentist" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {dentists?.map(d => (
                            <SelectItem key={d.id} value={d.id.toString()}>{d.dentistName} ({d.practiceName})</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="productId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Product</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select product" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {products?.map(p => (
                            <SelectItem key={p.id} value={p.id.toString()}>{p.name} - ${p.basePrice}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="patientInitials"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Patient Initials</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. JD" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="dueDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Due Date</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="priority"
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <FormLabel>Priority</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select priority" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="standard">Standard</SelectItem>
                          <SelectItem value="rush">Rush (+$50)</SelectItem>
                          <SelectItem value="immediate">Immediate (+$100)</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <FormLabel>Lab Notes (Optional)</FormLabel>
                      <FormControl>
                        <Textarea placeholder="Internal notes..." className="resize-none" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 sm:gap-4">
                <Button variant="outline" asChild className="w-full sm:w-auto">
                  <Link href="/cases">Cancel</Link>
                </Button>
                <Button type="submit" disabled={createCase.isPending} className="w-full sm:w-auto">
                  {createCase.isPending ? "Creating..." : "Create Case"}
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
