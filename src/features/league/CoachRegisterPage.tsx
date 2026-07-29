import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../auth/AuthContext";
import { getAvailableLeagueClubs, getLeagueClubs } from "../../lib/leagueApi";
import type { LeagueGender } from "../../types/league";

type RegisterForm = {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  phone: string;
  clubId: string;
};

export function CoachRegisterPage() {
  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<RegisterForm>({
    defaultValues: { clubId: "" },
  });
  const { signUpCoach } = useAuth();
  const navigate = useNavigate();
  const [gender, setGender] = useState<LeagueGender>("male");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    data: clubs = [],
    isLoading,
    isError,
    error: clubsError,
  } = useQuery({
    queryKey: ["available-league-clubs", gender],
    queryFn: () => getAvailableLeagueClubs(gender),
  });

  const { data: allGenderClubs = [] } = useQuery({
    queryKey: ["league-clubs", gender],
    queryFn: () => getLeagueClubs(gender),
  });

  const selectedClubId = watch("clubId");
  const selectedClub = useMemo(() => clubs.find((club) => club.id === selectedClubId), [clubs, selectedClubId]);

  useEffect(() => {
    setValue("clubId", "");
  }, [gender, setValue]);

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#f3f6fb_0%,#e8f5ec_100%)] px-4 py-10">
      <div className="mx-auto max-w-2xl overflow-hidden rounded-2xl border border-[#d9e7da] bg-white shadow-[0_20px_50px_-24px_rgba(20,83,45,0.35)]">
        <div className="border-b border-[#e8f0ea] bg-[#f8fbf9] px-6 py-5 text-center">
          <img
            src="/nhf-logo.png"
            alt="Handball Federation Of Nigeria"
            className="mx-auto h-16 w-auto object-contain md:h-20"
          />
          <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.14em] text-[#14532d]">
            Handball Federation Of Nigeria
          </p>
          <h1 className="mt-2 text-2xl font-black text-[#0a2348] md:text-[1.7rem]">
            Ardova Handball Premier League 2026
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Choose your preferred club. Once a club is registered, no other coach can claim it.
          </p>
        </div>

        <div className="p-6">
          <div className="flex gap-2">
            <button
              type="button"
              className={`rounded-lg px-4 py-2 text-sm font-bold transition ${gender === "male" ? "bg-[#14532d] text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}
              onClick={() => setGender("male")}
            >
              Male Teams
            </button>
            <button
              type="button"
              className={`rounded-lg px-4 py-2 text-sm font-bold transition ${gender === "female" ? "bg-[#14532d] text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}
              onClick={() => setGender("female")}
            >
              Female Teams
            </button>
          </div>

          <form
            className="mt-4 grid gap-3"
            onSubmit={handleSubmit(async (values) => {
              setError(null);
              if (values.password !== values.confirmPassword) {
                setError("Passwords do not match.");
                return;
              }
              if (!values.clubId) {
                setError("Please select a club.");
                return;
              }
              setSubmitting(true);
              try {
                const registrationId = await signUpCoach({
                  fullName: values.fullName,
                  email: values.email,
                  password: values.password,
                  phone: values.phone,
                  clubId: values.clubId,
                });
                navigate(`/coach/dashboard/${registrationId}`);
              } catch (err) {
                const message = err instanceof Error ? err.message : "Registration failed.";
                setError(message);
              } finally {
                setSubmitting(false);
              }
            })}
          >
            <input className="rounded-lg border border-[#d9e2ef] p-2.5" placeholder="Coach Full Name" {...register("fullName", { required: true })} />
            <input className="rounded-lg border border-[#d9e2ef] p-2.5" placeholder="Email" type="email" {...register("email", { required: true })} />
            <input className="rounded-lg border border-[#d9e2ef] p-2.5" placeholder="Phone (optional)" {...register("phone")} />
            <div className="grid gap-3 md:grid-cols-2">
              <input className="rounded-lg border border-[#d9e2ef] p-2.5" placeholder="Password" type="password" {...register("password", { required: true, minLength: 8 })} />
              <input className="rounded-lg border border-[#d9e2ef] p-2.5" placeholder="Confirm Password" type="password" {...register("confirmPassword", { required: true })} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Select Club</label>
              <select className="w-full rounded-lg border border-[#d9e2ef] p-2.5" {...register("clubId", { required: true })}>
                <option value="" disabled>
                  {isLoading ? "Loading clubs..." : "Choose an available club"}
                </option>
                {clubs.map((club) => (
                  <option key={club.id} value={club.id}>
                    {club.name}
                  </option>
                ))}
              </select>
              {isError ? (
                <p className="mt-1 text-xs text-red-600">
                  Could not load clubs{clubsError instanceof Error ? `: ${clubsError.message}` : "."} Apply migration 0012_league_registration.sql in Supabase if you have not already.
                </p>
              ) : null}
              {!isLoading && !isError && !clubs.length ? (
                <p className="mt-1 text-xs text-amber-700">
                  {allGenderClubs.length
                    ? `All ${gender} clubs are currently taken.`
                    : `No ${gender} clubs found. Please apply the league clubs migration in Supabase, then refresh.`}
                </p>
              ) : null}
              {selectedClub ? (
                <p className="mt-1 text-xs text-slate-500">
                  Registering: {selectedClub.name} ({gender} team)
                </p>
              ) : null}
            </div>
            {errors.password ? <p className="text-sm text-red-600">Password must be at least 8 characters.</p> : null}
            {error ? <p className="text-sm text-red-600">{error}</p> : null}
            <button
              disabled={submitting || isLoading || !clubs.length}
              className="rounded-lg bg-[#14532d] px-4 py-2.5 font-bold text-white transition hover:bg-[#1b7f3a] disabled:opacity-60"
            >
              {submitting ? "Registering..." : "Register Club & Create Dashboard"}
            </button>
          </form>

          <p className="mt-4 text-sm text-slate-600">
            Already registered?{" "}
            <Link to="/coach/login" className="font-semibold text-[#14532d]">
              Coach login
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
