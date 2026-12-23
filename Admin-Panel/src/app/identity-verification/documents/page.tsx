import Link from "next/link";
import {connection} from "next/server";
import {requireSuperAdmin} from "@/lib/admin-auth";
import DocumentControls from "./controls";
type Fixture={id:string;user_id:string;revision:number;kind:string;attempt:number;status:string;created_at:string};
type Audit={id:string;actor_id:string|null;action:string;created_at:string};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export default async function DocumentPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
 await connection();const {supabase,user}=await requireSuperAdmin();const q=await searchParams;
 const id=typeof q.user==="string"&&uuid.test(q.user)?q.user:null;
 const result=id?await supabase.rpc("livexa_kyc_admin_fixtures_v1",{p_user_id:id}):null;
 const rows=(Array.isArray(result?.data)?result.data:[]) as Fixture[];
 const auditId=typeof q.audit==="string"&&rows.some(r=>r.id===q.audit)?q.audit:null;
 const audit=auditId?await supabase.rpc("livexa_kyc_admin_fixture_audit_v1",{p_id:auditId}):null;
 return <main className="min-h-screen bg-[#090d14] p-6 text-white"><Link href="/identity-verification" className="text-[#39ef92]">Back to identity verification</Link><h1 className="mt-5 text-2xl font-bold">Synthetic Document Workflow</h1><p className="my-4 text-sm text-gray-400">Local test fixtures only. No real ID files, identity verification or payout activation. Retiring a fixture changes its status; audit metadata remains.</p><p className="break-all text-sm">User: {id??"Invalid user ID"}</p>{result?.error?<p role="alert">Unable to load documents.</p>:rows.length===0?<p className="mt-4">No synthetic document records.</p>:<div className="mt-5 space-y-4">{rows.map(r=><article key={r.id} className="rounded-xl border border-gray-700 bg-[#111823] p-4"><h2 className="font-semibold">{r.kind} · {r.status}</h2><p className="text-sm text-gray-400">Revision {r.revision} · Attempt {r.attempt}</p><DocumentControls id={r.id} status={r.status} own={r.user_id===user.id}/><Link href={`/identity-verification/documents?user=${id}&audit=${r.id}#fixture-audit`} className="mt-3 inline-block text-sm text-[#39ef92]">Audit history</Link></article>)}</div>}{auditId&&<section id="fixture-audit" className="mt-6 rounded-xl border border-gray-700 p-4"><h2 className="font-semibold">Fixture audit (latest 100)</h2>{audit?.error?<p>Unable to load audit.</p>:((audit?.data??[]) as Audit[]).map(a=><p className="mt-2 break-all text-sm" key={a.id}>{a.action} · {a.created_at} · {a.actor_id??"Deleted actor"}</p>)}</section>}</main>;
}
