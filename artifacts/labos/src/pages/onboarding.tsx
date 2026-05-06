import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useQueryClient } from "@tanstack/react-query";
import {
  useSignupLab,
  getGetMeQueryKey,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft,
  ArrowRight,
  Sparkles,
  Check,
  Phone,
  Zap,
  Shield,
  CreditCard,
  Lock,
} from "lucide-react";
import { cn } from "@/lib/utils";

const LAB_SIZES = [
  { value: "1-2", label: "1–2 people (just me / small bench)" },
  { value: "3-10", label: "3–10 people" },
  { value: "11-25", label: "11–25 people" },
  { value: "25+", label: "25+ people" },
] as const;

type PlanId = "bench" | "studio" | "partner";

const PLANS: {
  id: PlanId;
  name: string;
  price: number;
  tagline: string;
  badge?: string;
  highlight: boolean;
  features: { text: string; icon?: React.ReactNode }[];
}[] = [
  {
    id: "partner",
    name: "Partner",
    price: 300,
    tagline: "White-glove service. Built for serious labs.",
    badge: "Best value",
    highlight: true,
    features: [
      { text: "Everything in Studio" },
      { text: "Dedicated on-call account manager", icon: <Phone className="h-3 w-3 text-primary" /> },
      { text: "Real-time data sync (sub-minute latency)", icon: <Zap className="h-3 w-3 text-primary" /> },
      { text: "Priority data processing & higher throughput", icon: <Zap className="h-3 w-3 text-primary" /> },
      { text: "Guided onboarding & migration", icon: <Shield className="h-3 w-3 text-primary" /> },
      { text: "99.9% uptime SLA guarantee", icon: <Shield className="h-3 w-3 text-primary" /> },
    ],
  },
  {
    id: "studio",
    name: "Studio",
    price: 250,
    tagline: "For the growing independent lab.",
    highlight: false,
    features: [
      { text: "Everything in Bench" },
      { text: "Unlimited practices" },
      { text: "Remake & fit-rate analytics" },
      { text: "SLA trend reports" },
      { text: "Shipping label generation" },
      { text: "Priority email support" },
    ],
  },
  {
    id: "bench",
    name: "Bench",
    price: 100,
    tagline: "Core workflow tools for a small lab.",
    highlight: false,
    features: [
      { text: "AI Rx intake & parsing" },
      { text: "Case tracking & SLA timers" },
      { text: "Dentist portal (up to 15 practices)" },
      { text: "Basic invoicing" },
      { text: "Email support" },
    ],
  },
];

