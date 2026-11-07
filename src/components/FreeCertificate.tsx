import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { CheckCircle2, Download, Eye, Loader2, LockKeyhole, PlayCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { getFreeCertStatus, startAd, tickAd, completeAd, issueFreeCertificate } from "@/lib/free-cert.functions";
import { ADS_REQUIRED, AD_SECONDS, isDirectAdUrl } from "@/lib/certificate-settings";
import { createFreeCertificatePdf, downloadFreeCertificate } from "@/lib/certificate-pdf";

export function FreeCertificate({ courseId }: { courseId: string }) {
  const status = useServerFn(getFreeCertStatus);
  const start = useServerFn(startAd);
  const tick = useServerFn(tickAd);
  const complete = useServerFn(completeAd);
  const issue = useServerFn(issueFreeCertificate);
  const q = useQuery({ queryKey: ["free-cert", courseId], queryFn: () => status({ data: { courseId } }), retry: false });
  const [ad, setAd] = useState<{ id: string; src: string; index: number } | null>(null);
  const [left, setLeft] = useState(AD_SECONDS);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const lastPosition = useRef(0);
  const activeSeconds = useRef(0);
  const ticking = useRef(false);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  useEffect(() => {
    if (!ad) return;
    activeSeconds.current = 0;
    const timer = setInterval(() => {
      const element = video.current;
      if (!element || element.paused || element.seeking || element.readyState < 3 || document.visibilityState !== "visible") { activeSeconds.current = 0; return; }
      activeSeconds.current++;
      if (activeSeconds.current < 5 || ticking.current) return;
      activeSeconds.current = 0;
      ticking.current = true;
      void tick({ data: { id: ad.id } }).then((r) => setLeft(AD_SECONDS - r.watched)).catch(() => {
        toast.error("Watch time could not be saved. Please try again.");
      }).finally(() => { ticking.current = false; });
    }, 1000);
    return () => clearInterval(timer);
  }, [ad, tick]);
  const play = async (index: number) => {
    setBusy(true);
    try {
      const result = await start({ data: { courseId, adIndex: index } });
      setLeft(AD_SECONDS); lastPosition.current = 0; setPlaying(false);
      setAd({ ...result, index });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not start ad"); }
    finally { setBusy(false); }
  };
  const finish = async () => {
    if (!ad || left > 0) return;
    setBusy(true);
    try { await complete({ data: { id: ad.id } }); setAd(null); await q.refetch(); toast.success("Ad submitted"); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Could not submit ad"); }
    finally { setBusy(false); }
  };
  const download = async () => {
    setBusy(true);
    try { await downloadFreeCertificate(await issue({ data: { courseId } })); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Could not download"); }
    finally { setBusy(false); }
  };
  const view = async () => {
    setBusy(true);
    try { const doc = await createFreeCertificatePdf(await issue({ data: { courseId } })); setPreview(URL.createObjectURL(doc.output("blob"))); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Could not open certificate"); }
    finally { setBusy(false); }
  };
  if (q.error) return <p className="text-destructive">Certificate progress could not be loaded. <Button variant="outline" onClick={() => void q.refetch()}>Retry</Button></p>;
  if (!q.data?.passed) return null;
  const { watched, ads, completed } = q.data;
  const done = watched === ADS_REQUIRED;
  const next = Array.from({ length: ADS_REQUIRED }, (_, i) => i + 1).find((i) => !completed.includes(i));
  return (
    <section className="space-y-4 border-b border-border py-6">
      <h2 className="font-display text-2xl">Free e-certificate</h2>
      <p className="text-sm text-muted-foreground">{watched}/{ADS_REQUIRED} ads submitted · Each ad: 60 seconds</p>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
        {ads.map((src, i) => {
          const number = i + 1;
          const finished = completed.includes(number);
          return <Button key={number} variant={finished ? "secondary" : "outline"} disabled={busy || finished || number !== next || !isDirectAdUrl(src)} onClick={() => void play(number)} className="h-14 flex-col gap-1 text-xs">
            {finished ? <CheckCircle2 className="h-4 w-4 text-success" /> : number === next ? <PlayCircle className="h-4 w-4" /> : <LockKeyhole className="h-4 w-4" />} Ad {number}
          </Button>;
        })}
      </div>
      {next && !isDirectAdUrl(ads[next - 1] ?? "") && <p className="text-sm text-muted-foreground">Ad {next} is not available yet.</p>}
      {done && <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => void view()} disabled={busy}><Eye className="h-4 w-4" /> View certificate</Button><Button onClick={() => void download()} disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Download free certificate</Button></div>}
      <Dialog open={!!preview} onOpenChange={(open) => { if (!open) setPreview(null); }}>
        <DialogContent className="max-w-5xl"><DialogHeader><DialogTitle>Free e-certificate</DialogTitle><DialogDescription>Certificate of completion</DialogDescription></DialogHeader>
          {preview && <iframe src={preview} title="Watermarked certificate" className="h-[65vh] w-full border border-border" />}
          <Button disabled={busy} onClick={() => void download()}><Download className="h-4 w-4" /> Download certificate</Button>
        </DialogContent>
      </Dialog>
      <Dialog open={!!ad} onOpenChange={(open) => { if (!open) { setAd(null); if (left > 0) toast.info("Incomplete ad was not counted."); } }}>
        <DialogContent className="max-w-3xl"><DialogHeader><DialogTitle>Ad {ad?.index} of {ADS_REQUIRED}</DialogTitle><DialogDescription>{left > 0 ? `${left}s remaining` : "Watching complete — submit this ad."}</DialogDescription></DialogHeader>
          {ad && <video key={ad.id} ref={video} src={ad.src} playsInline loop controls={false} preload="auto" disablePictureInPicture controlsList="nodownload noplaybackrate" onContextMenu={(e) => e.preventDefault()}
            onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={() => toast.error("Ad video could not play. Please contact the institute.")}
            onSeeking={() => { const v = video.current; if (v && Math.abs(v.currentTime - lastPosition.current) > 1) v.currentTime = lastPosition.current; }}
            onTimeUpdate={() => { const v = video.current; if (v && !v.seeking) lastPosition.current = v.currentTime; }}
            onRateChange={() => { const v = video.current; if (v && v.playbackRate !== 1) v.playbackRate = 1; }}
            className="aspect-video w-full bg-brand" />}
          <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => { const v = video.current; if (!v) return; if (v.paused) void v.play().catch(() => toast.error("Could not play ad")); else v.pause(); }}><PlayCircle className="h-4 w-4" />{playing ? "Pause" : "Play ad"}</Button>
          <Button disabled={left > 0 || busy} onClick={() => void finish()}>{left > 0 ? `Wait ${left}s` : "Submit ad"}</Button></div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
