import { useGetAdminDashboard } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Activity, AlertCircle, CheckCircle2, Clock, DollarSign, ArrowRight, Pill } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";

export function AdminDashboard() {
  const { data: dashboard, isLoading } = useGetAdminDashboard();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <Skeleton className="h-8 w-48 mb-2" />
          <Skeleton className="h-4 w-64" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => (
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

  if (!dashboard) return null;

  return (
    <div className="space-y-6 md:space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Overview</h1>
          <p className="text-sm md:text-base text-muted-foreground mt-1">Here is what is happening at {dashboard.labName} today.</p>
        </div>
        <Button asChild className="w-full sm:w-auto">
          <Link href="/cases/new">New Case</Link>
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-l-4 border-l-blue-500">
          <CardContent className="p-6">
            <div className="flex items-center justify-between space-y-0 pb-2">
              <p className="text-sm font-medium leading-none">Total Open Cases</p>
              <FoldersIcon className="h-4 w-4 text-blue-500" />
            </div>
            <div className="text-2xl font-bold">{dashboard.totalOpenCases}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Active production
            </p>
          </CardContent>
        </Card>
        
        <Card className={dashboard.clarificationsPending > 0 ? "border-l-4 border-l-amber-500" : ""}>
          <CardContent className="p-6">
            <div className="flex items-center justify-between space-y-0 pb-2">
              <p className="text-sm font-medium leading-none">Clarifications Pending</p>
              <AlertCircle className={`h-4 w-4 ${dashboard.clarificationsPending > 0 ? "text-amber-500" : "text-muted-foreground"}`} />
            </div>
            <div className="text-2xl font-bold">{dashboard.clarificationsPending}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Awaiting dentist response
            </p>
          </CardContent>
        </Card>

        <Card className={dashboard.dueToday > 0 || dashboard.overdue > 0 ? "border-l-4 border-l-destructive" : ""}>
          <CardContent className="p-6">
            <div className="flex items-center justify-between space-y-0 pb-2">
              <p className="text-sm font-medium leading-none">Due Today / Overdue</p>
              <Clock className={`h-4 w-4 ${dashboard.dueToday > 0 || dashboard.overdue > 0 ? "text-destructive" : "text-muted-foreground"}`} />
            </div>
            <div className="text-2xl font-bold flex items-baseline gap-2">
              <span>{dashboard.dueToday}</span>
              <span className="text-sm text-destructive font-normal">/ {dashboard.overdue}</span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Requires immediate action
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between space-y-0 pb-2">
              <p className="text-sm font-medium leading-none">Revenue This Month</p>
              <DollarSign className="h-4 w-4 text-emerald-500" />
            </div>
            <div className="text-2xl font-bold">${dashboard.revenueThisMonth.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
              <span className="text-emerald-500 font-medium">94%</span> fit rate
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">
        <div className="lg:col-span-2 space-y-6 md:space-y-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Needs Attention</CardTitle>
                <CardDescription>Cases that are due soon or have pending questions</CardDescription>
              </div>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/cases">View all <ArrowRight className="ml-2 h-4 w-4" /></Link>
              </Button>
            </CardHeader>
            <CardContent>
              {dashboard.clarificationCases.length === 0 && dashboard.dueSoon.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <CheckCircle2 className="h-8 w-8 mx-auto text-emerald-500 mb-3" />
                  <p>All caught up!</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {[...dashboard.clarificationCases, ...dashboard.dueSoon].slice(0, 5).map((c) => (
                    <Link key={c.id} href={`/cases/${c.id}`}>
                      <div className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors group">
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center font-medium">
                            {c.patientInitials}
                          </div>
                          <div>
                            <p className="font-medium group-hover:text-primary transition-colors">{c.caseNumber}</p>
                            <p className="text-sm text-muted-foreground">{c.dentistName} • {c.productName}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <Badge variant={c.hasPendingClarification ? "secondary" : "outline"} className={c.hasPendingClarification ? "bg-amber-100 text-amber-800 hover:bg-amber-100" : ""}>
                            {c.hasPendingClarification ? "Awaiting Reply" : c.stage.replace('_', ' ')}
                          </Badge>
                          <p className="text-xs text-muted-foreground mt-1">
                            Due {new Date(c.dueDate).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6 md:space-y-8">
          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="relative border-l ml-4 space-y-6 pb-4">
                {dashboard.recentActivity.map((activity, i) => (
                  <div key={activity.id} className="relative pl-6">
                    <div className="absolute -left-1.5 top-1.5 w-3 h-3 rounded-full bg-background border-2 border-primary" />
                    <p className="text-sm">
                      <span className="font-medium">{activity.byUserName}</span> moved case to <Badge variant="secondary" className="text-[10px] uppercase tracking-wider">{activity.toStage.replace('_', ' ')}</Badge>
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {new Date(activity.at).toLocaleString(undefined, {
                        month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
                      })}
                    </p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function FoldersIcon(props: React.ComponentProps<"svg">) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z" />
    </svg>
  )
}
