import Link from "next/link";
import { connection } from "next/server";
import { requireSuperAdmin } from "@/lib/admin-auth";
import { reviewIdentity } from "./actions";

export const dynamic = "force-dynamic";
type Application = { user_id: string; legal_name: string; dob: string; country: string; status: string; revision: number; updated_at: string };
type Audit = { id: string; actor_id: string | null; revision: number; action: string; reason: string | null; created_at: string };
const labels: Record<string, string> = {pending:"Pending review",reviewed:"Declaration reviewed",review_required:"Correction requested",rejected:"Rejected",submitted:"Submitted"};
const inputStyle = "w-full rounded-lg border border-[#303a48] bg-[#090d14] p-2 text-sm text-white";
const panel = "rounded-xl border border-[#222936] bg-[#111823] p-5";
export default async function IdentityVerification({searchParams}: {searchParams: Promise<Record<string,string|string[]|undefined>>}) {
  await connection();
  const {supabase, user} = await requireSuperAdmin();
  const query = await searchParams;
  const rawPage = typeof query.page === "string" ? Number(query.page) : 1;
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 && rawPage <= 1000000 ? rawPage : 1;
  const size = 20;
  const {data, error} = await supabase.rpc("livexa_kyc_admin_queue_v1", {p_limit:size+1,p_offset:(page-1)*size});
  const rows = (data ?? []) as Application[];
  const selected = typeof query.history === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(query.history) ? query.history : null;
  const history = selected && !error ? await supabase.rpc("livexa_kyc_admin_audit_v1", {p_user_id:selected}) : null;
  const messages: Record<string,string> = {saved:"Review saved successfully.",failed:"Review failed. Refresh the queue; the application may have changed or may be ineligible.",invalid:"Invalid review. Select a decision and enter a reason of 5–500 characters."};
  const message = typeof query.result === "string" ? messages[query.result] : undefined;
  const cutoff = new Date(); cutoff.setUTCFullYear(cutoff.getUTCFullYear()-18);
  const adultCutoff = cutoff.toISOString().slice(0,10);
  return <main className="min-h-screen bg-[#090d14] p-5 text-white md:p-8">
    <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div><p className="text-xs tracking-widest text-[#39ef92]">LIVEXA / SUPER ADMIN</p><h1 className="mt-2 text-3xl font-bold">Identity Verification</h1><p className="mt-2 text-sm text-gray-400">Review self-declared age and identity information.</p></div>
      <Link href="/" className="rounded-lg border border-[#303a48] px-4 py-2 text-sm">Back to dashboard</Link>
    </header>
    <div className="mb-5 rounded-xl border border-[#303a48] bg-[#10151e] p-4 text-sm text-gray-300">Manual review does not establish genuine identity verification. Documents and payouts are disabled. Use synthetic test data only.</div>
    {message && <p role="status" className="mb-5 rounded-lg border border-[#303a48] p-4">{message}</p>}
    {error ? <p role="alert" className={panel}>Unable to load applications. Check your authorization and backend connection.</p> : <>
      <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold">Applications</h2><span className="text-sm text-gray-400">Page {page}</span></div>
      {rows.length===0 && <p className={panel}>No applications on this page.</p>}
      <div className="space-y-4">{rows.slice(0,size).map(row => <article key={row.user_id} className={panel}>
        <div className="flex flex-wrap justify-between gap-3"><div><h3 className="text-lg font-semibold">{row.legal_name}</h3><p className="break-all text-xs text-gray-400">{row.user_id}</p></div><span className="h-fit rounded-lg bg-[#222936] px-3 py-1 text-sm">{labels[row.status] ?? row.status}</span></div>
        <dl className="my-4 grid grid-cols-2 gap-3 text-sm md:grid-cols-4"><div><dt className="text-gray-400">Declared DOB</dt><dd>{row.dob}</dd></div><div><dt className="text-gray-400">Declared age</dt><dd>{row.dob <= adultCutoff ? "18+ (declared)" : "Under 18 (declared)"}</dd></div><div><dt className="text-gray-400">Country code</dt><dd>{row.country}</dd></div><div><dt className="text-gray-400">Revision</dt><dd>{row.revision}</dd></div></dl>
        <p className="mb-3 text-xs text-gray-400">Updated: {new Date(row.updated_at).toISOString()} · Identity verified: No · Payouts: Disabled</p>
        {row.status === "pending" && row.user_id !== user.id && <form action={reviewIdentity} className="grid gap-3 border-t border-[#222936] pt-4 md:grid-cols-[1fr_2fr_auto] md:items-end">
          <input type="hidden" name="user_id" value={row.user_id}/><input type="hidden" name="revision" value={row.revision}/>
          <label className="space-y-1 text-sm">Decision<select className={inputStyle} name="decision" required defaultValue=""><option value="" disabled>Select decision</option><option value="reviewed" disabled={row.dob > adultCutoff}>Mark declaration reviewed</option><option value="review_required">Request correction</option><option value="rejected">Reject</option></select></label>
          <label className="space-y-1 text-sm">Reason (do not include ID numbers)<textarea className={inputStyle} name="reason" minLength={5} maxLength={500} required rows={2}/></label>
          <button type="submit" className="rounded-lg bg-[#39ef92] px-4 py-3 text-sm font-semibold text-black">Save review</button>
        </form>}
        <Link href={`/identity-verification/documents?user=${row.user_id}`} className="mt-4 mr-5 inline-block text-sm text-[#39ef92]">Synthetic document workflow</Link>
        <Link href={`/identity-verification?page=${page}&history=${row.user_id}#audit-history`} className="mt-4 inline-block text-sm text-[#39ef92]">View audit history</Link>
      </article>)}</div>
      <nav className="mt-5 flex gap-4 text-sm text-[#39ef92]">{page>1 && <Link href={`/identity-verification?page=${page-1}`}>Previous page</Link>}{rows.length>size && <Link href={`/identity-verification?page=${page+1}`}>Next page</Link>}</nav>
      {selected && <section id="audit-history" className={`${panel} mt-6`}><h2 className="mb-2 text-lg font-semibold">Audit history (latest 100)</h2><p className="mb-3 break-all text-xs text-gray-400">{selected}</p>{history?.error ? <p>Unable to load audit history.</p> : ((history?.data ?? []) as Audit[]).length===0 ? <p>No audit entries found.</p> : <div className="space-y-3">{((history?.data ?? []) as Audit[]).map(a=><div key={a.id} className="border-t border-[#222936] pt-3 text-sm"><p className="font-semibold">{labels[a.action] ?? a.action} · Revision {a.revision}</p><p className="text-xs text-gray-400">{new Date(a.created_at).toISOString()} · Actor: {a.actor_id ?? "Deleted account"}</p>{a.reason && <p className="mt-1 whitespace-pre-wrap break-words">{a.reason}</p>}</div>)}</div>}</section>}
    </>}
  </main>;
}
