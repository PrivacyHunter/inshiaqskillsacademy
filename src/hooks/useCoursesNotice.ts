import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { COURSES_NOTICE_KEY, parseCoursesNotice, coursesCountdown, coursesNoticeIsActive } from "@/lib/courses-notice";
import { useRealtimeQueries } from "@/hooks/useRealtimeQueries";

export function useCoursesNotice() {
  const query = useQuery({
    queryKey: [COURSES_NOTICE_KEY],
    queryFn: async () => {
      const { data, error } = await supabase.from("site_settings").select("value").eq("key", COURSES_NOTICE_KEY).maybeSingle();
      if (error) throw error;
      return parseCoursesNotice(data?.value);
    },
    staleTime: 0,
    refetchInterval: 15_000,
    retry: 1,
  });
  useRealtimeQueries(["site_settings"], [[COURSES_NOTICE_KEY]]);
  const notice = query.data ?? parseCoursesNotice(null);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    if (!notice.enabled || !notice.launchAt) return;
    const tick = () => setNow(Date.now());
    const interval = window.setInterval(tick, 1000);
    window.addEventListener("focus", tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", tick);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [notice.enabled, notice.launchAt]);
  return {
    ...query,
    notice,
    isComingSoon: now === null ? notice.enabled : coursesNoticeIsActive(notice, now),
    countdown: now === null ? null : coursesCountdown(notice.launchAt, now),
  };
}