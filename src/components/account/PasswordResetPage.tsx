import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/api-client";

export function PasswordResetPage() {
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get("token") ?? "");
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!token) return setError("This reset link is missing its token. Request a new password reset email.");
    if (password !== confirmation) return setError("The passwords do not match.");
    setBusy(true);
    try {
      const result = await apiRequest<{ message: string; passwordChangedNotificationSent: boolean }>("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token, newPassword: password }),
      });
      setMessage(`${result.message}${result.passwordChangedNotificationSent ? " A security notice was sent to your email." : " The password changed, but the security notice could not be delivered."}`);
      setToken("");
      setPassword("");
      setConfirmation("");
    } catch (requestError) {
      setError((requestError as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return <main className="flex min-h-[70vh] items-center justify-center bg-[#f5f6f3] px-4 py-12"><form onSubmit={(event) => void submit(event)} className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-7 shadow-sm"><a href="/" className="text-2xl font-semibold tracking-wide text-[#163d2c]">ORIGIN</a><p className="mt-1 text-xs font-semibold uppercase tracking-[.18em] text-[#927749]">Account security</p><h1 className="mt-7 text-2xl font-semibold text-stone-900">Reset your password</h1><p className="mt-2 text-sm leading-6 text-stone-500">Choose a new password for your ORIGIN account. Reset links expire after one hour and can be used once.</p>{error && <p role="alert" className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}{message && <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}<label className="mt-5 block text-sm font-medium text-stone-700">New password<input required minLength={8} maxLength={72} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-stone-200 px-4 py-3 outline-none focus:border-[#39704e]" /></label><label className="mt-4 block text-sm font-medium text-stone-700">Confirm password<input required minLength={8} maxLength={72} type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className="mt-2 w-full rounded-xl border border-stone-200 px-4 py-3 outline-none focus:border-[#39704e]" /></label><button disabled={busy || !token} className="mt-6 w-full rounded-xl bg-[#1c4b34] px-4 py-3 font-semibold text-white disabled:opacity-60">{busy ? "Updating…" : "Update password"}</button><a href="/account" className="mt-4 block text-center text-sm text-stone-500 underline">Return to sign in</a></form></main>;
}
