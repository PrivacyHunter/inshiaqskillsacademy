import { useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/useAuth";
import { attachReferral } from "@/lib/rewards.functions";
import { toast } from "sonner";

export function ReferralCapture() {
  const { user } = useAuth();
  const attach = useServerFn(attachReferral);
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("ref");
    if (code && /^[a-f0-9]{32}$/i.test(code) && !localStorage.getItem("inshiaq-referral")) localStorage.setItem("inshiaq-referral", code);
    const saved = localStorage.getItem("inshiaq-referral");
    if (!user || !saved) return;
    void attach({ data: { code: saved } }).then(() => {
      localStorage.removeItem("inshiaq-referral");
      toast.success("Referral linked");
    }).catch(() => {
      localStorage.removeItem("inshiaq-referral");
      toast.error("Referral could not be linked: only new accounts before their first purchase are eligible.");
    });
  }, [user?.id, attach]);
  return null;
}