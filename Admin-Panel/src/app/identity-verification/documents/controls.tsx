"use client";
import {useState,useRef} from "react";
import {useRouter} from "next/navigation";
import {previewFixture,reviewFixture} from "./actions";
export default function DocumentControls({id,status,own}:{id:string;status:string;own:boolean}) {
 const [message,setMessage]=useState("");const [busy,setBusy]=useState(false);const lock=useRef(false);const router=useRouter();
 async function act(decision:string){if(lock.current)return;lock.current=true;setBusy(true);setMessage("");try{const result=decision==="preview"?await previewFixture(id):await reviewFixture(id,decision);setMessage(result.message);if(result.ok)router.refresh();}catch{setMessage("Request failed. Refresh before retrying.");}finally{lock.current=false;setBusy(false);}}
 const style="rounded-lg border border-gray-600 px-3 py-2 text-sm disabled:opacity-50";
 return <div className="mt-3 space-y-2"><div className="flex flex-wrap gap-2">{status!=="purged"&&<button disabled={busy} className={style} onClick={()=>void act("preview")}>View synthetic fixture</button>}{status==="pending"&&!own&&<><button disabled={busy} className={style} onClick={()=>void act("reviewed")}>Mark reviewed</button><button disabled={busy} className={style} onClick={()=>void act("rejected")}>Reject</button></>}{status!=="purged"&&!own&&<button disabled={busy} className={style} onClick={()=>void act("purged")}>Retire fixture</button>}</div>{message&&<p role="status" className="text-sm text-gray-300">{message}</p>}</div>;
}
