import { useGetInvoice, useUpdateInvoice, useGetMe, getGetInvoiceQueryKey } from "@workspace/api-client-react";
import { useLocation, Link } from "wouter";
import { useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Printer, Mail, CheckCircle, Send } from "lucide-react";

export function InvoiceDetail({ id }: { id: number }) {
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

  const { data: detail, isLoading } = useGetInvoice(id, { query: { queryKey: getGetInvoiceQueryKey(id), enabled: !!id && (!me || me.role !== 'dentist') }});
  const updateInvoice = useUpdateInvoice();

  const handleUpdateStatus = (status: "sent" | "paid") => {
    updateInvoice.mutate(
      { id, data: { status } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetInvoiceQueryKey(id) });
          toast({ title: `Invoice marked as ${status}` });
        }
      }
    );
  };

  if (isMeLoading || isLoading) {
    return (
      <div className="space-y-6 max-w-4xl mx-auto">
        <Skeleton className="h-8 w-48 mb-2" />
        <Skeleton className="h-[600px] w-full" />
      </div>
    );
  }

  if (!me || me.role === "dentist" || !detail) return null;

  const { invoice, dentist, lineItems } = detail;

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'paid': return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case 'sent': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'overdue': return 'bg-destructive/10 text-destructive border-destructive/20';
      default: return 'bg-muted text-muted-foreground border-border';
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/invoices"><ArrowLeft className="h-4 w-4" /></Link>
          </Button>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Invoice {invoice.invoiceNumber}</h1>
            <div className="flex items-center gap-3 mt-2">
              <Badge className={getStatusColor(invoice.status)} variant="outline">
                {invoice.status.toUpperCase()}
              </Badge>
              <span className="text-sm text-muted-foreground">Due: {new Date(invoice.dueDate).toLocaleDateString()}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {invoice.status === 'draft' && (
            <Button onClick={() => handleUpdateStatus('sent')} disabled={updateInvoice.isPending}>
              <Send className="w-4 h-4 mr-2" /> Mark Sent
            </Button>
          )}
          {(invoice.status === 'sent' || invoice.status === 'overdue') && (
            <Button onClick={() => handleUpdateStatus('paid')} className="bg-emerald-600 hover:bg-emerald-700 text-white" disabled={updateInvoice.isPending}>
              <CheckCircle className="w-4 h-4 mr-2" /> Mark Paid
            </Button>
          )}
          <Button variant="outline" size="icon">
            <Printer className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="h-2 bg-primary w-full" />
        <CardContent className="p-8 space-y-10">
          <div className="flex justify-between items-start">
            <div>
              <h2 className="text-2xl font-bold text-primary mb-1">Margin OS Dental Arts</h2>
              <p className="text-sm text-muted-foreground">123 Lab Street, Suite 100</p>
              <p className="text-sm text-muted-foreground">San Francisco, CA 94103</p>
            </div>
            <div className="text-right">
              <h3 className="font-medium text-lg text-muted-foreground mb-4">BILLED TO</h3>
              <p className="font-bold">{dentist.practiceName}</p>
              <p className="text-sm">{dentist.dentistName}</p>
              <p className="text-sm mt-1">{dentist.email}</p>
              {dentist.phone && <p className="text-sm">{dentist.phone}</p>}
            </div>
          </div>

          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead className="w-[150px]">Case #</TableHead>
                <TableHead>Description</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lineItems.map((item, i) => (
                <TableRow key={i}>
                  <TableCell className="font-medium">
                    <Link href={`/cases/${item.caseId}`} className="text-primary hover:underline">
                      {item.caseNumber}
                    </Link>
                  </TableCell>
                  <TableCell>{item.description}</TableCell>
                  <TableCell className="text-right font-medium">${item.amount.toFixed(2)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <div className="flex justify-end pt-4 border-t">
            <div className="w-64 space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span>${invoice.total.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Tax</span>
                <span>$0.00</span>
              </div>
              <div className="flex justify-between text-lg font-bold pt-2 border-t">
                <span>Total Due</span>
                <span className="text-primary">${invoice.total.toFixed(2)}</span>
              </div>
            </div>
          </div>
        </CardContent>
        <CardFooter className="bg-muted/30 p-6 flex flex-col items-center justify-center text-center text-sm text-muted-foreground border-t">
          <p>Payment Terms: {dentist.paymentTerms.replace('_', ' ').toUpperCase()}</p>
          <p className="mt-1">Thank you for your business!</p>
        </CardFooter>
      </Card>
    </div>
  );
}
