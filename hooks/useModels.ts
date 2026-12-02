import { getModels } from "@/lib/api/model";
import { useQuery } from "@tanstack/react-query";

export function useModels() {
  return useQuery({
    queryKey: ["models"],
    queryFn: getModels,
  });
}
