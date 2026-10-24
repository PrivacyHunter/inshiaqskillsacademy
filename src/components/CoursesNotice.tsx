import { Clock3 } from "lucide-react";
import { BRAND } from "@/lib/site";

export function CoursesNotice({ message }: { message: string }) {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center border-y border-border bg-soft px-5 py-12 text-center">
      <img src={BRAND.emblem.url} alt="INSHIAQ SKILLS ACADEMY" className="mb-5 h-16 w-16 object-contain" />
      <Clock3 className="mb-3 h-6 w-6 text-secondary-foreground" />
      <p className="max-w-3xl break-words font-display text-3xl font-bold leading-relaxed text-foreground">{message}</p>
    </div>
  );
}