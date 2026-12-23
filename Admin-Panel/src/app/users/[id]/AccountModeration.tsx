"use client";

import { useState } from "react";
import { updateUserBan } from "./actions";

export default function AccountModeration({
    userId,
    isBanned
}: {
    userId: string;
    isBanned: boolean;
}) {
    const [open, setOpen] = useState(false);
    const [reason, setReason] = useState("");

    const action = isBanned ? "unban" : "ban";
    const label = isBanned ? "Unban Account" : "Ban Account";

    return (
        <section className="bg-[#121923] border border-slate-800 rounded-xl p-6 mt-6">
            <h2 className="text-xl font-bold mb-2">
                Account Management
            </h2>

            <p className="text-sm text-slate-400 mb-5">
                Account moderation actions are recorded in the admin audit log.
            </p>

            <button
                type="button"
                onClick={() => {
                    setReason("");
                    setOpen(true);
                }}
                className={`px-5 py-3 rounded-lg font-semibold ${
                    isBanned
                        ? "bg-emerald-500/10 border border-emerald-500 text-emerald-400"
                        : "bg-red-500/10 border border-red-500 text-red-400"
                }`}
            >
                {label}
            </button>

            {open && (
                <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-5">
                    <div role="dialog" aria-modal="true" aria-labelledby="moderation-title"
                        className="w-full max-w-lg bg-[#121923] border border-slate-700 rounded-2xl p-6">

                        <h3 id="moderation-title" className="text-xl font-bold mb-3">
                            Confirm {label}
                        </h3>

                        <p className="text-sm text-slate-400 mb-5">
                            {isBanned
                                ? "This action restores account access."
                                : "This action restricts account authentication. Existing sessions may remain active temporarily."}
                        </p>

                        <form action={updateUserBan}>
                            <input type="hidden" name="userId" value={userId} />
                            <input type="hidden" name="action" value={action} />

                            <label htmlFor="moderation-reason" className="text-sm text-slate-300">
                                Reason (Required)
                            </label>

                            <textarea
                                id="moderation-reason"
                                name="reason"
                                required
                                minLength={5}
                                maxLength={500}
                                value={reason}
                                onChange={e => setReason(e.target.value)}
                                placeholder="Enter moderation reason..."
                                className="w-full min-h-28 bg-[#090d14] border border-slate-700 rounded-lg p-3 mt-2 outline-none"
                            />

                            <p className="text-xs text-slate-500 mt-2">
                                {reason.length}/500
                            </p>

                            <div className="flex justify-end gap-3 mt-6">
                                <button
                                    type="button"
                                    onClick={() => setOpen(false)}
                                    className="px-5 py-3 border border-slate-700 rounded-lg"
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    disabled={reason.trim().length < 5}
                                    className={`px-5 py-3 rounded-lg font-semibold disabled:opacity-40 ${
                                        isBanned
                                            ? "bg-emerald-500 text-black"
                                            : "bg-red-600 text-white"
                                    }`}
                                >
                                    Confirm {label}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </section>
    );
}
