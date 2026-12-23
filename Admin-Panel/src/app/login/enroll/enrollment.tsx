"use client";

import { useState } from "react";
import { startEnrollment, finishEnrollment } from "./actions";

export default function Enrollment() {
  const [qr, setQr] = useState("");
  const [factor, setFactor] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function start() {
    setBusy(true);
    setError("");
    try {
      const result = await startEnrollment();
      if (result.verified) {
        setDone(true);
      } else {
        setQr(result.qr);
        setFactor(result.factorId);
      }
    } catch {
      setError("Unable to start setup. Contact the portal owner.");
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    setBusy(true);
    setError("");
    try {
      if (await finishEnrollment(factor, code)) {
        setDone(true);
        setQr("");
        setCode("");
      } else {
        setError("Invalid code. Try the current authenticator code.");
      }
    } catch {
      setError("Verification failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 mt-6 text-center">
      {done ? (
        <p className="text-[#39ef92]">
          Authenticator registered. Contact the portal owner for final account activation.
        </p>
      ) : qr ? (
        <>
          <p>Scan this private QR code using Google Authenticator.</p>
          <img src={qr} alt="Private authenticator QR code"
            className="mx-auto w-64 h-64 bg-white p-3 rounded-lg" />
          <input value={code}
            onChange={e => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric" autoComplete="one-time-code"
            placeholder="000000"
            className="w-full bg-[#090d14] border rounded-lg p-4 text-center text-2xl" />
          <button disabled={busy || code.length !== 6}
            onClick={verify}
            className="w-full bg-[#39ef92] text-black font-bold rounded-lg py-4">
            Verify authenticator
          </button>
        </>
      ) : (
        <button disabled={busy} onClick={start}
          className="w-full bg-[#39ef92] text-black font-bold rounded-lg py-4">
          Set up Google Authenticator
        </button>
      )}
      {error && <p role="alert" className="text-red-400">{error}</p>}
    </div>
  );
}