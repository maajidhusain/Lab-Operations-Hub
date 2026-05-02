import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useGetMe } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { RotateCcw, AlertTriangle } from "lucide-react";

export function Settings() {
  const { data: me, isLoading } = useGetMe();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [resetting, setResetting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    if (!isLoading) {
      if (!me) setLocation("/login");
      else if (me.role !== "lab_admin") setLocation("/");
    }
  }, [me, isLoading, setLocation]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48 mb-2" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!me || me.role !== "lab_admin") return null;

  const handleReset = async () => {
    setResetting(true);
    try {
      const base = (import.meta.env.VITE_API_BASE_URL ?? "/api").replace(/\/$/, "");
      const res = await fetch(`${base}/dev/reseed`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.message || `Reset failed (${res.status})`);
      }
      toast({ title: "Demo data reset", description: "All cases and invoices restored to seed state." });
      await queryClient.invalidateQueries();
      setConfirmOpen(false);
    } catch (err) {
      toast({
        title: "Reset failed",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-2xl">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground mt-1">Manage your lab and demo environment.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <RotateCcw className="h-5 w-5" />
            Demo Data
          </CardTitle>
          <CardDescription>
            Restore all cases, invoices, dentists, and outcomes to the original seed state. Useful before a fresh demo run.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!confirmOpen ? (
            <Button variant="outline" onClick={() => setConfirmOpen(true)}>
              <RotateCcw className="h-4 w-4 mr-2" />
              Reset Demo Data
            </Button>
          ) : (
            <div className="rounded-md border border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-900 p-4 space-y-3">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                <div className="text-sm">
                  <p className="font-medium text-amber-900 dark:text-amber-100">This will replace all current data.</p>
                  <p className="text-amber-800 dark:text-amber-200 mt-1">
                    Every case, invoice, message, and outcome will be deleted and recreated from the seed. This cannot be undone.
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="destructive"
                  onClick={handleReset}
                  disabled={resetting}
                >
                  {resetting ? "Resetting…" : "Yes, reset everything"}
                </Button>
                <Button variant="ghost" onClick={() => setConfirmOpen(false)} disabled={resetting}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
