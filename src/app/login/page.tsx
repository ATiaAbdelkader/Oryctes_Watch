"use client";
import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useApp } from "@/components/AppShell";
import { Card, Field, PageTitle, inputCls } from "@/components/ui";
import { isBackendConfigured } from "@/lib/supabase/config";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

/**
 * Team login: email + password, or magic link. There is deliberately NO
 * sign-up form, NO anonymous guest entry and NO first-admin claim —
 * accounts are invite-only (Supabase dashboard) and roles are assigned by
 * the admin. In demo mode this page explains that login is not active yet.
 */
function LoginForm() {
  const { t } = useApp();
  const router = useRouter();
  const params = useSearchParams();
  const nextParam = params.get("next") ?? "/";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState(
    params.get("error") === "link" ? "That sign-in link was invalid or expired. Request a new one." : "",
  );
  const [busy, setBusy] = useState(false);

  if (!isBackendConfigured) {
    return (
      <>
        <PageTitle title={t.loginTitle}><p>{t.loginIntro}</p></PageTitle>
        <Card className="max-w-md">
          <p className="text-sm">{t.demoMode}</p>
          <p className="mt-2 text-sm text-slate-600">
            Activation steps: <code>docs/SUPABASE-SETUP.md</code> in the repository.
          </p>
          <Link href="/" className="mt-3 inline-block rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white">
            {t.dashboard}
          </Link>
        </Card>
      </>
    );
  }

  const signIn = async (e: FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setBusy(true); setMessage("");
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) return setMessage(error.message);
    router.push(next);
    router.refresh();
  };

  const magicLink = async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    if (!email.trim()) return setMessage(`${t.email} *`);
    setBusy(true); setMessage("");
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        // Invite-only: a magic link must never create a new account.
        shouldCreateUser: false,
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    setBusy(false);
    setMessage(error ? error.message : t.magicLinkSent);
  };

  return (
    <>
      <PageTitle title={t.loginTitle}><p>{t.loginIntro}</p></PageTitle>
      <Card className="max-w-md">
        <form onSubmit={signIn} className="grid gap-3">
          <Field label={`${t.email} *`}>
            <input className={inputCls} type="email" autoComplete="email" required
              value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label={`${t.password} *`}>
            <input className={inputCls} type="password" autoComplete="current-password" required
              value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <button disabled={busy}
            className="rounded-lg bg-emerald-800 px-4 py-2 font-semibold text-white disabled:opacity-50">
            {t.signInPassword}
          </button>
          <p className="text-center text-xs text-slate-500">{t.orWord}</p>
          <button type="button" disabled={busy} onClick={magicLink}
            className="rounded-lg border border-emerald-800 px-4 py-2 font-semibold text-emerald-900 disabled:opacity-50">
            {t.sendMagicLink}
          </button>
          {message && <p className="text-sm font-medium" role="status">{message}</p>}
        </form>
      </Card>
    </>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
