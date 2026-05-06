import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useGetMe } from "@workspace/api-client-react";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AdminLayout, PortalLayout } from "@/components/layout";
import { RequireRole } from "@/components/auth/require-role";
import { Login } from "@/pages/login";
import { LoginChooser } from "@/pages/login-chooser";
import { PortalLogin } from "@/pages/portal-login";
import { Landing } from "@/pages/landing";
import { Onboarding } from "@/pages/onboarding";
import { OnboardingSuccess } from "@/pages/onboarding-success";
import { AdminDashboard } from "@/pages/admin-dashboard";
import { CasesList } from "@/pages/cases-list";
import { CaseDetail } from "@/pages/case-detail";
import { CaseNew } from "@/pages/case-new";
import { DentistsList } from "@/pages/dentists-list";
import { DentistDetail } from "@/pages/dentist-detail";
import { InvoicesList } from "@/pages/invoices-list";
import { InvoiceDetail } from "@/pages/invoice-detail";
import { TeamList } from "@/pages/team-list";
import { Settings } from "@/pages/settings";
import { Products } from "@/pages/products";
import { PortalDashboard } from "@/pages/portal-dashboard";
import { PortalCaseSubmit } from "@/pages/portal-case-submit";
import { PortalCasesList } from "@/pages/portal-cases-list";
import { PortalCaseDetail } from "@/pages/portal-case-detail";
import { LabPreview } from "@/pages/lab-preview";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        const status = (error as { status?: number } | null)?.status;
        if (status === 401 || status === 403 || status === 404) return false;
        return failureCount < 2;
      },
    },
  },
});

function Router() {
  return (
    <Switch>
      <Route path="/lab-preview" component={LabPreview} />
      <Route path="/login" component={LoginChooser} />
      <Route path="/login/lab" component={Login} />
      <Route path="/portal/login" component={PortalLogin} />
      
      <Route path="/portal">
        <PortalLayout>
          <PortalDashboard />
        </PortalLayout>
      </Route>
      <Route path="/portal/submit">
        <PortalLayout>
          <PortalCaseSubmit />
        </PortalLayout>
      </Route>
      <Route path="/portal/cases">
        <PortalLayout>
          <PortalCasesList />
        </PortalLayout>
      </Route>
      <Route path="/portal/cases/:id">
        {params => (
          <PortalLayout>
            <PortalCaseDetail id={parseInt(params.id)} />
          </PortalLayout>
        )}
      </Route>

      <Route path="/" component={RootRoute} />
      <Route path="/onboarding" component={Onboarding} />
      <Route path="/onboarding/success" component={OnboardingSuccess} />
      <Route path="/cases/new">
        <AdminLayout>
          <CaseNew />
        </AdminLayout>
      </Route>
      <Route path="/cases">
        <AdminLayout>
          <CasesList />
        </AdminLayout>
      </Route>
      <Route path="/cases/:id">
        {params => {
          if (params.id === "new") {
            return (
              <AdminLayout>
                <CaseNew />
              </AdminLayout>
            );
          }
          return (
            <AdminLayout>
              <CaseDetail id={parseInt(params.id)} />
            </AdminLayout>
          );
        }}
      </Route>
      <Route path="/dentists">
        <AdminLayout>
          <DentistsList />
        </AdminLayout>
      </Route>
      <Route path="/dentists/:id">
        {params => (
          <AdminLayout>
            <DentistDetail id={parseInt(params.id)} />
          </AdminLayout>
        )}
      </Route>
      <Route path="/invoices">
        <AdminLayout>
          <RequireRole allow={["lab_admin"]}>
            <InvoicesList />
          </RequireRole>
        </AdminLayout>
      </Route>
      <Route path="/billing">
        <AdminLayout>
          <RequireRole allow={["lab_admin"]}>
            <InvoicesList />
          </RequireRole>
        </AdminLayout>
      </Route>
      <Route path="/invoices/:id">
        {params => (
          <AdminLayout>
            <RequireRole allow={["lab_admin"]}>
              <InvoiceDetail id={parseInt(params.id)} />
            </RequireRole>
          </AdminLayout>
        )}
      </Route>
      <Route path="/billing/:id">
        {params => (
          <AdminLayout>
            <RequireRole allow={["lab_admin"]}>
              <InvoiceDetail id={parseInt(params.id)} />
            </RequireRole>
          </AdminLayout>
        )}
      </Route>
      <Route path="/team">
        <AdminLayout>
          <RequireRole allow={["lab_admin"]}>
            <TeamList />
          </RequireRole>
        </AdminLayout>
      </Route>
      <Route path="/products">
        <AdminLayout>
          <RequireRole allow={["lab_admin", "technician"]}>
            <Products />
          </RequireRole>
        </AdminLayout>
      </Route>
      <Route path="/settings">
        <AdminLayout>
          <RequireRole allow={["lab_admin"]}>
            <Settings />
          </RequireRole>
        </AdminLayout>
      </Route>

      <Route component={NotFound} />
    </Switch>
  );
}

function RootRoute() {
  const { data: user, isLoading } = useGetMe();

  if (isLoading) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (user && user.role === "dentist") {
    return <Redirect to="/portal" />;
  }

  if (user) {
    return (
      <AdminLayout>
        <AdminDashboard />
      </AdminLayout>
    );
  }

  return <Landing />;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
