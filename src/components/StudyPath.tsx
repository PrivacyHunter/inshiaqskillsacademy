import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, BookOpen, Compass, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { recommendStudyPath } from "@/lib/study-path.functions";
import { formatPrice } from "@/lib/site";

type StudyResult = Awaited<ReturnType<typeof recommendStudyPath>>;

export function StudyPath() {
  const recommend = useServerFn(recommendStudyPath);
  const [goals, setGoals] = useState("");
  const [topics, setTopics] = useState("");
  const [experience, setExperience] = useState<"beginner" | "some" | "experienced">("beginner");
  const [result, setResult] = useState<StudyResult | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    setResult(null);
    try {
      setResult(await recommend({ data: { goals: goals.trim(), topics: topics.trim(), experience } }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "A study path could not be prepared. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section id="study-path" aria-labelledby="study-path-title" className="border-y border-border bg-soft py-12 sm:py-16">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16">
        <div>
          <span className="inline-flex items-center gap-2 text-xs font-bold uppercase text-secondary-foreground"><Compass className="h-4 w-4" /> INSHIAQ learning guide</span>
          <h2 id="study-path-title" className="mt-3 font-display text-3xl font-bold text-foreground sm:text-4xl">Your next skill starts here.</h2>
          <p className="mt-4 max-w-md leading-relaxed text-muted-foreground">Tell us what you want to achieve. We’ll suggest a learning path from available INSHIAQ courses.</p>
          <div className="mt-6 h-1 w-16 bg-gold" />
        </div>
        <div>
          <form onSubmit={(event) => void submit(event)} className="space-y-5 border-t-2 border-gold bg-card p-5 shadow-soft sm:p-7">
            <div className="space-y-2"><Label htmlFor="learning-goals">Your learning goal</Label><Textarea id="learning-goals" required minLength={8} maxLength={500} value={goals} onChange={(event) => setGoals(event.target.value)} placeholder="e.g. I want to start freelancing and build a portfolio" className="min-h-24" /></div>
            <div className="space-y-2"><Label htmlFor="learning-topics">Topics you enjoy</Label><Input id="learning-topics" required minLength={2} maxLength={240} value={topics} onChange={(event) => setTopics(event.target.value)} placeholder="e.g. design, e-commerce, computers" /></div>
            <div className="space-y-2"><Label htmlFor="learning-level">Your experience</Label><select id="learning-level" value={experience} onChange={(event) => setExperience(event.target.value as typeof experience)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><option value="beginner">Just starting</option><option value="some">Some experience</option><option value="experienced">Experienced</option></select></div>
            <Button type="submit" disabled={pending} className="w-full">{pending ? <><Loader2 className="h-4 w-4 animate-spin" /> Finding your path...</> : <>Find my study path <ArrowRight className="h-4 w-4" /></>}</Button>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          </form>
          {result && <div aria-live="polite" className="mt-6 border-t-2 border-primary bg-card p-5 shadow-soft sm:p-7">
            <h3 className="font-display text-xl font-bold text-foreground">Your INSHIAQ study path</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{result.introduction}</p>
            <ol className="mt-6 space-y-5">{result.recommendations.map(({ course, reason, studyStep }, index) => <li key={course.id} className="flex gap-4 border-t border-border pt-5"><span className="flex h-9 w-9 shrink-0 items-center justify-center bg-primary font-display text-sm font-bold text-primary-foreground">{String(index + 1).padStart(2, "0")}</span><div className="min-w-0 flex-1"><p className="text-xs font-bold uppercase text-secondary-foreground">{course.level ?? "Course"} · {formatPrice(course.price, course.is_free)}</p><h4 className="mt-1 font-display text-lg font-bold text-foreground">{course.title}</h4><p className="mt-2 text-sm text-muted-foreground">{reason}</p><p className="mt-2 text-sm text-foreground"><BookOpen className="mr-1 inline h-4 w-4 text-secondary-foreground" /> {studyStep}</p><Button asChild size="sm" variant="outline" className="mt-3"><Link to="/courses/$slug" params={{ slug: course.slug }}>View course <ArrowRight className="h-4 w-4" /></Link></Button></div></li>)}</ol>
            <p className="mt-6 border-l-2 border-gold pl-3 text-sm text-muted-foreground">{result.nextStep}</p>
          </div>}
        </div>
      </div>
    </section>
  );
}