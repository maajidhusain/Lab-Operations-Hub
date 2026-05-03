import { useListCases, useGetMe } from "@workspace/api-client-react";
import { Link, useLocation } from "wouter";
import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Search, Plus } from "lucide-react";
import { ToothChart } from "@/components/tooth-chart";

export function PortalCasesList() {
  const { data: me, isLoading: isMeLoading } = useGetMe();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!isMeLoading) {
      if (!me) setLocation("/portal/login");
      else if (me.role !== "dentist") setLocation("/");
    }
  }, [me, isMeLoading, setLocation]);

  const [search, setSearch] = useState("");
  const { data: cases, isLoading } = useListCases({ dentistClientId: me?.dentistClientId || undefined });

  if (isMeLoading || isLoading) {
    return (
      <div className="space-y-6 max-w-6xl mx-auto">
        <Skeleton className="h-8 w-48 mb-2" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!me || me.role !== "dentist") return null;

  const filteredCases = cases?.filter(c => 
    c.caseNumber.toLowerCase().includes(search.toLowerCase()) || 
    c.patientInitials.toLowerCase().includes(search.toLowerCase()) ||
    c.productName.toLowerCase().includes(search.toLowerCase())
  ) || [];

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">My Cases</h1>
          <p className="text-muted-foreground mt-1">Track your active and completed lab cases.</p>
        </div>
        <Button asChild className="font-medium">
          <Link href="/portal/submit">
            <Plus className="mr-2 h-4 w-4" /> Submit New Case
          </Link>
        </Button>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative w-full sm:max-w-md">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Search by patient, case #, or product..." 
            className="pl-9"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <Table className="min-w-[640px]">
            <TableHeader>
              <TableRow>
                <TableHead>Case #</TableHead>
                <TableHead>Patient</TableHead>
                <TableHead>Tooth</TableHead>
                <TableHead>Product</TableHead>
                <TableHead>Stage</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredCases.map(c => (
                <TableRow key={c.id} className="cursor-pointer hover:bg-muted/50" onClick={() => setLocation(`/portal/cases/${c.id}`)}>
                  <TableCell className="font-medium text-primary">
                    {c.caseNumber}
                  </TableCell>
                  <TableCell>{c.patientInitials}</TableCell>
                  <TableCell>
                    <div className="w-[120px]" title={c.toothNumbers.join(", ")}>
                      <ToothChart selected={c.toothNumbers} size="sm" />
                      <div className="text-[10px] font-mono text-muted-foreground text-center mt-0.5 truncate">
                        {c.toothNumbers.length === 0
                          ? "—"
                          : c.toothNumbers.length === 1
                            ? `#${c.toothNumbers[0]}`
                            : `${c.toothNumbers.length} teeth`}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>{c.productName}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="capitalize">{c.stage.replace('_', ' ')}</Badge>
                  </TableCell>
                  <TableCell>{new Date(c.dueDate).toLocaleDateString()}</TableCell>
                  <TableCell>
                    {c.hasPendingClarification && <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100 border-amber-200">Needs Reply</Badge>}
                    {!c.hasPendingClarification && c.stage === 'shipped' && <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 border-emerald-200">Report Fit</Badge>}
                  </TableCell>
                </TableRow>
              ))}
              {filteredCases.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center h-32 text-muted-foreground">
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <p>No cases found.</p>
                      <Button variant="link" asChild>
                        <Link href="/portal/submit">Submit your first case</Link>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
