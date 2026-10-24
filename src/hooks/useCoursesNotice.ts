import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { COURSES_NOTICE_KEY, parseCoursesNotice } from "@/lib/courses-notice";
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
  return { ...query, notice: query.data ?? parseCoursesNotice(null) };
}