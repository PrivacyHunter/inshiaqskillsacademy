import { Clock3 } from "lucide-react";
import { BRAND } from "@/lib/site";
import type { coursesCountdown } from "@/lib/courses-notice";

export function CoursesNotice({ message, countdown }: { message: string; countdown?: ReturnType<typeof coursesCountdown> }) {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center border-y border-border bg-soft px-5 py-12 text-center">
      <img src={BRAND.emblem.url} alt="INSHIAQ SKILLS ACADEMY" className="mb-5 h-16 w-16 object-contain" />
      <Clock3 className="mb-3 h-6 w-6 text-secondary-foreground" />
      <p className="max-w-3xl break-words font-display text-3xl font-bold leading-relaxed text-foreground">{message}</p>
      {countdown && countdown.total > 0 && <>
        <p className="mt-5 text-sm text-muted-foreground">Courses go live in</p>
        <dl className="mt-3 grid w-full max-w-md grid-cols-4 gap-2 sm:gap-4" aria-label="Time until courses go live" role="timer">
          {([
            ["Days", countdown.days], ["Hours", countdown.hours], ["Minutes", countdown.minutes], ["Seconds", countdown.seconds],
          ] as const).map(([label, value]) => <div key={label} className="min-w-0 border-t-2 border-gold bg-card px-1 py-3 sm:px-3">
            <dd className="break-all font-display text-2xl font-bold tabular-nums text-primary sm:text-4xl">{String(value).padStart(2, "0")}</dd>
            <dt className="mt-1 text-xs text-muted-foreground">{label}</dt>
          </div>)}
        </dl>
      </>}
    </div>
  );
}