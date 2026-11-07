import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { ADS_REQUIRED, adLinks, deliverySettings, isDirectAdUrl } from "@/lib/certificate-settings";

export function CertificateSettings() {
  const qc = useQueryClient();
  const [ads, setAds] = useState(() => adLinks(""));
  const [delivery, setDelivery] = useState(() => deliverySettings(null));
  const [saving, setSaving] = useState(false);
  const settings = useQuery({
    queryKey: ["admin-certificate-settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("site_settings").select("key,value").in("key", ["ad_videos", "certificate_delivery"]);
      if (error) throw error;
      return data;
    },
  });
  useEffect(() => {
    if (!settings.data) return;
    setAds(adLinks(settings.data.find((s) => s.key === "ad_videos")?.value));
    setDelivery(deliverySettings(settings.data.find((s) => s.key === "certificate_delivery")?.value));
  }, [settings.data]);
  const save = async () => {
    if (ads.some((url) => url.trim() && !isDirectAdUrl(url.trim()))) {
      toast.error("Use direct HTTPS .mp4, .webm or .ogg links for ads; embedded players cannot enforce no skipping."); return;
    }
    if (!Number.isFinite(delivery.fee) || delivery.fee < 0 || delivery.fee > 1000000 || !delivery.message.trim()) {
      toast.error("Enter a valid delivery fee and notice."); return;
    }
    setSaving(true);
    try {
      const { error } = await supabase.from("site_settings").upsert([
        { key: "ad_videos", value: ads.map((s) => s.trim()).join("\n") },
        { key: "certificate_delivery", value: JSON.stringify(delivery) },
      ]);
      if (error) throw error;
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["admin-certificate-settings"] }),
        qc.invalidateQueries({ queryKey: ["certificate-delivery"] }),
        qc.invalidateQueries({ queryKey: ["free-cert"] }),
      ]);
      toast.success("Certificate settings saved");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not save settings"); }
    finally { setSaving(false); }
  };
  return (
    <section className="space-y-5 border-b border-border pb-6">
      <h2 className="font-display text-2xl">Certificate settings</h2>
      {settings.error && <p className="text-destructive">Could not load settings.</p>}
      <h3 className="font-semibold">Free certificate — {ADS_REQUIRED} ads</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        {ads.map((url, i) => <div key={i}><Label htmlFor={`certificate-ad-${i + 1}`}>Ad {i + 1} video link</Label><Input id={`certificate-ad-${i + 1}`} type="url" maxLength={2000} value={url} placeholder="https://…/video.mp4" onChange={(e) => setAds((current) => current.map((value, index) => index === i ? e.target.value : value))} /></div>)}
      </div>
      <h3 className="font-semibold">Home delivery</h3>
      <div className="flex items-center gap-3"><Switch id="certificate-delivery-enabled" checked={delivery.enabled} onCheckedChange={(enabled) => setDelivery((s) => ({ ...s, enabled }))} /><Label htmlFor="certificate-delivery-enabled">Unlock home delivery</Label></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><Label htmlFor="certificate-delivery-fee">Delivery fee (PKR)</Label><Input id="certificate-delivery-fee" type="number" min={0} max={1000000} value={delivery.fee} onChange={(e) => setDelivery((s) => ({ ...s, fee: Number(e.target.value) }))} /></div>
        <div><Label htmlFor="certificate-delivery-message">Locked delivery notice</Label><Input id="certificate-delivery-message" maxLength={300} value={delivery.message} onChange={(e) => setDelivery((s) => ({ ...s, message: e.target.value }))} /></div>
      </div>
      <Button disabled={saving || settings.isPending || !!settings.error} onClick={() => void save()}><Save className="h-4 w-4" /> Save certificate settings</Button>
    </section>
  );
}