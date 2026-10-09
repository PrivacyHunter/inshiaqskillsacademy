import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Download, Eye, Loader2, PlayCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { toEmbed } from "@/components/WatermarkPlayer";
import { getFreeCertStatus, startAd, completeAd, issueFreeCertificate, ADS_REQUIRED, AD_SECONDS } from "@/lib/free-cert.functions";
import { createFreeCertificatePdf, downloadFreeCertificate } from "@/lib/certificate-pdf";

export function FreeCertificate({ courseId }: { courseId: string }) {
  const status = useServerFn(getFreeCertStatus);
  const start = useServerFn(startAd);
  const complete = useServerFn(completeAd);
  const issue = useServerFn(issueFreeCertificate);
  const q = useQuery({ queryKey: ["free-cert", courseId], queryFn: () => status({ data: { courseId } }) });
  const [ad, setAd] = useState<{ id: string; src: string } | null>(null);
  const [left, setLeft] = useState(AD_SECONDS);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  useEffect(() => {
    if (!ad) return;
    setLeft(AD_SECONDS);
    const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [ad]);

  if (!q.data) return null;
  const { watched, ads } = q.data;
  const done = watched >= ADS_REQUIRED;

  const play = async () => {
    if (!ads.length) { toast.error("Ads are not available yet. Please try later."); return; }
    try {
      const { id } = await start({ data: { courseId } });
      setAd({ id, src: ads[watched % ads.length] ?? "" });
    } catch (e) { toast.error((e as Error).message); }
  };
  const finish = async () => {
    if (!ad) return;
    try { await complete({ data: { id: ad.id } }); setAd(null); await q.refetch(); }
    catch (e) { toast.error((e as Error).message); }
  };
  const download = async () => {
    setBusy(true);
    try { await downloadFreeCertificate(await issue({ data: { courseId } })); }
    catch (e) { toast.error((e as Error).message); }
    setBusy(false);
  };
  const embed = ad ? toEmbed(ad.src) : null;
  const view = async () => {
    setBusy(true);
    try {
      const doc = await createFreeCertificatePdf(await issue({ data: { courseId } }));
      setPreview(URL.createObjectURL(doc.output("blob")));
    } catch (e) { toast.error((e as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-6 shadow-soft">
      <h2 className="font-display text-xl">Free e-certificate</h2>
      <p className="text-sm text-muted-foreground">Watch {ADS_REQUIRED} short ads (1 minute each) to download a free digital certificate with the institute logo.</p>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted">
        <div className="h-full bg-gold" style={{ width: `${(watched / ADS_REQUIRED) * 100}%` }} />
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{watched}/{ADS_REQUIRED} ads watched</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {done ? (
          <>
          <Button variant="outline" onClick={() => void view()} disabled={busy}>
            <Eye className="h-4 w-4" /> View certificate
          </Button>
          <Button onClick={() => void download()} disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Download free certificate
          </Button>
          </>
        ) : (
          <Button onClick={() => void play()}><PlayCircle className="h-4 w-4" /> Watch ad {watched + 1}</Button>
        )}
      </div>

      <Dialog open={!!preview} onOpenChange={(open) => { if (!open) setPreview(null); }}>
        <DialogContent className="max-w-5xl">
          <DialogHeader><DialogTitle>Free e-certificate</DialogTitle><DialogDescription>Certificate of completion</DialogDescription></DialogHeader>
          {preview && <iframe src={preview} title="Watermarked certificate" className="h-[65vh] w-full border border-border" />}
          <Button disabled={busy} onClick={() => void download()}><Download className="h-4 w-4" /> Download certificate</Button>
        </DialogContent>
      </Dialog>
      <Dialog open={!!ad} onOpenChange={(o) => { if (!o && left > 0) toast.error("Close karne se ye ad count nahi hoga."); if (!o) setAd(null); }}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Ad {watched + 1} of {ADS_REQUIRED}</DialogTitle>
            <DialogDescription>{left > 0 ? `Please watch — ${left}s remaining` : "Ad complete. Continue to count it."}</DialogDescription>
          </DialogHeader>
          <div className="aspect-video overflow-hidden rounded-xl bg-brand">
            {embed?.kind === "video" ? (
              <video src={embed.src} autoPlay loop playsInline controls={false} className="h-full w-full" />
            ) : embed ? (
              <iframe src={embed.src} title="Ad" className="h-full w-full" allow="autoplay; encrypted-media" />
            ) : null}
          </div>
          <Button disabled={left > 0} onClick={() => void finish()}>{left > 0 ? `Wait ${left}s` : "Continue"}</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
