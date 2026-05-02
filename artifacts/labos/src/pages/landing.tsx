import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { ContainerScroll } from "@/components/ui/container-scroll-animation";
import { DashboardPreview } from "@/components/landing/dashboard-preview";
import {
  Sparkles,
  PhoneOff,
  Target,
  BookOpen,
  Users,
  ExternalLink,
} from "lucide-react";

const TESTIMONIALS = [
  {
    quote:
      "most of the time when we get phone calls from a doctor I look at my phone and I think okay what happened with that case… usually my career or in my experience the feedback that I get is probably 75 to 80% negative",
    name: "Lewis Sharp",
    role: "Owner, Sharp Dental Lab · 47-year veteran",
    href: "https://www.youtube.com/watch?v=THDRAx0REGA",
  },
  {
    quote:
      "what we need from you folks out there is to fill out these things thoroughly from from the doctor's name to the patient name to the due dates to what appliance you want to the shades… you would not go out of your way just to send a prescription down to a walgreens or a rite aid without signing it without looking at it without being specific",
    name: "Lab Manager, Shatkin FIRST",
    role: "Removable department · specialist implant lab",
    href: "https://www.youtube.com/watch?v=H3JVw_lfdJI",
  },
  {
    quote:
      "doctors and labs don't communicate very well… this is a very it's an intricate thing that labs do despite the fact that these days it seems more like it's a it's a photocopy process… it has to fit within microns of tolerances and it has to match subtle gradients of shade and to think that you're going to get that and not have very good communication with your lab team to do it you couldn't get that without communicating in any facet of your business",
    name: "David Lesh",
    role: "Lab consultant · former VP of operations, Clear Choice",
    href: "https://www.youtube.com/watch?v=YZqVgv8nOlw",
  },
  {
    quote:
      "that process is like at least 10 days, if not more… realistically, it's like it could take a month… that's not including back and forth. Like, let's just say if the crown doesn't fit, do you send it back to the lab? Yeah. At least two weeks in the best case. Each time you send it back and forth.",
    name: "Ira",
    role: "Owner, multi-provider dental practice · Austin, TX",
    href: "https://www.youtube.com/watch?v=dm--Pb6oL8c",
  },
  {
    quote:
      "like many dentists I've been frustrated over the years when I go to put a crown in a patient's mouth a bridge a partial and it just doesn't fit so frustrating to me and to the patients makes them feel like they're not in good hands when that happens",
    name: "General Dentist",
    role: "Customer testimonial · Babichenko Dental Lab",
    href: "https://www.youtube.com/watch?v=w81ASj_-5qc",
  },
  {
    quote:
      "pay a technician you find a good technician and you pay him well and then another dentist will pay him $10,000 a year more and take him from you",
    name: "Lewis Sharp",
    role: "Owner, Sharp Dental Lab",
    href: "https://www.youtube.com/watch?v=THDRAx0REGA",
  },
];

const VALUE_PROPS = [
  {
    icon: <Sparkles className="h-5 w-5" />,
    title: "Cut Rx clarification time by 70%",
    body: "AI Rx Intake extracts every paper, emailed, or photographed prescription into structured fields. Missing-field flags route to your dashboard with an AI-drafted clarification message ready to send.",
  },
  {
    icon: <PhoneOff className="h-5 w-5" />,
    title: "Make the phone stop being the enemy",
    body: "Catch ambiguous fields before the case enters production. The 75–80% negative call rate drops because the bad news is caught proactively — in writing, in the portal.",
  },
  {
    icon: <Target className="h-5 w-5" />,
    title: "Raise first-pass fit rate",
    body: "Per-case fit verification rolls into a lab-wide first-pass fit metric. The single most outcome-relevant word in operator language is 'fit' — we measure it case by case.",
  },
  {
    icon: <Users className="h-5 w-5" />,
    title: "Eliminate 'where's my case?' calls",
    body: "A white-labeled dentist portal shows live case status with a stage timeline. Dentists self-serve. Your phone stays quiet, your team stays in production.",
  },
  {
    icon: <BookOpen className="h-5 w-5" />,
    title: "Capture tribal knowledge before it walks out",
    body: "Per-dentist preferences — extra mesial contour, shades that skew dark, specific occlusion notes — survive when a senior tech leaves. Workforce-resilience, not just productivity.",
  },
];

