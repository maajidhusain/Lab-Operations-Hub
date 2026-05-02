import { useState } from "react";
import { useLocation } from "wouter";
import {
  useLogin,
  useListDemoAccounts,
  useGetMe,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Activity, Lock, ChevronRight } from "lucide-react";

export function Login() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: demoAccounts } = useListDemoAccounts();
  const { data: me } = useGetMe();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // If already authenticated as lab staff, jump straight to cockpit
  if (me && me.role !== "dentist") {
    setLocation("/");
    return null;
  }

  const loginMutation = useLogin({
    mutation: {
      onSuccess: async (data) => {
        await queryClient.invalidateQueries();
        if (data.role === "dentist") {
          toast({
            title: "Lab staff access only",
            description: "The cockpit is for lab admins and technicians.",
            variant: "destructive",
          });
          return;
        }
        setLocation("/");
      },
      onError: (error) => {
        toast({
          title: "Login failed",
          description:
            (error instanceof Error ? error.message : null) ||
            "Please check your credentials and try again.",
          variant: "destructive",
        });
      },
    },
  });

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email || !password) return;
    loginMutation.mutate({ data: { email, password } });
  }

  function fillDemo(demoEmail: string, demoPassword: string) {
    setEmail(demoEmail);
    setPassword(demoPassword);
  }

  const labAccounts = (demoAccounts ?? []).filter(
    (a) => a.role !== "dentist",
  );

  return (
    <div className="min-h-screen w-full flex bg-background">
      {/* Left: brand panel */}
      <div className="hidden lg:flex flex-col justify-between w-1/2 bg-foreground text-white p-12 relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.06] pointer-events-none"
          style={{
            backgroundImage:
              "linear-gradient(hsl(var(--primary)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--primary)) 1px, transparent 1px)",
            backgroundSize: "32px 32px",
          }}
        />
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-9 h-9 rounded-sm bg-primary flex items-center justify-center shadow-lg ring-1 ring-primary/40">
            <Activity className="w-4 h-4 text-primary-foreground" />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-wider uppercase">
              Lab Cockpit
            </div>
            <div className="text-[11px] uppercase tracking-widest text-white/50 font-mono">
              Mission Control
            </div>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <h1 className="text-4xl font-semibold leading-[1.1] tracking-tight">
            One screen.
            <br />
            <span className="text-primary">Every case.</span>
            <br />
            Zero guesswork.
          </h1>
          <p className="text-base text-white/70 leading-relaxed max-w-sm">
            The clinical operations console for independent dental labs.
            Triage clarifications, watch the production floor, and ship
            on time — all from one cockpit.
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            {[
              "Live ops feed",
              "Clarification triage",
              "Stage tracking",
              "Fit-rate insight",
            ].map((tag) => (
              <span
                key={tag}
                className="px-2.5 py-1 rounded-sm bg-white/5 border border-white/10 text-xs uppercase tracking-wider text-white/70 font-mono"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>

        <div className="relative z-10 text-[11px] uppercase tracking-widest text-white/40 font-mono">
          v1.0 · station 01
        </div>
      </div>

      {/* Right: login */}
      <div className="flex-1 flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-sm space-y-8">
          <div className="lg:hidden flex items-center gap-3">
            <div className="w-9 h-9 rounded-sm bg-primary flex items-center justify-center shadow-md">
              <Activity className="w-4 h-4 text-primary-foreground" />
            </div>
            <div className="text-sm font-semibold tracking-wider uppercase">
              Lab Cockpit
            </div>
          </div>

          <div>
            <div className="text-[11px] uppercase tracking-widest text-muted-foreground font-mono mb-2">
              Sign in
            </div>
            <h2 className="text-2xl font-semibold tracking-tight">
              Welcome back, technician.
            </h2>
            <p className="text-sm text-muted-foreground mt-1.5">
              Use your lab credentials to enter the cockpit.
            </p>
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
                Email
              </label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@lab.com"
                className="rounded-sm h-10"
                required
                data-testid="input-email"
                autoComplete="email"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
                Password
              </label>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="rounded-sm h-10"
                required
                data-testid="input-password"
                autoComplete="current-password"
              />
            </div>
            <Button
              type="submit"
              className="w-full h-10 rounded-sm font-medium shadow-md hover:shadow-lg ring-1 ring-primary/30 transition-shadow"
              disabled={loginMutation.isPending}
              data-testid="button-login"
            >
              <Lock className="w-3.5 h-3.5 mr-2" />
              {loginMutation.isPending ? "Signing in…" : "Enter Cockpit"}
              <ChevronRight className="w-4 h-4 ml-1.5" />
            </Button>
          </form>

          {labAccounts.length > 0 && (
            <div className="space-y-2 pt-2">
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-mono">
                Demo accounts
              </div>
              <div className="space-y-1.5">
                {labAccounts.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => fillDemo(acc.email, acc.password)}
                    className="w-full text-left px-3 py-2 rounded-sm bg-card border border-border hover:border-primary/40 hover:shadow-sm transition-all flex items-center justify-between group"
                    data-testid={`button-demo-${acc.role}`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">
                        {acc.name}
                      </div>
                      <div className="text-[11px] text-muted-foreground font-mono truncate">
                        {acc.email}
                      </div>
                    </div>
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold group-hover:text-primary">
                      Use
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
