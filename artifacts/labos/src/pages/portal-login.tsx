import { useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useLogin, useListDemoAccounts, getGetMeQueryKey, clearCsrfToken } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

type Mode = "phone" | "email";

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export function PortalLogin() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: demoAccounts } = useListDemoAccounts();
  const [mode, setMode] = useState<Mode>("phone");
  const [phone, setPhone] = useState("");

  const greet = useMemo(() => greeting(), []);

  const form = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const params = new URLSearchParams(
    typeof window !== "undefined" ? window.location.search : "",
  );
  const returnTo = params.get("returnTo");

  const loginMutation = useLogin({
    mutation: {
      onSuccess: (data) => {
        clearCsrfToken();
        queryClient.setQueryData(getGetMeQueryKey(), data);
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
          description:
            (error instanceof Error ? error.message : null) ||
            "Please check your credentials and try again.",
          variant: "destructive",
        });
      },
    },
  });

  function onSubmit(values: z.infer<typeof loginSchema>) {
    loginMutation.mutate({ data: values });
  }

  function onPhoneContinue() {
    if (!phone.trim()) {
      toast({
        title: "Enter your phone number",
        description: "Or use your email address to sign in.",
        variant: "destructive",
      });
      return;
    }
    toast({
      title: "Phone sign-in coming soon",
      description: "For the demo, please use your email address to continue.",
    });
    setMode("email");
  }

  const dentistAccounts =
    demoAccounts?.filter((a) => a.role === "dentist") ?? [];

  const fillDemo = (email: string, password: string) => {
    setMode("email");
    form.setValue("email", email);
    form.setValue("password", password);
  };

  return (
    <div className="relative min-h-screen w-full bg-white text-[#003A30] flex flex-col overflow-hidden">
      {/* Header */}
      <header className="relative z-10 w-full">
        <div className="max-w-7xl mx-auto flex items-center justify-between px-6 sm:px-10 py-6">
          <Link
            href="/"
            className="text-2xl font-logo font-bold tracking-tight leading-none text-[#003A30] hover:opacity-80 transition-opacity"
            data-testid="link-portal-login-home"
          >
            <span>Margin&nbsp;</span>
            <span className="text-[#158915]">OS</span>
          </Link>
          <Link
            href="/"
            className="text-sm text-[#158915] hover:underline underline-offset-4"
            data-testid="link-portal-login-back-chooser"
          >
            Return to marginos.com
          </Link>
        </div>
      </header>

      {/* Main */}
      <main className="relative flex-1 flex items-center justify-center px-4 pb-24">
        {/* Big faded wordmark */}
        <h1
          aria-hidden="true"
          className="pointer-events-none select-none absolute top-12 sm:top-16 left-1/2 -translate-x-1/2 text-[14vw] sm:text-[10vw] leading-none font-light tracking-tight text-[#A1D0A1]/35 whitespace-nowrap"
          style={{ fontFamily: "'Inter', ui-sans-serif, system-ui" }}
        >
          {greet}
        </h1>

        {/* Card */}
        <div className="relative z-10 w-full max-w-[480px] mt-32 sm:mt-40">
          <div className="bg-white rounded-2xl shadow-[0_2px_24px_rgba(0,58,48,0.08)] ring-1 ring-[#003A30]/5 px-8 sm:px-10 py-9">
            <h2 className="text-[22px] font-semibold tracking-tight text-[#003A30] mb-7">
              Log in to your Margin OS Portal
            </h2>

            {mode === "phone" ? (
              <div className="space-y-5">
                <div className="space-y-2">
                  <label
                    htmlFor="phone"
                    className="text-[13px] text-[#003A30]/80"
                  >
                    Enter your phone number
                    <span className="text-[#158915]">*</span>
                  </label>
                  <div className="flex items-stretch border-b border-[#003A30]/30 focus-within:border-[#003A30] transition-colors">
                    <button
                      type="button"
                      className="flex items-center gap-1 pr-3 text-[#003A30]/70 hover:text-[#003A30] text-sm"
                      aria-label="Country"
                    >
                      <span className="text-base">🇺🇸</span>
                      <ChevronDown className="h-3.5 w-3.5" />
                    </button>
                    <span className="self-center text-[#003A30]/70 text-sm pr-1">
                      +1
                    </span>
                    <input
                      id="phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel-national"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="flex-1 bg-transparent border-0 focus:outline-none focus:ring-0 py-2 text-[15px] text-[#003A30] placeholder:text-[#003A30]/40"
                      placeholder=""
                      data-testid="input-portal-phone"
                    />
                    <Info className="self-center h-4 w-4 text-[#003A30]/40" />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setMode("email")}
                  className="text-[13px] text-[#003A30]/70 hover:text-[#003A30] inline-flex items-center gap-1 group"
                  data-testid="button-use-email"
                >
                  Use email address instead
                  <span className="transition-transform group-hover:translate-x-0.5">
                    →
                  </span>
                </button>

                <Button
                  type="button"
                  onClick={onPhoneContinue}
                  className="w-full h-12 rounded-lg text-[15px] font-medium text-white bg-[#A1D0A1] hover:bg-[#92c692] shadow-none"
                  data-testid="button-portal-continue"
                >
                  Continue
                </Button>

                <div className="text-center pt-1">
                  <a
                    href="#"
                    onClick={(e) => {
                      e.preventDefault();
                      toast({
                        title: "Password reset",
                        description:
                          "Contact your lab to reset your portal password.",
                      });
                    }}
                    className="text-[13px] text-[#158915] hover:underline underline-offset-4"
                    data-testid="link-forgot-password"
                  >
                    Forgot your password?
                  </a>
                </div>
              </div>
            ) : (
              <Form {...form}>
                <form
                  onSubmit={form.handleSubmit(onSubmit)}
                  className="space-y-5"
                >
                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem className="space-y-2">
                        <label
                          htmlFor="email"
                          className="text-[13px] text-[#003A30]/80"
                        >
                          Enter your email
                          <span className="text-[#158915]">*</span>
                        </label>
                        <FormControl>
                          <Input
                            id="email"
                            type="email"
                            autoComplete="email"
                            placeholder=""
                            className="!h-auto bg-transparent border-0 border-b border-[#003A30]/30 rounded-none px-0 py-2 text-[15px] text-[#003A30] focus-visible:border-[#003A30] focus-visible:ring-0 shadow-none"
                            data-testid="input-portal-email"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage className="text-[12px]" />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="password"
                    render={({ field }) => (
                      <FormItem className="space-y-2">
                        <label
                          htmlFor="password"
                          className="text-[13px] text-[#003A30]/80"
                        >
                          Password<span className="text-[#158915]">*</span>
                        </label>
                        <FormControl>
                          <Input
                            id="password"
                            type="password"
                            autoComplete="current-password"
                            placeholder=""
                            className="!h-auto bg-transparent border-0 border-b border-[#003A30]/30 rounded-none px-0 py-2 text-[15px] text-[#003A30] focus-visible:border-[#003A30] focus-visible:ring-0 shadow-none"
                            data-testid="input-portal-password"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage className="text-[12px]" />
                      </FormItem>
                    )}
                  />

                  <button
                    type="button"
                    onClick={() => setMode("phone")}
                    className="text-[13px] text-[#003A30]/70 hover:text-[#003A30] inline-flex items-center gap-1 group"
                    data-testid="button-use-phone"
                  >
                    Use phone number instead
                    <span className="transition-transform group-hover:translate-x-0.5">
                      →
                    </span>
                  </button>

                  <Button
                    type="submit"
                    disabled={loginMutation.isPending}
                    className="w-full h-12 rounded-lg text-[15px] font-medium text-white bg-[#A1D0A1] hover:bg-[#92c692] shadow-none disabled:opacity-70"
                    data-testid="button-portal-submit"
                  >
                    {loginMutation.isPending ? "Signing in…" : "Continue"}
                  </Button>

                  <div className="text-center pt-1">
                    <a
                      href="#"
                      onClick={(e) => {
                        e.preventDefault();
                        toast({
                          title: "Password reset",
                          description:
                            "Contact your lab to reset your portal password.",
                        });
                      }}
                      className="text-[13px] text-[#158915] hover:underline underline-offset-4"
                      data-testid="link-forgot-password"
                    >
                      Forgot your password?
                    </a>
                  </div>
                </form>
              </Form>
            )}
          </div>

          {dentistAccounts.length > 0 && (
            <div className="mt-6 px-2">
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#003A30]/50 mb-2">
                Demo accounts
              </p>
              <div className="flex flex-wrap gap-2">
                {dentistAccounts.map((account) => (
                  <button
                    key={account.email}
                    type="button"
                    onClick={() => fillDemo(account.email, account.password)}
                    className="text-[12px] px-3 py-1.5 rounded-full border border-[#003A30]/15 text-[#003A30] hover:bg-[#A1D0A1]/15 hover:border-[#A1D0A1] transition-colors"
                    data-testid={`button-demo-${account.email}`}
                  >
                    {account.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
