import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AdminLayout, PortalLayout } from "@/components/layout";
import { Login } from "@/pages/login";
import { PortalLogin } from "@/pages/portal-login";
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
import { PortalDashboard } from "@/pages/portal-dashboard";
import { PortalCaseSubmit } from "@/pages/portal-case-submit";
import { PortalCasesList } from "@/pages/portal-cases-list";
import { PortalCaseDetail } from "@/pages/portal-case-detail";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient();

function Router() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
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

      <Route path="/">
        <AdminLayout>
          <AdminDashboard />
        </AdminLayout>
      </Route>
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
          <InvoicesList />
        </AdminLayout>
      </Route>
      <Route path="/billing">
        <AdminLayout>
          <InvoicesList />
        </AdminLayout>
      </Route>
      <Route path="/invoices/:id">
        {params => (
          <AdminLayout>
            <InvoiceDetail id={parseInt(params.id)} />
          </AdminLayout>
        )}
      </Route>
      <Route path="/billing/:id">
        {params => (
          <AdminLayout>
            <InvoiceDetail id={parseInt(params.id)} />
          </AdminLayout>
        )}
      </Route>
      <Route path="/team">
        <AdminLayout>
          <TeamList />
        </AdminLayout>
      </Route>
      <Route path="/settings">
        <AdminLayout>
          <Settings />
        </AdminLayout>
      </Route>

      <Route component={NotFound} />
    </Switch>
  );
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
