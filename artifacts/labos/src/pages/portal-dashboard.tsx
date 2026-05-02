import { useGetPortalDashboard, getListCasesQueryKey, getGetPortalDashboardQueryKey } from "@workspace/api-client-react";
import { Link, useLocation } from "wouter";
import { useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetMe } from "@workspace/api-client-react";
import { ArrowRight, AlertCircle, CheckCircle2, Clock, Plus } from "lucide-react";

export function PortalDashboard() {
  const { data: me, isLoading: isMeLoading } = useGetMe();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!isMeLoading) {
      if (!me) setLocation("/portal/login");
      else if (me.role !== "dentist") setLocation("/");
    }
  }, [me, isMeLoading, setLocation]);

  const { data: dashboard, isLoading } = useGetPortalDashboard({ query: { queryKey: getGetPortalDashboardQueryKey(), enabled: !!me && me.role === 'dentist' }});

  if (isMeLoading || isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <Skeleton className="h-8 w-48 mb-2" />
          <Skeleton className="h-4 w-64" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => (
            <Card key={i}>
              <CardContent className="p-6">
                <Skeleton className="h-4 w-24 mb-4" />
                <Skeleton className="h-8 w-16" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (!me || me.role !== "dentist" || !dashboard) return null;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Welcome, Dr. {me.name.split(' ').pop()}</h1>
          <p className="text-muted-foreground mt-1">Here is your lab activity overview.</p>
        </div>
        <Button size="lg" className="bg-secondary text-secondary-foreground hover:bg-secondary/90 font-medium" asChild>
          <Link href="/portal/submit">
            <Plus className="mr-2 h-5 w-5" /> Submit New Case
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="border-l-4 border-l-blue-500">
          <CardContent className="p-6">
            <div className="flex items-center justify-between space-y-0 pb-2">
              <p className="text-sm font-medium leading-none">Open Cases</p>
              <Clock className="h-4 w-4 text-blue-500" />
            </div>
            <div className="text-3xl font-bold">{dashboard.openCases}</div>
            <p className="text-xs text-muted-foreground mt-1">
              In production
            </p>
          </CardContent>
        </Card>
        
        <Card className={dashboard.clarificationsPending > 0 ? "border-l-4 border-l-amber-500 bg-amber-500/5" : ""}>
          <CardContent className="p-6">
            <div className="flex items-center justify-between space-y-0 pb-2">
              <p className="text-sm font-medium leading-none">Clarifications Pending</p>
              <AlertCircle className={`h-4 w-4 ${dashboard.clarificationsPending > 0 ? "text-amber-500" : "text-muted-foreground"}`} />
            </div>
            <div className="text-3xl font-bold">{dashboard.clarificationsPending}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Requires your response
            </p>
          </CardContent>
        </Card>

        <Card className={dashboard.readyToReview > 0 ? "border-l-4 border-l-emerald-500 bg-emerald-500/5" : ""}>
          <CardContent className="p-6">
            <div className="flex items-center justify-between space-y-0 pb-2">
              <p className="text-sm font-medium leading-none">Ready For Review</p>
              <CheckCircle2 className={`h-4 w-4 ${dashboard.readyToReview > 0 ? "text-emerald-500" : "text-muted-foreground"}`} />
            </div>
            <div className="text-3xl font-bold">{dashboard.readyToReview}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Please report fit outcome
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div>
                <CardTitle>Needs Attention</CardTitle>
                <CardDescription>Cases requiring your input or review</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              {dashboard.fitPromptCases.length === 0 && dashboard.clarificationsPending === 0 ? (
                <div className="text-center py-10 text-muted-foreground">
                  <CheckCircle2 className="h-10 w-10 mx-auto text-muted-foreground/30 mb-3" />
                  <p>All caught up! No cases require your attention right now.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {dashboard.fitPromptCases.map((c) => (
                    <Link key={c.id} href={`/portal/cases/${c.id}`}>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors group gap-4">
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-medium">
                            {c.patientInitials}
                          </div>
                          <div>
                            <p className="font-medium group-hover:text-primary transition-colors">{c.productName}</p>
                            <p className="text-sm text-muted-foreground">Case {c.caseNumber}</p>
                          </div>
                        </div>
                        <Button size="sm" variant="secondary" className="w-full sm:w-auto bg-emerald-100 text-emerald-800 hover:bg-emerald-200">
                          Report Fit
                        </Button>
                      </div>
                    </Link>
                  ))}
                  
                  {/* Mock clarifications pending for now - normally would be fetched */}
                  {dashboard.clarificationsPending > 0 && (
                     <div className="p-4 border rounded-lg bg-amber-50 border-amber-200 flex items-center justify-between">
                       <div className="flex items-center gap-3">
                         <AlertCircle className="h-5 w-5 text-amber-600" />
                         <div>
                           <p className="font-medium text-amber-900">You have {dashboard.clarificationsPending} pending question{dashboard.clarificationsPending > 1 ? 's' : ''}</p>
                           <p className="text-sm text-amber-700">The lab needs details to proceed</p>
                         </div>
                       </div>
                       <Button size="sm" variant="outline" className="border-amber-300 text-amber-800 hover:bg-amber-100" asChild>
                         <Link href="/portal/cases">View</Link>
                       </Button>
                     </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle>Recent Cases</CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/portal/cases">View all <ArrowRight className="ml-2 h-4 w-4" /></Link>
              </Button>
            </CardHeader>
            <CardContent>
              {dashboard.recentCases.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <p>You haven't submitted any cases yet.</p>
                  <Button variant="link" asChild className="mt-2 text-secondary">
                    <Link href="/portal/submit">Submit your first case</Link>
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  {dashboard.recentCases.slice(0, 5).map((c) => (
                    <Link key={c.id} href={`/portal/cases/${c.id}`}>
                      <div className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors group">
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center font-medium">
                            {c.patientInitials}
                          </div>
                          <div>
                            <p className="font-medium group-hover:text-primary transition-colors">{c.patientInitials} - {c.productName}</p>
                            <p className="text-xs text-muted-foreground mt-0.5">Due {new Date(c.dueDate).toLocaleDateString()}</p>
                          </div>
                        </div>
                        <Badge variant="outline" className="capitalize">
                          {c.stage.replace('_', ' ')}
                        </Badge>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
