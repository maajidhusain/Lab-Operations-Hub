import { useListCases } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, AlertTriangle, Timer, CheckCircle2, X } from "lucide-react";
import { ToothChart } from "@/components/tooth-chart";
import { useState } from "react";
import { useGetMe } from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { useEffect } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type SlaFilter = "all" | "overdue" | "at_risk" | "on_track";

const VALID_SLA_FILTERS: SlaFilter[] = ["all", "overdue", "at_risk", "on_track"];

function parseSlaParam(raw: string | null): SlaFilter {
  if (raw && VALID_SLA_FILTERS.includes(raw as SlaFilter)) return raw as SlaFilter;
  return "all";
}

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
  const [slaFilter, setSlaFilter] = useState<SlaFilter>(() =>
    parseSlaParam(new URLSearchParams(window.location.search).get("slaStatus"))
  );
  const { data: cases, isLoading } = useListCases(
    slaFilter !== "all" ? { slaStatus: slaFilter } : {}
  );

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
        <Select value={slaFilter} onValueChange={(v) => setSlaFilter(v as SlaFilter)}>
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue placeholder="SLA Filter" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All SLA Status</SelectItem>
            <SelectItem value="overdue">
              <span className="flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-destructive" />
                Overdue
              </span>
            </SelectItem>
            <SelectItem value="at_risk">
              <span className="flex items-center gap-1.5">
                <Timer className="w-3.5 h-3.5 text-amber-600" />
                At Risk
              </span>
            </SelectItem>
            <SelectItem value="on_track">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />
                On Track
              </span>
            </SelectItem>
          </SelectContent>
        </Select>
        {slaFilter !== "all" && (
          <Button variant="ghost" size="sm" onClick={() => setSlaFilter("all")} className="text-muted-foreground">
            <X className="w-3.5 h-3.5 mr-1" /> Clear filter
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <Table className="min-w-[800px]">
            <TableHeader>
              <TableRow>
                <TableHead>Case #</TableHead>
                <TableHead>Patient</TableHead>
                <TableHead>Tooth</TableHead>
                <TableHead>Dentist / Practice</TableHead>
                <TableHead>Product</TableHead>
                <TableHead>Stage</TableHead>
                <TableHead>SLA</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Tech</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredCases.map(c => (
                <TableRow
                  key={c.id}
                  className={`cursor-pointer hover:bg-muted/50 ${
                    c.slaStatus === "overdue"
                      ? "bg-destructive/5 hover:bg-destructive/10"
                      : c.slaStatus === "at_risk"
                        ? "bg-amber-50/60 hover:bg-amber-50"
                        : ""
                  }`}
                  onClick={() => setLocation(`/cases/${c.id}`)}
                >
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
                  <TableCell>
                    <div>{c.dentistName}</div>
                    <div className="text-xs text-muted-foreground">{c.practiceName}</div>
                  </TableCell>
                  <TableCell>{c.productName}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{c.stage.replace('_', ' ')}</Badge>
                  </TableCell>
                  <TableCell>
                    {c.slaStatus === "overdue" && (
                      <Badge className="bg-destructive/10 text-destructive border border-destructive/30 text-[10px] uppercase font-semibold rounded-sm">
                        <AlertTriangle className="w-2.5 h-2.5 mr-1" /> Overdue
                      </Badge>
                    )}
                    {c.slaStatus === "at_risk" && (
                      <Badge className="bg-amber-100 text-amber-800 border border-amber-300 text-[10px] uppercase font-semibold rounded-sm">
                        <Timer className="w-2.5 h-2.5 mr-1" /> At Risk
                      </Badge>
                    )}
                    {c.slaStatus === "on_track" && (
                      <Badge className="bg-green-50 text-green-700 border border-green-200 text-[10px] uppercase rounded-sm">
                        <CheckCircle2 className="w-2.5 h-2.5 mr-1" /> OK
                      </Badge>
                    )}
                    {!c.slaStatus && (
                      <span className="text-muted-foreground text-xs">—</span>
                    )}
                  </TableCell>
                  <TableCell>{new Date(c.dueDate).toLocaleDateString()}</TableCell>
                  <TableCell className="text-muted-foreground">{c.assignedTechnicianName || 'Unassigned'}</TableCell>
                </TableRow>
              ))}
              {filteredCases.length === 0 && (
                <TableRow>
                  <TableCell colSpan={9} className="text-center h-24 text-muted-foreground">
                    {slaFilter !== "all" ? `No cases with SLA status "${slaFilter}".` : "No cases found."}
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
