import { useListCases } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, Filter } from "lucide-react";
import { useState } from "react";
import { useGetMe } from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { useEffect } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export function CasesList() {
  const { data: me, isLoading: isMeLoading } = useGetMe();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!isMeLoading) {
      if (!me) setLocation("/login");
      else if (me.role === "dentist") setLocation("/portal");
    }
  }, [me, isMeLoading, setLocation]);

  const [search, setSearch] = useState("");
  const { data: cases, isLoading } = useListCases();

  if (isMeLoading || isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48 mb-2" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!me || me.role === "dentist") return null;

  const filteredCases = cases?.filter(c => 
    c.caseNumber.toLowerCase().includes(search.toLowerCase()) || 
    c.dentistName.toLowerCase().includes(search.toLowerCase()) ||
    c.patientInitials.toLowerCase().includes(search.toLowerCase())
  ) || [];

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Cases</h1>
          <p className="text-muted-foreground mt-1">Manage and track all lab cases.</p>
        </div>
        <Button asChild>
          <Link href="/cases/new">New Case</Link>
        </Button>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-4">
        <div className="relative w-full sm:max-w-xs">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Search cases..." 
            className="pl-9"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <Button variant="outline" className="w-full sm:w-auto">
          <Filter className="mr-2 h-4 w-4" /> Filter
        </Button>
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <Table className="min-w-[720px]">
            <TableHeader>
              <TableRow>
                <TableHead>Case #</TableHead>
                <TableHead>Patient</TableHead>
                <TableHead>Dentist / Practice</TableHead>
                <TableHead>Product</TableHead>
                <TableHead>Stage</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Tech</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredCases.map(c => (
                <TableRow key={c.id} className="cursor-pointer hover:bg-muted/50" onClick={() => setLocation(`/cases/${c.id}`)}>
                  <TableCell className="font-medium">
                    {c.caseNumber}
                    {c.isRemake && <Badge variant="destructive" className="ml-2">Remake</Badge>}
                    {c.hasUnreadMessages && <Badge variant="secondary" className="ml-2 bg-amber-100 text-amber-800 hover:bg-amber-100">Unread</Badge>}
                    {c.intakeMethod === "physical_pickup" && (
                      <Badge variant="outline" className="ml-2 bg-amber-50 text-amber-900 border-amber-300 text-[10px] uppercase">
                        Pickup
                      </Badge>
                    )}
                    {c.intakeMethod === "physical_ship" && (
                      <Badge variant="outline" className="ml-2 bg-amber-50 text-amber-900 border-amber-300 text-[10px] uppercase">
                        Shipping
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>{c.patientInitials}</TableCell>
                  <TableCell>
                    <div>{c.dentistName}</div>
                    <div className="text-xs text-muted-foreground">{c.practiceName}</div>
                  </TableCell>
                  <TableCell>{c.productName}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{c.stage.replace('_', ' ')}</Badge>
                  </TableCell>
                  <TableCell>{new Date(c.dueDate).toLocaleDateString()}</TableCell>
                  <TableCell className="text-muted-foreground">{c.assignedTechnicianName || 'Unassigned'}</TableCell>
                </TableRow>
              ))}
              {filteredCases.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center h-24 text-muted-foreground">
                    No cases found.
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
