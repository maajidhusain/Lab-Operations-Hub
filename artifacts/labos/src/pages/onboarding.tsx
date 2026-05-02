import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Mail, ArrowLeft } from "lucide-react";

export function Onboarding() {
  return (
    <div className="min-h-screen w-full flex flex-col bg-background">
      <header className="w-full border-b bg-background/80 backdrop-blur">
        <div className="max-w-6xl mx-auto flex items-center justify-between px-6 py-4">
          <Link href="/" className="text-2xl font-black tracking-tighter leading-none">
            <span className="text-primary">Lab</span>
            <span className="text-foreground">OS</span>
          </Link>
          <Link href="/" className="text-sm inline-flex items-center gap-1 text-muted-foreground">
            <ArrowLeft className="h-4 w-4" /> Back to home
          </Link>
        </div>
      </header>

      <div className="flex-1 flex items-center justify-center px-4 py-16">
        <Card className="w-full max-w-lg shadow-lg">
          <CardContent className="pt-10 pb-8 px-8 text-center space-y-5">
            <div className="mx-auto w-12 h-12 rounded-full bg-accent flex items-center justify-center">
              <Mail className="h-5 w-5 text-foreground" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">
                Coming soon — we'll be in touch
              </h1>
              <p className="text-muted-foreground mt-3 leading-relaxed">
                Self-serve onboarding for new dental labs is on the way. In the meantime,
                our team manually onboards every new lab so we can map your existing
                workflow before you switch. We'll reach out within one business day.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
              <Button asChild variant="outline" className="font-medium">
                <Link href="/">Back to home</Link>
              </Button>
              <Button asChild className="font-medium">
                <Link href="/login">Already a customer? Sign in</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
