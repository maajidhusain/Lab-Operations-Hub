import { useEffect, useState } from "react";
import { Link } from "wouter";
import { CheckCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function OnboardingSuccess() {
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("session_id");
    if (!sessionId) {
      setStatus("success");
      return;
    }
    setStatus("success");
  }, []);

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full flex flex-col bg-background">
      <header className="w-full border-b bg-background/80 backdrop-blur">
        <div className="max-w-6xl mx-auto flex items-center px-6 py-4">
          <Link
            href="/"
            className="text-2xl font-logo font-bold tracking-tight leading-none hover:opacity-80 transition-opacity"
          >
            <span className="text-primary">Margin</span>
            <span className="text-foreground">&nbsp;OS</span>
          </Link>
        </div>
      </header>

      <div className="flex-1 flex items-center justify-center px-4">
        <div className="text-center space-y-6 max-w-md">
          <div className="flex justify-center">
            <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center">
              <CheckCircle className="h-10 w-10 text-primary" />
            </div>
          </div>
          <div className="space-y-2">
            <h1 className="text-3xl font-bold tracking-tight">You're all set.</h1>
            <p className="text-muted-foreground text-lg">
              Your lab is live and your subscription is active. Let's get to work.
            </p>
          </div>
          <Button asChild size="lg" className="font-semibold">
            <Link href="/">Go to your dashboard</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
