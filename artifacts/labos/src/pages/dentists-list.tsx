import { useListDentists, useGetMe } from "@workspace/api-client-react";
import { Link, useLocation } from "wouter";
import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Search } from "lucide-react";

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
  const { data: dentists, isLoading } = useListDentists();

  if (isMeLoading || isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48 mb-2" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!me || me.role === "dentist") return null;

  const filteredDentists = dentists?.filter(d => 
    d.dentistName.toLowerCase().includes(search.toLowerCase()) || 
    d.practiceName.toLowerCase().includes(search.toLowerCase())
  ) || [];

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dentist Clients</h1>
          <p className="text-muted-foreground mt-1">Manage your lab's network of dentists.</p>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative w-full sm:max-w-md">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Search by practice or dentist name..." 
            className="pl-9"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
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
              {filteredDentists.map(d => (
                <TableRow key={d.id} className="cursor-pointer hover:bg-muted/50" onClick={() => setLocation(`/dentists/${d.id}`)}>
                  <TableCell>
                    <div className="font-medium text-primary">{d.practiceName}</div>
                    <div className="text-sm text-muted-foreground">{d.dentistName}</div>
                  </TableCell>
                  <TableCell className="text-right font-medium">{d.openCases}</TableCell>
                  <TableCell className="text-right">{d.totalCases}</TableCell>
                  <TableCell className="text-right text-emerald-600 font-medium">{(d.firstPassFitRate * 100).toFixed(1)}%</TableCell>
                  <TableCell className="text-right text-amber-600">{(d.remakeRate * 100).toFixed(1)}%</TableCell>
                  <TableCell className="text-right">${d.lifetimeRevenue.toLocaleString()}</TableCell>
                </TableRow>
              ))}
              {filteredDentists.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center h-24 text-muted-foreground">
                    No clients found.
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