const onboardingSchema = z.object({
  plan: z.enum(["bench", "studio", "partner"], {
    required_error: "Please select a plan to continue",
  }),
  labName: z.string().trim().min(2, "Lab name must be at least 2 characters"),
  labSize: z.enum(["1-2", "3-10", "11-25", "25+"], {
    required_error: "Pick the size that's closest to your lab",
  }),
  phone: z.string().trim().optional(),
  ownerName: z.string().trim().min(2, "Please enter your full name"),
  ownerEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email("Enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Za-z]/, "Password must contain a letter")
    .regex(/[0-9]/, "Password must contain a number"),
  cardName: z.string().trim().min(2, "Cardholder name is required"),
  cardNumber: z
    .string()
    .min(1, "Card number is required")
    .regex(/^[\d\s]{19}$/, "Enter a valid 16-digit card number"),
  cardExpiry: z
    .string()
    .regex(/^(0[1-9]|1[0-2])\/\d{2}$/, "Use MM/YY format"),
  cardCvc: z
    .string()
    .regex(/^\d{3,4}$/, "Enter a 3 or 4 digit security code"),
});

type OnboardingValues = z.infer<typeof onboardingSchema>;

const STEPS = [
  { id: 1, label: "Your lab & plan" },
  { id: 2, label: "Account & payment" },
] as const;

const STEP_FIELDS: Record<1 | 2, (keyof OnboardingValues)[]> = {
  1: ["plan", "labName", "labSize", "phone"],
  2: ["ownerName", "ownerEmail", "password", "cardName", "cardNumber", "cardExpiry", "cardCvc"],
};

export function Onboarding() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [step, setStep] = useState<1 | 2>(1);

  const form = useForm<OnboardingValues>({
    resolver: zodResolver(onboardingSchema),
    mode: "onTouched",
    defaultValues: {
      plan: "partner",
      labName: "",
      labSize: undefined as unknown as OnboardingValues["labSize"],
      phone: "",
      ownerName: "",
      ownerEmail: "",
      password: "",
      cardName: "",
      cardNumber: "",
      cardExpiry: "",
      cardCvc: "",
    },
  });

  const selectedPlan = form.watch("plan");

  const signupMutation = useSignupLab({
    mutation: {
      onSuccess: async () => {
        await queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
        toast({
          title: "Welcome to Margin OS",
          description: "Your lab is set up and ready to go.",
        });
        setLocation("/");
      },
      onError: (error) => {
        const message =
          (error instanceof Error ? error.message : null) ||
          "Something went wrong creating your account. Please try again.";
        const isEmailConflict = /already exists/i.test(message);
        if (isEmailConflict) {
          form.setError("ownerEmail", {
            type: "manual",
            message: "An account with this email already exists.",
          });
          setStep(2);
        }
        toast({
          title: isEmailConflict ? "Email already in use" : "Couldn't create your lab",
          description: message,
          variant: "destructive",
        });
      },
    },
  });

  async function handleNext() {
    const valid = await form.trigger(STEP_FIELDS[1]);
    if (valid) setStep(2);
  }

  function onSubmit(values: OnboardingValues) {
    signupMutation.mutate({
      data: {
        labName: values.labName.trim(),
        labSize: values.labSize,
        ownerName: values.ownerName.trim(),
        ownerEmail: values.ownerEmail.trim().toLowerCase(),
        password: values.password,
        phone: values.phone?.trim() ? values.phone.trim() : null,
      },
    });
  }

  const activePlan = PLANS.find((p) => p.id === selectedPlan) ?? PLANS[2];

  return (
    <div className="min-h-screen w-full flex flex-col bg-background">
      <header className="w-full border-b bg-background/80 backdrop-blur">
        <div className="max-w-6xl mx-auto flex items-center justify-between px-6 py-4">
          <Link
            href="/"
            className="text-2xl font-logo font-bold tracking-tight leading-none hover:opacity-80 transition-opacity"
            data-testid="link-onboarding-home"
          >
            <span className="text-primary">Margin</span>
            <span className="text-foreground">&nbsp;OS</span>
          </Link>
          <Link
            href="/"
            className="text-sm inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
            data-testid="link-onboarding-back-home"
          >
            <ArrowLeft className="h-4 w-4" /> Back to home
          </Link>
        </div>
      </header>

      <div className="flex-1 flex items-start justify-center px-4 py-10 md:py-14">
        <div className={cn("w-full space-y-6", step === 1 ? "max-w-5xl" : "max-w-xl")}>
          <div className="text-center space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-accent/80 border border-accent-border px-3 py-1 text-xs font-medium text-accent-foreground">
              <Sparkles className="h-3.5 w-3.5" />
              Set up your lab in under 2 minutes
            </div>
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
              Onboard your lab
            </h1>
            <p className="text-muted-foreground max-w-md mx-auto">
              We'll create your workspace, add a starter set of products and
              demo cases so you can explore, then drop you straight into your
              dashboard.
            </p>
          </div>

          <StepIndicator current={step} />

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
              {step === 1 && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 items-start">
                  <Card className="shadow-lg">
                    <CardContent className="pt-6 pb-6 px-6 md:px-8 space-y-5">
                      <FormField
                        control={form.control}
                        name="labName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Lab name</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="Precision Dental Lab"
                                autoComplete="organization"
                                data-testid="input-lab-name"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="labSize"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Lab size</FormLabel>
                            <Select
                              onValueChange={field.onChange}
                              value={field.value ?? ""}
                            >
                              <FormControl>
                                <SelectTrigger data-testid="select-lab-size">
                                  <SelectValue placeholder="How many people work at your lab?" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {LAB_SIZES.map((s) => (
                                  <SelectItem key={s.value} value={s.value}>
                                    {s.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="phone"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>
                              Phone{" "}
                              <span className="text-xs font-normal text-muted-foreground">
                                (optional)
                              </span>
                            </FormLabel>
                            <FormControl>
                              <Input
                                placeholder="(555) 123-4567"
                                autoComplete="tel"
                                data-testid="input-phone"
                                {...field}
                              />
                            </FormControl>
                            <FormDescription>
                              We'll only use this if our team needs to reach
                              you about your account.
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="plan"
                        render={() => (
                          <FormItem>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <div className="flex items-center justify-between pt-2">
                        <Button
                          type="button"
                          variant="ghost"
                          asChild
                          data-testid="button-onboarding-cancel"
                        >
                          <Link href="/">Cancel</Link>
                        </Button>
                        <Button
                          type="button"
                          onClick={handleNext}
                          className="font-medium"
                          data-testid="button-onboarding-next"
                        >
                          Continue <ArrowRight className="ml-2 h-4 w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>

                  <PlanSelector
                    selected={selectedPlan}
                    onChange={(id) => form.setValue("plan", id, { shouldValidate: true })}
                  />
                </div>
              )}

              {step === 2 && (
                <div className="space-y-5">
                  <SelectedPlanBadge plan={activePlan} />

                  <Card className="shadow-lg">
                    <CardContent className="pt-6 pb-6 px-6 md:px-8 space-y-5">
                      <p className="text-sm font-semibold text-foreground">Account details</p>

                      <FormField
                        control={form.control}
                        name="ownerName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Your full name</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="Jane Smith"
                                autoComplete="name"
                                data-testid="input-owner-name"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="ownerEmail"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Work email</FormLabel>
                            <FormControl>
                              <Input
                                type="email"
                                placeholder="you@yourlab.com"
                                autoComplete="email"
                                data-testid="input-owner-email"
                                {...field}
                              />
                            </FormControl>
                            <FormDescription>
                              You'll use this to sign in. Each email can only
                              be tied to one account.
                            </FormDescription>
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
                              <Input
                                type="password"
                                placeholder="At least 8 characters"
                                autoComplete="new-password"
                                data-testid="input-password"
                                {...field}
                              />
                            </FormControl>
                            <FormDescription>
                              Minimum 8 characters, with at least one letter
                              and one number.
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <div className="border-t pt-5 space-y-4">
                        <div className="flex items-center gap-2">
                          <CreditCard className="h-4 w-4 text-muted-foreground" />
                          <p className="text-sm font-semibold text-foreground">Payment details</p>
                          <div className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
                            <Lock className="h-3 w-3" />
                            Secured
                          </div>
                        </div>

                        <FormField
                          control={form.control}
                          name="cardName"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Cardholder name</FormLabel>
                              <FormControl>
                                <Input
                                  placeholder="Jane Smith"
                                  autoComplete="cc-name"
                                  data-testid="input-card-name"
                                  {...field}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="cardNumber"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Card number</FormLabel>
                              <FormControl>
                                <Input
                                  placeholder="1234 5678 9012 3456"
                                  autoComplete="cc-number"
                                  inputMode="numeric"
                                  maxLength={19}
                                  data-testid="input-card-number"
                                  {...field}
                                  onChange={(e) => {
                                    const raw = e.target.value.replace(/\D/g, "").slice(0, 16);
                                    const formatted = raw.replace(/(.{4})/g, "$1 ").trim();
                                    field.onChange(formatted);
                                  }}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <div className="grid grid-cols-2 gap-4">
                          <FormField
                            control={form.control}
                            name="cardExpiry"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Expiry</FormLabel>
                                <FormControl>
                                  <Input
                                    placeholder="MM/YY"
                                    autoComplete="cc-exp"
                                    inputMode="numeric"
                                    maxLength={5}
                                    data-testid="input-card-expiry"
                                    {...field}
                                    onChange={(e) => {
                                      const raw = e.target.value.replace(/\D/g, "").slice(0, 4);
                                      const formatted =
                                        raw.length > 2
                                          ? `${raw.slice(0, 2)}/${raw.slice(2)}`
                                          : raw;
                                      field.onChange(formatted);
                                    }}
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={form.control}
                            name="cardCvc"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>CVC</FormLabel>
                                <FormControl>
                                  <Input
                                    placeholder="123"
                                    autoComplete="cc-csc"
                                    inputMode="numeric"
                                    maxLength={4}
                                    data-testid="input-card-cvc"
                                    {...field}
                                    onChange={(e) => {
                                      field.onChange(e.target.value.replace(/\D/g, "").slice(0, 4));
                                    }}
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        <p className="text-xs text-muted-foreground">
                          You'll be charged{" "}
                          <strong>${activePlan.price}/month</strong> for the{" "}
                          <strong>{activePlan.name}</strong> plan. Cancel anytime from
                          your settings.
                        </p>
                      </div>

                      <div className="flex items-center justify-between pt-2">
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => setStep(1)}
                          disabled={signupMutation.isPending}
                          data-testid="button-onboarding-back"
                        >
                          <ArrowLeft className="mr-2 h-4 w-4" /> Back
                        </Button>
                        <Button
                          type="submit"
                          className="font-medium"
                          disabled={signupMutation.isPending}
                          data-testid="button-onboarding-create"
                        >
                          {signupMutation.isPending
                            ? "Setting up your lab..."
                            : `Pay $${activePlan.price}/mo & start`}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}
            </form>
          </Form>

          <p className="text-center text-sm text-muted-foreground">
            Already a customer?{" "}
            <Link
              href="/login"
              className="text-link hover:underline font-medium"
              data-testid="link-onboarding-signin"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

function PlanSelector({
  selected,
  onChange,
}: {
  selected: PlanId;
  onChange: (id: PlanId) => void;
}) {
  return (
    <div className="space-y-3">
      <p className="text-sm font-semibold text-foreground">Choose your plan</p>
      {PLANS.map((plan) => {
        const isSelected = selected === plan.id;
        return (
          <button
            key={plan.id}
            type="button"
            onClick={() => onChange(plan.id)}
            className={cn(
              "w-full text-left rounded-xl border p-4 transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary",
              plan.highlight && !isSelected
                ? "border-primary/30 bg-primary/3"
                : "border-border bg-card",
              isSelected
                ? "border-primary ring-2 ring-primary bg-primary/5 shadow-sm"
                : "hover:border-border-hover hover:shadow-sm",
            )}
            data-testid={`plan-${plan.id}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="font-semibold text-sm">{plan.name}</span>
                  {plan.badge && (
                    <span className="text-[10px] font-semibold uppercase tracking-wide bg-primary text-primary-foreground rounded-full px-2 py-0.5">
                      {plan.badge}
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground mb-3">{plan.tagline}</p>
                <ul className="space-y-1.5">
                  {plan.features.map((f, i) => (
                    <li key={i} className="flex items-center gap-2 text-xs text-foreground/80">
                      {f.icon ?? <Check className="h-3 w-3 text-primary shrink-0" />}
                      {f.text}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="shrink-0 text-right">
                <div className="text-xl font-bold leading-none">${plan.price}</div>
                <div className="text-[10px] text-muted-foreground mt-0.5">/month</div>
                <div
                  className={cn(
                    "mt-3 w-5 h-5 rounded-full border-2 flex items-center justify-center mx-auto transition-colors",
                    isSelected
                      ? "border-primary bg-primary"
                      : "border-border bg-background",
                  )}
                >
                  {isSelected && <Check className="h-3 w-3 text-primary-foreground" />}
                </div>
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}

function SelectedPlanBadge({
  plan,
}: {
  plan: (typeof PLANS)[number];
}) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-primary/20 bg-primary/5 px-4 py-3">
      <div className="flex-1 text-sm">
        <span className="text-muted-foreground">Selected plan: </span>
        <span className="font-semibold">{plan.name}</span>
        <span className="text-muted-foreground"> · ${plan.price}/month</span>
      </div>
      <button
        type="button"
        className="text-xs text-primary hover:underline"
        onClick={() => {
          document.querySelector<HTMLElement>("[data-testid='button-onboarding-back']")?.click();
        }}
      >
        Change
      </button>
    </div>
  );
}

function StepIndicator({ current }: { current: 1 | 2 }) {
  return (
    <div
      className="flex items-center justify-center gap-3"
      aria-label="Onboarding progress"
    >
      {STEPS.map((s, i) => {
        const isComplete = current > s.id;
        const isCurrent = current === s.id;
        return (
          <div key={s.id} className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <div
                className={cn(
                  "flex items-center justify-center h-7 w-7 rounded-full border text-xs font-semibold transition-colors",
                  isComplete
                    ? "bg-primary text-primary-foreground border-primary"
                    : isCurrent
                    ? "bg-foreground text-background border-foreground"
                    : "bg-muted text-muted-foreground border-border",
                )}
                data-testid={`step-indicator-${s.id}`}
              >
                {isComplete ? <Check className="h-3.5 w-3.5" /> : s.id}
              </div>
              <span
                className={cn(
                  "text-sm font-medium",
                  isCurrent || isComplete
                    ? "text-foreground"
                    : "text-muted-foreground",
                )}
              >
                {s.label}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <div className="h-px w-6 md:w-10 bg-border" />
            )}
          </div>
        );
      })}
    </div>
  );
}
