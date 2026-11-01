import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BadgeCheck, GraduationCap, Radio } from "lucide-react";
import { Layout, WhatsAppIcon } from "@/components/Layout";
import { CourseCard, type CourseSummary } from "@/components/CourseCard";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { SITE } from "@/lib/site";
import heroImage from "@/assets/hero-student.jpg";
import { useCoursesNotice } from "@/hooks/useCoursesNotice";
import { CoursesNotice } from "@/components/CoursesNotice";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "INSHIAQ SKILLS ACADEMY — Free & Paid Skill Courses in Urdu" },
      {
        name: "description",
        content:
          "Learn freelancing, design, e-commerce and computer skills with INSHIAQ SKILLS ACADEMY. Free and paid courses plus live training sessions since 2023.",
      },
      { property: "og:title", content: "INSHIAQ SKILLS ACADEMY — Empowering Minds | Building Futures" },
      {
        property: "og:description",
        content: "Free and paid online courses with live training sessions. Teaching since 2023.",
      },
    ],
  }),
  component: Home,
});

function Home() {
  const { notice, isComingSoon, countdown } = useCoursesNotice();
  const { data: courses } = useQuery({
    queryKey: ["home-courses"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("courses")
        .select("id,title,slug,short_description,thumbnail_url,category,level,duration,is_free,price")
        .eq("published", true)
        .order("sort_order")
        .limit(6);
      if (error) throw error;
      return (data ?? []) as CourseSummary[];
    },
  });

  const { data: sessions } = useQuery({
    queryKey: ["home-sessions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("live_sessions")
        .select("id,title,description,starts_at,join_link")
        .eq("is_active", true)
        .order("starts_at", { ascending: true })
        .limit(2);
      if (error) throw error;
      return data ?? [];
    },
  });

  const featured = courses?.[0];

  return (
    <Layout>
      <section className="relative isolate overflow-hidden bg-brand text-primary-foreground">
        <img src={heroImage} alt="Student learning online" className="absolute inset-0 -z-20 h-full w-full object-cover object-center" />
        <div className="absolute inset-0 -z-10 bg-primary/85" />
        <div className="mx-auto flex min-h-[440px] max-w-6xl flex-col justify-center px-5 py-12 sm:min-h-[500px] sm:px-8 lg:py-16">
          <div className="mb-5 flex items-center gap-2 text-xs font-bold uppercase text-gold">
            <span className="h-2 w-2 rounded-full bg-gold" /> Since {SITE.since}
          </div>
          <h1 className="max-w-3xl font-display text-4xl font-bold leading-tight sm:text-5xl lg:text-6xl">
            INSHIAQ <span className="block text-gold">SKILLS ACADEMY</span>
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-primary-foreground/85 sm:text-lg">
            Empowering minds. Building futures. Practical courses in Urdu, from your first free lesson to your next professional skill.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild size="lg" className="bg-gold font-bold text-gold-foreground hover:bg-gold/90">
              <Link to="/courses">Explore courses <ArrowRight className="h-4 w-4" /></Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="border-primary-foreground/60 bg-primary/30 text-primary-foreground hover:bg-primary-foreground hover:text-primary">
              <Link to="/free">Start learning free</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="mx-auto grid w-full max-w-6xl grid-cols-2 gap-3 px-4 pt-5 sm:gap-5 sm:px-8 lg:grid-cols-4">
        <Link to="/courses" className="group col-span-2 flex min-h-44 flex-col justify-between rounded-lg border border-border bg-card p-5 shadow-soft transition-transform duration-300 hover:-translate-y-1 sm:p-7">
          <GraduationCap className="h-9 w-9 text-primary" />
          <div>
            <h2 className="font-display text-xl font-bold text-foreground sm:text-2xl">Build a skill that moves you forward.</h2>
            <span className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-secondary-foreground">Explore programs <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></span>
          </div>
        </Link>
        <Link to="/free" className="group flex min-h-44 flex-col justify-between rounded-lg border border-border bg-secondary p-4 shadow-soft transition-transform duration-300 hover:-translate-y-1 sm:p-6">
          <BadgeCheck className="h-8 w-8 text-secondary-foreground" />
          <div><h2 className="font-display text-lg font-bold text-foreground sm:text-xl">Learn for free</h2><p className="mt-1 text-xs text-muted-foreground sm:text-sm">Start without a fee.</p></div>
        </Link>
        <Link to="/live" className="group flex min-h-44 flex-col justify-between rounded-lg bg-gold p-4 text-gold-foreground shadow-soft transition-transform duration-300 hover:-translate-y-1 sm:p-6">
          <Radio className="h-8 w-8" />
          <div><h2 className="font-display text-lg font-bold sm:text-xl">Live training</h2><p className="mt-1 text-xs opacity-80 sm:text-sm">Learn together, in real time.</p></div>
        </Link>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-8 sm:py-20">
        <div className="mb-7 flex items-end justify-between gap-4 border-b border-border pb-5">
          <div><p className="mb-2 text-xs font-bold uppercase text-secondary-foreground">The learning collection</p><h2 className="font-display text-2xl font-bold text-foreground sm:text-4xl">Explore our courses</h2></div>
          <Button asChild variant="ghost" className="shrink-0 text-secondary-foreground"><Link to="/courses">View all <ArrowRight className="h-4 w-4" /></Link></Button>
        </div>
        {isComingSoon ? <CoursesNotice message={notice.message} countdown={countdown} /> : <>
        {featured && (
          <div className="mb-5 grid overflow-hidden rounded-lg border border-border bg-card shadow-soft md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="min-h-52 bg-secondary md:min-h-72">
              {featured.thumbnail_url ? <img src={featured.thumbnail_url} alt={featured.title} className="h-full w-full object-cover" /> : <div className="flex h-full min-h-52 items-center justify-center bg-brand"><GraduationCap className="h-16 w-16 text-gold" /></div>}
            </div>
            <div className="flex flex-col justify-center p-6 sm:p-9">
              <p className="text-xs font-bold uppercase text-secondary-foreground">Featured course · {featured.is_free ? "Free" : "Paid"}</p>
              <h3 className="mt-3 font-display text-2xl font-bold text-foreground sm:text-3xl">{featured.title}</h3>
              {featured.short_description && <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-muted-foreground">{featured.short_description}</p>}
              <Button asChild className="mt-7 w-fit"><Link to="/courses/$slug" params={{ slug: featured.slug }}>View course <ArrowRight className="h-4 w-4" /></Link></Button>
            </div>
          </div>
        )}
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {(courses ?? []).slice(featured ? 1 : 0).map((course) => <CourseCard key={course.id} course={course} />)}
        </div>
        {courses?.length === 0 && <p className="py-12 text-center text-muted-foreground">Courses will appear here when published.</p>}
        </>}
      </section>

      <section className="bg-primary py-14 text-primary-foreground sm:py-20">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:px-8 md:grid-cols-2 md:items-center">
          <div><p className="mb-3 text-xs font-bold uppercase text-gold">Beyond the lessons</p><h2 className="font-display text-3xl font-bold sm:text-4xl">Learn with a community.</h2><p className="mt-4 max-w-lg text-primary-foreground/75">Stay close to upcoming courses and live training announcements through our official WhatsApp channel.</p></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Button asChild size="lg" className="bg-gold text-gold-foreground hover:bg-gold/90"><a href={SITE.whatsapp} target="_blank" rel="noreferrer"><WhatsAppIcon className="h-4 w-4" /> WhatsApp channel</a></Button>
            <Button asChild size="lg" variant="outline" className="border-primary-foreground/50 bg-transparent text-primary-foreground hover:bg-primary-foreground hover:text-primary"><Link to="/live">Live sessions <ArrowRight className="h-4 w-4" /></Link></Button>
          </div>
        </div>
      </section>
      {!!sessions?.length && <section className="mx-auto max-w-6xl px-4 py-10 sm:px-8"><h2 className="font-display text-2xl font-bold">Upcoming live sessions</h2><div className="mt-5 grid gap-3 sm:grid-cols-2">{sessions.map((session) => <Link key={session.id} to="/live" className="rounded-lg border border-border bg-card p-5 shadow-soft"><Radio className="h-5 w-5 text-secondary-foreground" /><h3 className="mt-3 font-display text-lg font-bold">{session.title}</h3><p className="mt-2 text-sm text-muted-foreground">{session.starts_at ? new Date(session.starts_at).toLocaleDateString() : "Date to be announced"}</p></Link>)}</div></section>}
    </Layout>
  );
}
