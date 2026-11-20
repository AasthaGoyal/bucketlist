import { getUser } from "@/lib/supabase/server";
import { BucketMap, type BucketItem } from "@/components/map/BucketMap";

export default async function MapPage() {
  const { supabase, user } = await getUser();
  const { data } = await supabase.from("bucket_list_items").select("*").eq("user_id", user!.id).order("created_at");
  return <BucketMap initial={(data ?? []) as BucketItem[]} />;
}
