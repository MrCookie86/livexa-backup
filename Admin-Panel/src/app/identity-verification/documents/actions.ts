"use server";
import { requireSuperAdmin } from "@/lib/admin-auth";
import { revalidatePath } from "next/cache";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function previewFixture(id:string) {
  const {supabase}=await requireSuperAdmin();
  if(typeof id!=="string" || !uuid.test(id)) return {ok:false,message:"Invalid fixture."};
  const {data,error}=await supabase.rpc("livexa_kyc_admin_fixture_access_v1",{p_id:id});
  if(error || typeof data?.content!=="string") return {ok:false,message:"Fixture unavailable."};
  return {ok:true,message:data.content as string};
}
export async function reviewFixture(id:string,decision:string) {
  const {supabase}=await requireSuperAdmin();
  if(typeof id!=="string" || !uuid.test(id) || !["reviewed","rejected","purged"].includes(decision)) return {ok:false,message:"Invalid decision."};
  const {error}=await supabase.rpc("livexa_kyc_admin_fixture_review_v1",{p_id:id,p_decision:decision});
  if(error) return {ok:false,message:"Review failed: fixture may be stale or access denied."};
  revalidatePath("/identity-verification/documents");return {ok:true,message:"Synthetic fixture decision recorded."};
}
