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
import { ArrowLeft, ArrowRight, Sparkles, Check } from "lucide-react";

const LAB_SIZES = [
  { value: "1-2", label: "1–2 people (just me / small bench)" },
  { value: "3-10", label: "3–10 people" },
  { value: "11-25", label: "11–25 people" },
  { value: "25+", label: "25+ people" },
] as const;

const onboardingSchema = z.object({
  labName: z.string().trim().min(2, "Lab name must be at least 2 characters"),
  labSize: z.enum(["1-2", "3-10", "11-25", "25+"], {
    required_error: "Pick the size that's closest to your lab",
  }),
  phone: z.string().trim().optional(),
  ownerName: z
    .string()
    .trim()
    .min(2, "Please enter your full name"),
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
});

type OnboardingValues = z.infer<typeof onboardingSchema>;

const STEPS = [
  { id: 1, label: "About your lab" },
  { id: 2, label: "Your account" },
] as const;

const STEP_FIELDS: Record<1 | 2, (keyof OnboardingValues)[]> = {
  1: ["labName", "labSize", "phone"],
  2: ["ownerName", "ownerEmail", "password"],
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
      labName: "",
      labSize: undefined as unknown as OnboardingValues["labSize"],
      phone: "",
      ownerName: "",
      ownerEmail: "",
      password: "",
    },
  });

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

  return (
    <div className="min-h-screen w-full flex flex-col bg-background">
      <header className="w-full border-b bg-background/80 backdrop-blur">
        <div className="max-w-6xl mx-auto flex items-center justify-between px-6 py-4">
          <Link
            href="/"
            className="text-2xl font-logo font-bold tracking-tight leading-none hover:opacity-80 transition-opacity"
            data-testid="link-onboarding-home"
          >
            <span className="text-primary">Margin</span><span className="text-foreground">&nbsp;OS</span>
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

      <div className="flex-1 flex items-start justify-center px-4 py-12 md:py-16">
        <div className="w-full max-w-xl space-y-6">
          <div className="text-center space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-accent/80 border border-accent-border px-3 py-1 text-xs font-medium text-accent-foreground">
              <Sparkles className="h-3.5 w-3.5" />
              Set up your lab in under 2 minutes
            </div>
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
              Onboard your lab
            </h1>
            <p className="text-muted-foreground">
              We'll create your workspace, add a starter set of products and
              demo cases so you can explore, then drop you straight into your
              dashboard.
            </p>
          </div>

          <StepIndicator current={step} />

          <Card className="shadow-lg">
            <CardContent className="pt-6 pb-6 px-6 md:px-8">
              <Form {...form}>
                <form
                  onSubmit={form.handleSubmit(onSubmit)}
                  className="space-y-5"
                  noValidate
                >
                  {step === 1 && (
                    <>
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
                    </>
                  )}

                  {step === 2 && (
                    <>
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
                            ? "Creating your lab..."
                            : "Create lab & sign in"}
                        </Button>
                      </div>
                    </>
                  )}
                </form>
              </Form>
            </CardContent>
          </Card>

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

function StepIndicator({ current }: { current: 1 | 2 }) {
  return (
    <div className="flex items-center justify-center gap-3" aria-label="Onboarding progress">
      {STEPS.map((s, i) => {
        const isComplete = current > s.id;
        const isCurrent = current === s.id;
        return (
          <div key={s.id} className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <div
                className={`flex items-center justify-center h-7 w-7 rounded-full border text-xs font-semibold transition-colors ${
                  isComplete
                    ? "bg-primary text-primary-foreground border-primary"
                    : isCurrent
                    ? "bg-foreground text-background border-foreground"
                    : "bg-muted text-muted-foreground border-border"
                }`}
                data-testid={`step-indicator-${s.id}`}
              >
                {isComplete ? <Check className="h-3.5 w-3.5" /> : s.id}
              </div>
              <span
                className={`text-sm font-medium ${
                  isCurrent || isComplete
                    ? "text-foreground"
                    : "text-muted-foreground"
                }`}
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
