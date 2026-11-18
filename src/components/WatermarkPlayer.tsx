import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Save, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { rewardWatchTick } from "@/lib/rewards.functions";

type Lecture = { id: string; title: string; video_url: string | null; course_id: string };
type Viewer = { id: string; email: string | null } | null;

/** Turns YouTube / Drive / Vimeo share links into embeddable, download-free players. */
export function toEmbed(url: string): { kind: "iframe" | "video"; src: string } {
  const yt = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/))([\w-]{11})/);
  if (yt) return { kind: "iframe", src: `https://www.youtube-nocookie.com/embed/${yt[1]}?modestbranding=1&rel=0&disablekb=1&iv_load_policy=3` };
  const drive = url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?id=)([\w-]+)/);
  if (drive) return { kind: "iframe", src: `https://drive.google.com/file/d/${drive[1]}/preview` };
  const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeo) return { kind: "iframe", src: `https://player.vimeo.com/video/${vimeo[1]}?dnt=1` };
  if (/\.(mp4|webm|m3u8|mov)(\?|$)/i.test(url)) return { kind: "video", src: url };
  return { kind: "iframe", src: url };
}

const SPOTS = [
  "left-[6%] top-[8%]", "right-[6%] top-[14%]", "left-[30%] top-[42%]",
  "right-[10%] bottom-[22%]", "left-[8%] bottom-[14%]", "right-[32%] top-[60%]",
];

