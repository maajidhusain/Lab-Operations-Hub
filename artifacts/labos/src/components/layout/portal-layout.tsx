import { ReactNode, useEffect } from "react";
import { Link, useLocation } from "wouter";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarFooter,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import {
  LayoutDashboard,
  Folders,
  PlusCircle,
  LogOut,
} from "lucide-react";
import { useGetMe, useLogout, getGetMeQueryKey, clearCsrfToken } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";

interface PortalLayoutProps {
  children: ReactNode;
}

export function PortalLayout({ children }: PortalLayoutProps) {
  const [location, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { data: user, isLoading } = useGetMe({
    query: { queryKey: getGetMeQueryKey(), retry: false },
  });
  const logout = useLogout({
    mutation: {
      onSuccess: () => {
        clearCsrfToken();
        queryClient.setQueryData(getGetMeQueryKey(), undefined);
        queryClient.removeQueries({ queryKey: getGetMeQueryKey() });
        setLocation("/portal/login");
      },
    },
  });

  const needsLogin = !isLoading && (!user || user.role !== "dentist");

  useEffect(() => {
    if (needsLogin) {
      const returnTo = encodeURIComponent(location || "/portal");
      setLocation(`/portal/login?returnTo=${returnTo}`);
    }
  }, [needsLogin, location, setLocation]);

  if (isLoading || needsLogin || !user) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-background">
        <div className="animate-pulse flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  const isSubmit = location === "/portal/submit";

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <Sidebar>
          <SidebarHeader className="border-b px-6 py-4">
            <Link href="/portal" className="flex items-center gap-2 font-semibold text-lg">
              <div className="w-6 h-6 rounded-md bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">
                M
              </div>
              <span>Margin OS Portal</span>
            </Link>
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupContent>
                <div className="px-2 py-2">
                  <Button asChild className="w-full justify-start gap-2 shadow-none" size="sm">
                    <Link href="/portal/submit">
                      <PlusCircle className="h-4 w-4" />
                      New Case
                    </Link>
                  </Button>
                </div>
              </SidebarGroupContent>
            </SidebarGroup>
            <SidebarGroup>
              <SidebarGroupLabel>Menu</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={location === "/portal"}>
                      <Link href="/portal">
                        <LayoutDashboard />
                        <span>Dashboard</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={location.startsWith("/portal/cases")}>
                      <Link href="/portal/cases">
                        <Folders />
                        <span>My Cases</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter className="border-t p-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center font-medium text-sm">
                {user.name.charAt(0)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{user.name}</p>
                <p className="text-xs text-muted-foreground truncate">{user.labName}</p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => logout.mutate()}
                className="shrink-0"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </SidebarFooter>
        </Sidebar>

        <main className="flex-1 min-w-0 flex flex-col">
          <div className="h-14 border-b flex items-center px-3 md:hidden bg-background sticky top-0 z-10">
            <SidebarTrigger className="mr-2 h-9 w-9" />
            <span className="font-semibold text-sm">Margin OS Portal</span>
          </div>
          {isSubmit ? (
            <div className="flex-1">{children}</div>
          ) : (
            <div className="flex-1 p-4 md:p-8 max-w-5xl mx-auto w-full">
              {children}
            </div>
          )}
        </main>
      </div>
    </SidebarProvider>
  );
}
