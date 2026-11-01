import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { useCoursesNotice } from "@/hooks/useCoursesNotice";
import { COURSES_NOTICE_KEY, launchAtFromPakistanInput, launchAtToPakistanInput } from "@/lib/courses-notice";
import { supabase } from "@/integrations/supabase/client";

export function CoursesNoticeSettings() {
  const { notice, isPending, error } = useCoursesNotice();
  const qc = useQueryClient();
  const [enabled, setEnabled] = useState(notice.enabled);
  const [message, setMessage] = useState(notice.message);
  const [launchTime, setLaunchTime] = useState(launchAtToPakistanInput(notice.launchAt));
  const [saving, setSaving] = useState(false);
  useEffect(() => { setEnabled(notice.enabled); setMessage(notice.message); setLaunchTime(launchAtToPakistanInput(notice.launchAt)); }, [notice.enabled, notice.message, notice.launchAt]);

  const save = async () => {
    if (!message.trim()) { toast.error("Enter a courses message"); return; }
    const launchAt = launchAtFromPakistanInput(launchTime);
    if (launchTime && !launchAt) { toast.error("Enter a valid launch date and time"); return; }
    setSaving(true);
    try {
      const { error: saveError } = await supabase.from("site_settings").upsert({
        key: COURSES_NOTICE_KEY, value: JSON.stringify({ enabled, message: message.trim(), ...(launchAt ? { launchAt } : {}) }), updated_at: new Date().toISOString(),
      });
      if (saveError) throw saveError;
      await qc.invalidateQueries({ queryKey: [COURSES_NOTICE_KEY] });
      toast.success("Courses availability saved");
    } catch { toast.error("Courses availability could not be saved. Please try again."); }
    finally { setSaving(false); }
  };

  return (
    <section className="mb-8 border-b border-border pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="font-display text-xl">Courses availability</h2>
        <div className="flex items-center gap-3"><Label htmlFor="courses-coming-soon">Coming soon</Label><Switch id="courses-coming-soon" checked={enabled} onCheckedChange={setEnabled} disabled={isPending || saving} /></div>
      </div>
      <Label htmlFor="courses-notice-message" className="mt-5 block">Courses message</Label>
      <Textarea id="courses-notice-message" className="mt-2 max-w-2xl" rows={2} maxLength={300} value={message} onChange={(e) => setMessage(e.target.value)} disabled={isPending || saving} />
      <Label htmlFor="courses-launch-time" className="mt-5 block">Courses live date & time (Pakistan · UTC+5)</Label>
      <div className="mt-2 flex max-w-2xl flex-wrap items-center gap-3">
        <Input id="courses-launch-time" type="datetime-local" value={launchTime} onChange={(e) => setLaunchTime(e.target.value)} disabled={isPending || saving} className="w-full min-w-0 sm:w-72" />
        {launchTime && <Button variant="ghost" onClick={() => setLaunchTime("")} disabled={isPending || saving}>Clear timer</Button>}
      </div>
      {launchTime && launchAtFromPakistanInput(launchTime) && <p className="mt-2 text-sm text-muted-foreground">{new Intl.DateTimeFormat("en-PK", { timeZone: "Asia/Karachi", weekday: "long", dateStyle: undefined, year: "numeric", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(launchAtFromPakistanInput(launchTime) ?? "")))} · Pakistan time</p>}
      {error && <p className="mt-2 text-sm text-destructive">Courses settings are unavailable. Please try again later.</p>}
      <Button className="mt-3" onClick={() => void save()} disabled={isPending || saving || !!error}><Save className="h-4 w-4" />{saving ? "Saving…" : "Save availability"}</Button>
    </section>
  );
}