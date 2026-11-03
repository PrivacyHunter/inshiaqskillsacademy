import { useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const TEN_YEARS = 60 * 60 * 24 * 365 * 10;

/** Uploads an image to private course-media and returns a long-lived signed URL. */
export function ImageUpload({ folder, onDone }: { folder: string; onDone: (url: string) => void }) {
  const [busy, setBusy] = useState(false);
  const pick = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast.error("Sirf image file select karein"); return; }
    if (file.size > 10 * 1024 * 1024) { toast.error("Image 10MB se choti honi chahiye"); return; }
    setBusy(true);
    const path = `${folder}/${crypto.randomUUID()}.${file.name.split(".").pop() ?? "jpg"}`;
    const { error } = await supabase.storage.from("course-media").upload(path, file, { contentType: file.type });
    if (error) { setBusy(false); { toast.error("Upload failed: " + error.message); return; } }
    const { data, error: e2 } = await supabase.storage.from("course-media").createSignedUrl(path, TEN_YEARS);
    setBusy(false);
    if (e2 || !data) { toast.error("Could not get image link"); return; }
    onDone(data.signedUrl);
    toast.success("Image uploaded");
  };
  return (
    <Button type="button" variant="outline" size="sm" asChild disabled={busy}>
      <label className="cursor-pointer">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Upload image
        <input type="file" accept="image/*" className="hidden" onChange={(e) => void pick(e.target.files?.[0])} />
      </label>
    </Button>
  );
}

/** Uploads a video to private lecture-videos/<courseId>/ and returns "storage:<path>". */
export function VideoUpload({ courseId, onDone }: { courseId: string; onDone: (ref: string) => void }) {
  const [busy, setBusy] = useState(false);
  const pick = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("video/")) { toast.error("Sirf video file select karein"); return; }
    if (!courseId) { toast.error("Pehle course select karein"); return; }
    setBusy(true);
    const path = `${courseId}/${crypto.randomUUID()}.${file.name.split(".").pop() ?? "mp4"}`;
    const { error } = await supabase.storage.from("lecture-videos").upload(path, file, { contentType: file.type });
    setBusy(false);
    if (error) { toast.error("Upload failed: " + error.message); return; }
    onDone(`storage:${path}`);
    toast.success("Video uploaded — ab Save dabayein");
  };
  return (
    <Button type="button" variant="outline" size="sm" asChild disabled={busy}>
      <label className="cursor-pointer">
        {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Uploading… (wait)</> : <><Upload className="h-4 w-4" /> Upload video</>}
        <input type="file" accept="video/*" className="hidden" disabled={busy} onChange={(e) => void pick(e.target.files?.[0])} />
      </label>
    </Button>
  );
}
