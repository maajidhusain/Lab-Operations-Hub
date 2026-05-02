import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useLogin, useListDemoAccounts } from "@workspace/api-client-react";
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
      className="relative min-h-screen w-full bg-cover bg-center bg-no-repeat bg-fixed flex items-start justify-center pt-16 md:pt-24 pb-10 px-4"
      style={{ backgroundImage: "url('/landing-bg.jpg')" }}
    >
      <div className="absolute inset-0 bg-gradient-to-b from-white/40 via-white/10 to-white/0 pointer-events-none" />
      <div className="relative w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="inline-flex items-center gap-2 mb-4 px-3 py-1 rounded-full bg-white/70 backdrop-blur-sm border border-primary/20 text-xs font-semibold text-primary tracking-wide uppercase shadow-sm">
            <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
            Precision Dental Lab
          </div>
          <div className="mx-auto w-14 h-14 bg-white/85 backdrop-blur-md text-primary rounded-2xl flex items-center justify-center font-extrabold text-2xl mb-4 shadow-lg shadow-primary/10 border border-primary/20">
            L
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground drop-shadow-sm">Dentist Portal</h1>
          <p className="text-foreground/70 text-sm mt-2">Sign in to manage your cases</p>
        </div>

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
  );
}
