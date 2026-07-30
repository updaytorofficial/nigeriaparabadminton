import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  deleteLeagueRegistration,
  getAllLeagueRegistrations,
  getRosterOfficials,
  getRosterPlayers,
  LEAGUE_SEASON,
} from "../../lib/leagueApi";
import { downloadClubTeamListPdf } from "../../lib/leaguePdf";
import type { LeagueRegistration } from "../../types/league";

export function AdminLeagueCoachesPage() {
  const qc = useQueryClient();
  const { data: registrations = [], isLoading } = useQuery({
    queryKey: ["admin-league-registrations"],
    queryFn: getAllLeagueRegistrations,
  });
  const [feedback, setFeedback] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const deleteMutation = useMutation({
    mutationFn: deleteLeagueRegistration,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-league-registrations"] });
      void qc.invalidateQueries({ queryKey: ["available-league-clubs"] });
      void qc.invalidateQueries({ queryKey: ["league-clubs"] });
      setFeedback("Club registration deleted. The club is now available for another coach.");
      setDeletingId(null);
    },
    onError: (error: unknown) => {
      setFeedback(error instanceof Error ? error.message : "Could not delete registration.");
      setDeletingId(null);
    },
  });

  const handleDownloadPdf = async (registration: LeagueRegistration) => {
    setDownloadingId(registration.id);
    setFeedback(null);
    try {
      const [players, officials] = await Promise.all([
        getRosterPlayers(registration.id),
        getRosterOfficials(registration.id),
      ]);
      await downloadClubTeamListPdf({ registration, players, officials });
      setFeedback(`PDF downloaded for ${registration.club?.name ?? "club"}.`);
    } catch (error: unknown) {
      setFeedback(error instanceof Error ? error.message : "Could not download PDF.");
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold text-navy">League Coach Registrations</h1>
      <p className="mt-1 text-sm text-slate-600">
        View all registered clubs for {LEAGUE_SEASON}. Download each club team list as PDF, open a coach dashboard, or delete a registration to free the club.
      </p>
      <div className="mt-4 rounded-xl bg-white p-4 text-sm text-slate-600">
        Coaches can register at <Link to="/coach/register" className="font-semibold text-[#14532d]">/coach/register</Link>.
      </div>
      {feedback ? <p className="mt-4 rounded-xl bg-white px-4 py-2 text-sm text-[#14532d] shadow">{feedback}</p> : null}
      {isLoading ? <p className="mt-4">Loading registrations...</p> : null}
      <div className="mt-4 grid gap-3">
        {registrations.map((registration) => (
          <article key={registration.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-lg border bg-[#f8fafc]">
                {registration.team_logo_url ? (
                  <img src={registration.team_logo_url} alt={registration.club?.name ?? "Team"} className="h-full w-full object-contain" />
                ) : (
                  <span className="text-[10px] text-slate-400">No logo</span>
                )}
              </div>
              <div>
                <h3 className="font-bold text-[#0a2348]">{registration.club?.name ?? "Unknown Club"}</h3>
                <p className="text-sm text-slate-600">
                  {registration.club?.gender === "female" ? "Female Team" : "Male Team"} · Coach: {registration.coach?.full_name ?? "Unknown"}
                </p>
                <p className="text-xs text-slate-500">{registration.coach?.email}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="rounded bg-[#0a2348] px-4 py-2 text-sm font-bold text-white disabled:opacity-60"
                disabled={downloadingId === registration.id}
                onClick={() => void handleDownloadPdf(registration)}
              >
                {downloadingId === registration.id ? "Preparing PDF..." : "Download PDF"}
              </button>
              <Link to={`/coach/dashboard/${registration.id}`} className="rounded bg-[#14532d] px-4 py-2 text-sm font-bold text-white">
                Open Coach Dashboard
              </Link>
              <button
                type="button"
                className="rounded bg-red-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-60"
                disabled={deleteMutation.isPending && deletingId === registration.id}
                onClick={() => {
                  const clubName = registration.club?.name ?? "this club";
                  const confirmed = window.confirm(
                    `Delete registration for ${clubName}?\n\nThis removes the coach team list and makes ${clubName} available for another coach to register.`,
                  );
                  if (!confirmed) return;
                  setDeletingId(registration.id);
                  setFeedback(null);
                  void deleteMutation.mutateAsync(registration.id);
                }}
              >
                {deleteMutation.isPending && deletingId === registration.id ? "Deleting..." : "Delete Club"}
              </button>
            </div>
          </article>
        ))}
        {!isLoading && !registrations.length ? (
          <p className="rounded-xl border border-dashed bg-white p-6 text-center text-sm text-slate-500">No coach registrations yet.</p>
        ) : null}
      </div>
    </div>
  );
}
