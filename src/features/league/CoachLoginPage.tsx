import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { useAuth } from "../../auth/AuthContext";
import { isSupabaseConfigured } from "../../lib/supabase";

export function CoachLoginPage() {
  const { register, handleSubmit } = useForm<{ email: string; password: string }>();
  const { signInCoach } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#f3f6fb_0%,#e8f5ec_100%)] px-4 py-16">
      <div className="mx-auto max-w-md overflow-hidden rounded-2xl border border-[#d9e7da] bg-white shadow-[0_20px_50px_-24px_rgba(20,83,45,0.35)]">
        <div className="border-b border-[#e8f0ea] bg-[#f8fbf9] px-6 py-5 text-center">
          <img
            src="/nhf-logo.png"
            alt="Handball Federation Of Nigeria"
            className="mx-auto h-16 w-auto object-contain"
          />
          <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.14em] text-[#14532d]">
            Handball Federation Of Nigeria
          </p>
          <h1 className="mt-2 text-2xl font-black text-[#0a2348]">Coach Login</h1>
          <p className="mt-2 text-sm text-slate-600">Access your Ardova Handball Premier League 2026 team dashboard.</p>
        </div>
        <div className="p-6">
          {!isSupabaseConfigured ? (
            <p className="mb-3 text-xs text-slate-500">Local mode: register a coach account first, then sign in with that email and password.</p>
          ) : null}
          <form
            className="space-y-4"
            onSubmit={handleSubmit(async (values) => {
              setError(null);
              try {
                await signInCoach(values.email, values.password);
                navigate("/coach/dashboard");
              } catch (err) {
                const message = err instanceof Error ? err.message : "Login failed.";
                setError(message);
              }
            })}
          >
            <input className="w-full rounded-lg border border-[#d9e2ef] p-2.5" placeholder="Email" type="email" {...register("email", { required: true })} />
            <input className="w-full rounded-lg border border-[#d9e2ef] p-2.5" placeholder="Password" type="password" {...register("password", { required: true })} />
            {error ? <p className="text-sm text-red-600">{error}</p> : null}
            <button className="w-full rounded-lg bg-[#14532d] px-4 py-2.5 font-bold text-white transition hover:bg-[#1b7f3a]">Login</button>
          </form>
          <p className="mt-4 text-sm text-slate-600">
            New coach?{" "}
            <Link to="/coach/register" className="font-semibold text-[#14532d]">
              Register your club
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