export function WatermarkPlayer({
  lecture, viewer, open, onOpenChange, canTakeNotes,
}: {
  lecture: Lecture | null;
  viewer: Viewer;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canTakeNotes: boolean;
}) {
  const [spot, setSpot] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const rewardTick = useServerFn(rewardWatchTick);
  const rewardPending = useRef(false);
  const [watchRewardError, setWatchRewardError] = useState(false);
  useEffect(() => {
    setWatchRewardError(false);
    if (!open || !viewer || !lecture || !canTakeNotes) return;
    const timer = setInterval(() => {
      const video = videoRef.current;
      if (!video || video.paused || video.ended || video.readyState < 2 || document.visibilityState !== "visible" || video.playbackRate !== 1 || rewardPending.current) return;
      rewardPending.current = true;
      void rewardTick({ data: { lectureId: lecture.id } }).then(() => setWatchRewardError(false)).catch(() => setWatchRewardError(true)).finally(() => { rewardPending.current = false; });
    }, 5000);
    return () => clearInterval(timer);
  }, [open, viewer?.id, lecture?.id, canTakeNotes, rewardTick]);
  const [signed, setSigned] = useState<string | null>(null);
  const isStored = !!lecture?.video_url?.startsWith("storage:");
  useEffect(() => {
    setSigned(null);
    if (!open || !isStored || !lecture?.video_url) return;
    void supabase.storage.from("lecture-videos").createSignedUrl(lecture.video_url.slice(8), 60 * 60 * 3)
      .then(({ data, error }) => { if (error || !data) toast.error("Video access nahi mila"); else setSigned(data.signedUrl); });
  }, [open, isStored, lecture?.video_url]);
  const embed = useMemo(() => {
    if (isStored) return signed ? { kind: "video" as const, src: signed } : null;
    return lecture?.video_url ? toEmbed(lecture.video_url) : null;
  }, [lecture?.video_url, isStored, signed]);
  const stamp = `${viewer?.email ?? "guest"} · ${viewer?.id.slice(0, 8) ?? "preview"} · ${new Date().toLocaleDateString()}`;

  useEffect(() => {
    if (!open) return;
    const t = setInterval(() => setSpot((s) => (s + 1 + Math.floor(Math.random() * (SPOTS.length - 1))) % SPOTS.length), 4000);
    const block = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "f12" || ((e.ctrlKey || e.metaKey) && ["s", "u", "p"].includes(k)) || ((e.ctrlKey || e.metaKey) && e.shiftKey && ["i", "j", "c"].includes(k))) e.preventDefault();
    };
    window.addEventListener("keydown", block);
    return () => { clearInterval(t); window.removeEventListener("keydown", block); };
  }, [open]);

  useEffect(() => {
    if (!open || !lecture || !viewer || !canTakeNotes) return;
    setNote("");
    void supabase.from("lecture_notes").select("body").eq("lecture_id", lecture.id).eq("user_id", viewer.id).maybeSingle()
      .then(({ data }) => setNote(data?.body ?? ""));
  }, [open, lecture?.id, viewer?.id, canTakeNotes]);

  const resumeKey = lecture ? `asi-resume-${lecture.id}` : "";
  const onLoaded = () => {
    const v = videoRef.current;
    const saved = Number(localStorage.getItem(resumeKey) ?? 0);
    if (v && saved > 5 && saved < v.duration - 5) v.currentTime = saved;
  };
  const onTime = () => {
    const v = videoRef.current;
    if (v) localStorage.setItem(resumeKey, String(Math.floor(v.currentTime)));
  };
  const changeSpeed = (s: number) => {
    setSpeed(s);
    if (videoRef.current) videoRef.current.playbackRate = s;
  };

  const saveNote = async () => {
    if (!lecture || !viewer) return;
    setSaving(true);
    const { error } = await supabase.from("lecture_notes").upsert(
      { user_id: viewer.id, lecture_id: lecture.id, course_id: lecture.course_id, body: note.slice(0, 5000) },
      { onConflict: "user_id,lecture_id" },
    );
    setSaving(false);
    if (error) toast.error("Could not save note"); else toast.success("Note saved");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[95vh] max-w-4xl overflow-y-auto border-gold/40 p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle className="font-display">{lecture?.title}</DialogTitle>
          <DialogDescription className="inline-flex items-center gap-1 text-xs">
            <ShieldCheck className="h-3.5 w-3.5 text-success" /> Protected stream — personally watermarked to your account
          </DialogDescription>
        </DialogHeader>

        <div
          className="relative aspect-video w-full select-none overflow-hidden rounded-xl bg-brand"
          onContextMenu={(e) => e.preventDefault()}
        >
          {embed?.kind === "video" ? (
            <video
              ref={videoRef}
              src={embed.src}
              controls
              controlsList="nodownload noremoteplayback"
              disablePictureInPicture
              playsInline
              onLoadedMetadata={onLoaded}
              onTimeUpdate={onTime}
              className="h-full w-full"
            />
          ) : embed ? (
            <iframe
              src={embed.src}
              title={lecture?.title ?? "Lecture"}
              className="h-full w-full"
              allow="autoplay; encrypted-media; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              sandbox="allow-scripts allow-same-origin allow-presentation"
            />
          ) : (
            <p className="flex h-full items-center justify-center text-sm text-primary-foreground/80">No video link for this lecture yet.</p>
          )}
          {/* Blocks Drive/YouTube "open in new window" buttons in the top-right corner */}
          {embed?.kind === "iframe" && <div className="absolute right-0 top-0 h-16 w-24" />}
          <span
            className={`pointer-events-none absolute ${SPOTS[spot]} rounded bg-foreground/30 px-2 py-1 font-mono text-[11px] font-semibold text-primary-foreground/80 transition-all duration-1000 sm:text-xs`}
          >
            {stamp}
          </span>
          <span className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 font-mono text-[10px] text-primary-foreground/40">
            INSHIAQ SKILLS ACADEMY · {viewer?.email ?? ""}
          </span>
        </div>

        {embed?.kind === "video" && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted-foreground">Speed</span>
            {[0.75, 1, 1.25, 1.5, 2].map((s) => (
              <Button key={s} size="sm" variant={speed === s ? "secondary" : "outline"} onClick={() => changeSpeed(s)}>{s}x</Button>
            ))}
            <span className="ml-auto text-muted-foreground">Resumes where you left off</span>
          </div>
        )}
        {watchRewardError && <p role="alert" className="text-xs text-destructive">Watch rewards could not be saved. Playback remains available.</p>}

        {canTakeNotes && viewer && (
          <div className="space-y-2">
            <p className="text-sm font-semibold">My notes for this lecture</p>
            <Textarea rows={4} maxLength={5000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Write key points, timestamps or questions…" />
            <Button size="sm" onClick={() => void saveNote()} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save note
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
