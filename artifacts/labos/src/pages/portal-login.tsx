import { Link, useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useLogin, useListDemoAccounts } from "@workspace/api-client-react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Separator } from "@/components/ui/separator";

const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

export function PortalLogin() {
  const [location, setLocation] = useLocation();
  const { toast } = useToast();
  const { data: demoAccounts } = useListDemoAccounts();

  const form = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const params = new URLSearchParams(
    typeof window !== "undefined" ? window.location.search : "",
  );
  const returnTo = params.get("returnTo");

  const loginMutation = useLogin({
    mutation: {
      onSuccess: (data) => {
        if (data.role === "dentist") {
          if (returnTo && returnTo.startsWith("/portal")) {
            setLocation(returnTo);
          } else {
            setLocation("/portal");
          }
        } else {
          setLocation("/");
        }
      },
      onError: (error) => {
        toast({
          title: "Login failed",
          description: (error instanceof Error ? error.message : null) || "Please check your credentials and try again.",
          variant: "destructive",
        });
      },
    },
  });

  function onSubmit(values: z.infer<typeof loginSchema>) {
    loginMutation.mutate({ data: values });
  }

  const fillDemo = (email: string, pass: string) => {
    form.setValue("email", email);
    form.setValue("password", pass);
  };

  const dentistAccounts = demoAccounts?.filter(a => a.role === 'dentist') || [];

  return (
    <div
      className="relative min-h-screen w-full bg-cover bg-center bg-no-repeat bg-fixed flex flex-col"
      style={{ backgroundImage: "url('/landing-bg.jpg')" }}
    >
      <div className="absolute inset-0 bg-gradient-to-b from-white/40 via-white/10 to-white/0 pointer-events-none" />

      <header className="relative z-10 w-full border-b border-white/40 bg-white/70 backdrop-blur-md shadow-sm">
        <div className="max-w-6xl mx-auto flex items-center justify-between px-6 py-4">
          <Link
            href="/"
            className="text-2xl font-logo font-bold tracking-tight leading-none hover:opacity-80 transition-opacity"
            data-testid="link-portal-login-home"
          >
            <span className="text-primary">Lab</span><span className="text-foreground">OS</span>
          </Link>
          <Link
            href="/login"
            className="text-xs inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
            data-testid="link-portal-login-back-chooser"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Choose account type
          </Link>
        </div>
      </header>

      <div className="relative flex-1 flex items-center justify-center px-4 py-10">
       <div className="w-full max-w-md">
        <Card className="border border-white/60 shadow-2xl shadow-primary/15 bg-white/90 backdrop-blur-md">
          <CardContent className="pt-6">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input placeholder="doctor@practice.com" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Password</FormLabel>
                      <FormControl>
                        <Input type="password" placeholder="••••••••" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button 
                  type="submit" 
                  className="w-full font-medium" 
                  disabled={loginMutation.isPending}
                >
                  {loginMutation.isPending ? "Signing in..." : "Sign in"}
                </Button>
              </form>
            </Form>

            {dentistAccounts.length > 0 && (
              <div className="mt-8">
                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <Separator />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-card px-2 text-muted-foreground">Demo Accounts</span>
                  </div>
                </div>
                <div className="mt-4 space-y-2">
                  {dentistAccounts.map((account) => (
                    <div 
                      key={account.email}
                      className="flex items-center justify-between p-3 rounded-lg border bg-muted/30 cursor-pointer hover:bg-muted transition-colors"
                      onClick={() => fillDemo(account.email, account.password)}
                    >
                      <div>
                        <p className="text-sm font-medium">{account.name}</p>
                        <p className="text-xs text-muted-foreground">{account.description}</p>
                      </div>
                      <Button variant="secondary" size="sm">Fill</Button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
       </div>
      </div>

      <LabosTicker />
    </div>
  );
}

const TICKER_METRICS: { value: string; label: string }[] = [
  { value: "12,400+", label: "cases tracked monthly" },
  { value: "98.4%", label: "on-time delivery rate" },
  { value: "47%", label: "fewer remakes" },
  { value: "3.2×", label: "faster case turnaround" },
  { value: "$1.8M", label: "in faster invoicing per lab" },
  { value: "18 hrs", label: "saved per technician / week" },
  { value: "120+", label: "labs running on LabOS" },
  { value: "24/7", label: "rx-ingest from any practice" },
];

function LabosTicker() {
  const items = [...TICKER_METRICS, ...TICKER_METRICS];
  return (
    <div className="relative z-10 w-full border-t border-white/40 bg-foreground/95 text-background backdrop-blur-md overflow-hidden">
      <div className="flex animate-marquee whitespace-nowrap py-3">
        {items.map((m, i) => (
          <div key={i} className="flex items-center gap-2 px-6 shrink-0">
            <span className="text-primary font-black text-sm tracking-tight">{m.value}</span>
            <span className="text-background/80 text-xs uppercase tracking-wider">{m.label}</span>
            <span className="text-background/30 ml-4">•</span>
          </div>
        ))}
      </div>
    </div>
  );
}