export function Landing() {
  return (
    <div className="min-h-screen w-full flex flex-col bg-background text-foreground overflow-x-hidden">
      {/* Sticky header */}
      <header className="sticky top-0 z-40 w-full border-b border-border/80 bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70">
        <div className="max-w-6xl mx-auto flex items-center justify-between px-3 md:px-6 py-3 gap-2">
          <Link
            href="/"
            className="text-xl md:text-2xl font-black tracking-tighter leading-none shrink-0"
            data-testid="link-landing-home"
          >
            <span className="text-primary">Lab</span>
            <span className="text-foreground">OS</span>
          </Link>
          <div className="flex items-center gap-1 md:gap-3">
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="font-medium px-2 md:px-4 md:h-10"
              data-testid="button-header-signin"
            >
              <Link href="/login">Sign in</Link>
            </Button>
            <Button
              asChild
              size="sm"
              className="font-semibold bg-primary text-primary-foreground border border-primary-border px-3 md:px-4 md:h-10"
              data-testid="button-header-create-account"
            >
              <Link href="/onboarding">
                <span className="hidden sm:inline">Create account</span>
                <span className="sm:hidden">Sign up</span>
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section
        className="relative w-full flex items-center justify-center bg-cover bg-center bg-no-repeat py-12 md:py-28"
        style={{ backgroundImage: "url('/landing-bg.jpg')" }}
      >
        <div className="absolute inset-0 bg-gradient-to-b from-white/85 via-white/70 to-background" />
        <div className="relative max-w-4xl mx-auto px-4 md:px-6 text-center space-y-5 md:space-y-6">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-accent/80 border border-accent-border px-3 py-1 text-[11px] md:text-xs font-medium text-accent-foreground">
            <Sparkles className="h-3 w-3 md:h-3.5 md:w-3.5 shrink-0" />
            <span>AI-native OS for independent dental labs</span>
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-6xl font-black tracking-tight leading-[1.05]">
            The first software your{" "}
            <span className="text-primary">dental lab</span>
            <br className="hidden md:block" />
            {" "}will actually love.
          </h1>
          <p className="text-sm md:text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            LabOS catches incomplete prescriptions before they hit your bench, gives
            dentists their own portal so the phone stops ringing, and turns tribal
            knowledge into a workflow that survives any technician leaving.
          </p>
          <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 justify-center pt-1 md:pt-3">
            <Button
              asChild
              size="lg"
              className="font-semibold bg-primary text-primary-foreground border border-primary-border min-h-12 px-6 md:px-8 text-base w-full sm:w-auto"
              data-testid="button-hero-onboard"
            >
              <Link href="/onboarding">Onboard your lab</Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="font-medium min-h-12 px-5 md:px-6 text-base w-full sm:w-auto"
              data-testid="button-hero-signin"
            >
              <Link href="/login">Already a customer? Sign in</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Scroll-animated dashboard preview */}
      <section className="relative -mt-6 md:-mt-16">
        <ContainerScroll
          titleComponent={
            <div className="space-y-2 md:space-y-3 px-4">
              <p className="text-[10px] md:text-sm uppercase tracking-[0.2em] text-muted-foreground font-semibold">
                Built for the bench, not the boardroom
              </p>
              <h2 className="text-xl sm:text-3xl md:text-5xl font-bold tracking-tight leading-tight">
                One screen for every case, every dentist, every clarification.
              </h2>
            </div>
          }
        >
          <DashboardPreview />
        </ContainerScroll>
      </section>

      {/* Testimonials */}
      <section className="w-full bg-muted/30 border-y py-12 md:py-24">
        <div className="max-w-6xl mx-auto px-4 md:px-6 space-y-8 md:space-y-10">
          <div className="text-center space-y-3 max-w-2xl mx-auto">
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground font-semibold">
              In their own words
            </p>
            <h2 className="text-3xl md:text-4xl font-bold tracking-tight">
              Lab owners and dentists describing the pain we built LabOS to fix.
            </h2>
            <p className="text-muted-foreground">
              Verbatim quotes from publicly available interviews and podcasts. No
              paid endorsements, no fabricated testimonials.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {TESTIMONIALS.map((t, i) => (
              <article
                key={i}
                className="rounded-xl border bg-card p-6 flex flex-col justify-between shadow-sm"
                data-testid={`card-testimonial-${i}`}
              >
                <p className="text-sm leading-relaxed text-foreground/90 before:content-['“'] after:content-['”'] before:mr-0.5 after:ml-0.5">
                  {t.quote}
                </p>
                <div className="mt-5 pt-4 border-t">
                  <p className="font-semibold text-sm">{t.name}</p>
                  <p className="text-xs text-muted-foreground">{t.role}</p>
                  <a
                    href={t.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1 text-xs text-link hover:underline"
                  >
                    Source: YouTube <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Why LabOS / value props */}
      <section className="w-full py-12 md:py-24">
        <div className="max-w-6xl mx-auto px-4 md:px-6 space-y-8 md:space-y-10">
          <div className="text-center space-y-3 max-w-2xl mx-auto">
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground font-semibold">
              Why LabOS
            </p>
            <h2 className="text-3xl md:text-4xl font-bold tracking-tight">
              Built around the five pains every independent lab feels every day.
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {VALUE_PROPS.map((v) => (
              <article
                key={v.title}
                className="rounded-xl border bg-card p-6 shadow-sm hover:shadow-md transition-shadow"
                data-testid={`card-value-${v.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
              >
                <div className="w-10 h-10 rounded-md bg-accent text-accent-foreground border border-accent-border flex items-center justify-center mb-4">
                  {v.icon}
                </div>
                <h3 className="font-semibold text-lg leading-snug">{v.title}</h3>
                <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
                  {v.body}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="w-full border-t bg-foreground text-background">
        <div className="max-w-6xl mx-auto px-4 md:px-6 py-10 flex flex-col md:flex-row items-center justify-between gap-6">
          <div>
            <p className="text-2xl font-black tracking-tighter leading-none">
              <span className="text-primary">Lab</span>
              <span className="text-background">OS</span>
            </p>
            <p className="text-xs text-background/60 mt-2">
              © {new Date().getFullYear()} LabOS. The AI lab assistant that turns
              scribbled prescriptions into finished cases.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              asChild
              variant="ghost"
              className="text-background hover:text-background"
              data-testid="button-footer-signin"
            >
              <Link href="/login">Sign in</Link>
            </Button>
            <Button
              asChild
              className="font-semibold bg-primary text-primary-foreground border border-primary-border"
              data-testid="button-footer-create-account"
            >
              <Link href="/onboarding">Create account</Link>
            </Button>
          </div>
        </div>
      </footer>
    </div>
  );
}
