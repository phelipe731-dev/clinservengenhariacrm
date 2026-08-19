"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

import { login } from "@/lib/api";
import { getErrorMessage } from "@/lib/async";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("admin@clinserv.com.br");
  const [password, setPassword] = useState("clinserv123");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email, password);
      router.replace("/dashboard");
    } catch (err) {
      setError(getErrorMessage(err, "Falha ao entrar"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[radial-gradient(circle_at_top_left,rgba(3,105,161,0.12),transparent_24%),linear-gradient(180deg,#f5f9fc_0%,#edf3f8_100%)] px-4">
      <section className="w-full max-w-md rounded-[28px] border border-white/80 bg-white/88 p-8 shadow-soft backdrop-blur-sm">
        <div className="mb-8">
          <p className="text-sm font-medium text-brand-700">Clinserv Engenharia</p>
          <h1 className="mt-2 text-[34px] font-semibold tracking-normal text-slate-950">Acesso ao sistema</h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">Centro operacional tecnico com agenda, OS, clientes e orcamentos.</p>
        </div>

        <form className="space-y-5" onSubmit={handleSubmit}>
          <label className="block">
            <span className="text-sm font-medium text-slate-700">E-mail</span>
            <input
              className="mt-2 h-12 w-full rounded-2xl border border-slate-300/90 bg-white px-4 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-700">Senha</span>
            <input
              className="mt-2 h-12 w-full rounded-2xl border border-slate-300/90 bg-white px-4 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>

          {error ? <div className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

          <button
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-70"
            type="submit"
            disabled={loading}
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Entrar
          </button>
        </form>
      </section>
    </main>
  );
}
