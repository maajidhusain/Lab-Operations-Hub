import { ReactNode } from "react";
import { Link } from "wouter";
import { useGetMe } from "@workspace/api-client-react";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

type Role = "lab_admin" | "technician" | "dentist";

interface RequireRoleProps {
  allow: Role[];
  children: ReactNode;
}

export function RequireRole({ allow, children }: RequireRoleProps) {
  const { data: user, isLoading } = useGetMe();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user || !allow.includes(user.role as Role)) {
    return (
      <div className="flex flex-col items-center justify-center py-20 px-6 text-center">
        <div className="h-16 w-16 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mb-5 border border-amber-200">
          <ShieldAlert className="h-8 w-8" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight mb-2" data-testid="text-admin-only-title">
          Admins only
        </h1>
        <p className="text-muted-foreground max-w-md mb-6">
          This area is restricted to lab administrators. If you need access,
          ask an admin on your team to update your role.
        </p>
        <Button asChild variant="outline" data-testid="button-admin-only-back">
          <Link href="/">Back to dashboard</Link>
        </Button>
      </div>
    );
  }

  return <>{children}</>;
}
