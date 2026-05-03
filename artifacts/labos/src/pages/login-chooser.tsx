import { Link } from "wouter";
import { motion } from "framer-motion";
import { Building2, Stethoscope, ArrowRight, ArrowLeft } from "lucide-react";

const OPTIONS = [
  {
    href: "/login/lab",
    testid: "card-signin-lab",
    icon: <Building2 className="h-7 w-7" />,
    eyebrow: "For dental labs",
    title: "I run a lab",
    body: "Lab admins, technicians, and operations staff. Manage cases, dentists, and the production floor.",
    cta: "Sign in as a lab",
  },
  {
    href: "/portal/login",
    testid: "card-signin-dentist",
    icon: <Stethoscope className="h-7 w-7" />,
    eyebrow: "For dentists",
    title: "I'm a dentist",
    body: "Submit prescriptions, track your cases, and message your lab — from the practice you already work with.",
    cta: "Sign in as a dentist",
  },
];

export function LoginChooser() {
  return (
    <div
      className="relative min-h-screen w-full bg-cover bg-center bg-no-repeat bg-fixed flex flex-col"
      style={{ backgroundImage: "url('/landing-bg.jpg')" }}
    >
      <div className="absolute inset-0 bg-gradient-to-b from-white/70 via-white/40 to-white/20 pointer-events-none" />

      <header className="relative z-10 w-full border-b border-white/40 bg-white/70 backdrop-blur-md shadow-sm">
        <div className="max-w-6xl mx-auto flex items-center justify-between px-6 py-4">
          <Link
            href="/"
            className="text-2xl font-logo font-bold tracking-tight leading-none hover:opacity-80 transition-opacity"
            data-testid="link-chooser-home"
          >
            <span className="text-primary">Margin</span>
            <span className="text-foreground">&nbsp;OS</span>
          </Link>
          <Link
            href="/"
            className="text-sm inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
            data-testid="link-chooser-back-home"
          >
            <ArrowLeft className="h-4 w-4" /> Back to home
          </Link>
        </div>
      </header>

      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 py-12 md:py-16">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="text-center max-w-2xl mx-auto mb-10 md:mb-12 space-y-3"
        >
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground font-semibold">
            Welcome back
          </p>
          <h1 className="text-3xl md:text-5xl font-bold tracking-tight">
            How will you be signing in?
          </h1>
          <p className="text-muted-foreground text-base md:text-lg">
            Margin OS is one platform with two sides — the lab that makes the work,
            and the dentist who prescribes it.
          </p>
        </motion.div>

        <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 gap-5 md:gap-6">
          {OPTIONS.map((opt, i) => (
            <motion.div
              key={opt.href}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.6,
                delay: 0.15 + i * 0.1,
                ease: [0.16, 1, 0.3, 1],
              }}
            >
              <Link
                href={opt.href}
                data-testid={opt.testid}
                className="group block h-full rounded-2xl border border-border bg-white/85 backdrop-blur-md p-7 md:p-8 shadow-lg shadow-primary/5 hover:shadow-xl hover:shadow-primary/10 hover:-translate-y-1 hover:border-primary/40 transition-all"
              >
                <div className="flex items-start justify-between mb-6">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary border border-primary/20 group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                    {opt.icon}
                  </div>
                  <ArrowRight className="h-5 w-5 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all" />
                </div>
                <p className="text-[10px] uppercase tracking-[0.2em] font-semibold text-muted-foreground mb-1.5">
                  {opt.eyebrow}
                </p>
                <h2 className="text-2xl font-bold tracking-tight mb-2">
                  {opt.title}
                </h2>
                <p className="text-sm text-muted-foreground leading-relaxed mb-6">
                  {opt.body}
                </p>
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                  {opt.cta}
                  <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
                </span>
              </Link>
            </motion.div>
          ))}
        </div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.5 }}
          className="text-sm text-muted-foreground text-center mt-10 md:mt-12"
        >
          New lab?{" "}
          <Link
            href="/onboarding"
            className="text-primary hover:underline font-semibold"
            data-testid="link-chooser-onboarding"
          >
            Onboard your lab
          </Link>
        </motion.p>
      </div>
    </div>
  );
}
