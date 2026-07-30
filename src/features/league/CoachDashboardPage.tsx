import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../auth/AuthContext";
import { compressImageFile } from "../../lib/image";
import {
  LEAGUE_SEASON,
  deleteRosterOfficial,
  deleteRosterPlayer,
  getLeagueRegistrationById,
  getRosterOfficials,
  getRosterPlayers,
  saveRosterOfficial,
  saveRosterPlayer,
  updateLeagueRegistration,
} from "../../lib/leagueApi";
import { downloadClubTeamListPdf } from "../../lib/leaguePdf";
import type { LeagueRosterOfficial, LeagueRosterPlayer } from "../../types/league";

const emptyPlayer = (): Partial<LeagueRosterPlayer> => ({
  full_name: "",
  date_of_birth: "",
  sex: "",
  position: "",
  former_club: "",
  present_club: "",
  height: "",
  weight: "",
  jersey_number: "",
  profile_photo_url: null,
});

const emptyOfficial = (): Partial<LeagueRosterOfficial> => ({
  full_name: "",
  position: "",
  gender: "",
});

function resolvePlayerPhoto(playerPhoto: string | null | undefined, teamLogo: string | null | undefined) {
  return playerPhoto?.trim() || teamLogo?.trim() || null;
}

export function CoachDashboardPage() {
  const { registrationId: routeRegistrationId } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { isAdmin, isCoach, coachRegistrationId, userId, signOut } = useAuth();
  const registrationId = routeRegistrationId ?? coachRegistrationId;
  const [tab, setTab] = useState<"players" | "officials">("players");
  const [editingPlayer, setEditingPlayer] = useState<LeagueRosterPlayer | null>(null);
  const [editingOfficial, setEditingOfficial] = useState<LeagueRosterOfficial | null>(null);
  const [playerForm, setPlayerForm] = useState<Partial<LeagueRosterPlayer>>(emptyPlayer());
  const [officialForm, setOfficialForm] = useState<Partial<LeagueRosterOfficial>>(emptyOfficial());
  const [feedback, setFeedback] = useState<string | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const { data: registration, isLoading } = useQuery({
    queryKey: ["league-registration", registrationId],
    queryFn: () => getLeagueRegistrationById(registrationId!),
    enabled: Boolean(registrationId),
  });

  const { data: players = [] } = useQuery({
    queryKey: ["league-roster-players", registrationId],
    queryFn: () => getRosterPlayers(registrationId!),
    enabled: Boolean(registrationId),
  });

  const { data: officials = [] } = useQuery({
    queryKey: ["league-roster-officials", registrationId],
    queryFn: () => getRosterOfficials(registrationId!),
    enabled: Boolean(registrationId),
  });

  const logoMutation = useMutation({
    mutationFn: (teamLogoUrl: string) => updateLeagueRegistration(registrationId!, { team_logo_url: teamLogoUrl }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["league-registration", registrationId] });
      setFeedback("Team logo updated.");
    },
  });

  const savePlayerMutation = useMutation({
    mutationFn: () => saveRosterPlayer(registrationId!, playerForm, editingPlayer?.id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["league-roster-players", registrationId] });
      setEditingPlayer(null);
      setPlayerForm(emptyPlayer());
      setFeedback("Player saved.");
    },
    onError: (error: unknown) => {
      setFeedback(error instanceof Error ? error.message : "Could not save player.");
    },
  });

  const saveOfficialMutation = useMutation({
    mutationFn: () => saveRosterOfficial(registrationId!, officialForm, editingOfficial?.id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["league-roster-officials", registrationId] });
      setEditingOfficial(null);
      setOfficialForm(emptyOfficial());
      setFeedback("Official saved.");
    },
    onError: (error: unknown) => {
      setFeedback(error instanceof Error ? error.message : "Could not save official.");
    },
  });

  useEffect(() => {
    if (editingPlayer) setPlayerForm(editingPlayer);
  }, [editingPlayer]);

  useEffect(() => {
    if (editingOfficial) setOfficialForm(editingOfficial);
  }, [editingOfficial]);

  const heading = useMemo(() => registration?.club?.name ?? "Team Dashboard", [registration]);

  const handleDownloadPdf = async () => {
    if (!registration) return;
    setDownloadingPdf(true);
    setFeedback(null);
    try {
      await downloadClubTeamListPdf({ registration, players, officials });
      setFeedback("Team list PDF downloaded.");
    } catch (error: unknown) {
      setFeedback(error instanceof Error ? error.message : "Could not download PDF.");
    } finally {
      setDownloadingPdf(false);
    }
  };

  if (!registrationId) {
    if (isCoach && coachRegistrationId) return <Navigate to={`/coach/dashboard/${coachRegistrationId}`} replace />;
    return <Navigate to="/coach/login" replace />;
  }

  if (isLoading) return <div className="p-8">Loading dashboard...</div>;
  if (!registration) return <div className="p-8">Registration not found.</div>;
  if (isCoach && !isAdmin && registration.coach_id !== userId) {
    return <Navigate to={`/coach/dashboard/${coachRegistrationId}`} replace />;
  }

  return (
    <div className="min-h-screen bg-[#f3f6fb]">
      <header className="border-b bg-white px-6 py-4">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-[#14532d]">{LEAGUE_SEASON}</p>
            <h1 className="text-2xl font-black text-[#0a2348]">{heading}</h1>
            <p className="text-sm text-slate-600">
              Coach: {registration.coach?.full_name ?? "Coach"} {isAdmin ? <span className="font-semibold text-amber-700">(Admin view)</span> : null}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="rounded bg-[#0a2348] px-3 py-2 text-sm font-bold text-white disabled:opacity-60"
              disabled={downloadingPdf}
              onClick={() => void handleDownloadPdf()}
            >
              {downloadingPdf ? "Preparing PDF..." : "Download Team PDF"}
            </button>
            {isAdmin ? (
              <Link to="/admin/league-coaches" className="rounded border px-3 py-2 text-sm font-semibold text-[#0a2348]">
                Back to Admin
              </Link>
            ) : null}
            {!isAdmin ? (
              <button type="button" onClick={() => void signOut().then(() => navigate("/coach/login"))} className="rounded bg-[#ff7a00] px-3 py-2 text-sm font-bold text-white">
                Logout
              </button>
            ) : null}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-4 p-6">
        {feedback ? <p className="rounded bg-white px-4 py-2 text-sm text-[#14532d] shadow">{feedback}</p> : null}

        <section className="rounded-xl bg-white p-4 shadow">
          <h2 className="text-lg font-bold text-[#0a2348]">Team Logo</h2>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-xl border bg-[#f8fafc]">
              {registration.team_logo_url ? (
                <img src={registration.team_logo_url} alt="Team logo" className="h-full w-full object-contain" />
              ) : (
                <span className="text-xs text-slate-400">No logo</span>
              )}
            </div>
            <div>
              <input
                type="file"
                accept="image/*"
                className="text-xs"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  void compressImageFile(file, 512)
                    .then((compressed) => logoMutation.mutate(compressed))
                    .catch(() => setFeedback("Could not process team logo."));
                }}
              />
              <p className="mt-1 text-[11px] text-slate-500">Upload your club logo (optional).</p>
            </div>
          </div>
        </section>

        <div className="flex gap-2">
          <button type="button" className={`rounded px-4 py-2 text-sm font-bold ${tab === "players" ? "bg-[#14532d] text-white" : "bg-white text-[#0a2348]"}`} onClick={() => setTab("players")}>
            Players ({players.length})
          </button>
          <button type="button" className={`rounded px-4 py-2 text-sm font-bold ${tab === "officials" ? "bg-[#14532d] text-white" : "bg-white text-[#0a2348]"}`} onClick={() => setTab("officials")}>
            Officials ({officials.length})
          </button>
        </div>

        {tab === "players" ? (
          <section className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
            <form
              className="rounded-xl bg-white p-4 shadow"
              onSubmit={(e) => {
                e.preventDefault();
                void savePlayerMutation.mutateAsync();
              }}
            >
              <h3 className="font-bold text-[#0a2348]">{editingPlayer ? "Edit Player" : "Add Player"}</h3>
              <div className="mt-3 grid gap-2">
                <input className="rounded border p-2 text-sm" placeholder="Name of Player" value={playerForm.full_name ?? ""} onChange={(e) => setPlayerForm((prev) => ({ ...prev, full_name: e.target.value }))} required />
                <input className="rounded border p-2 text-sm" type="date" value={playerForm.date_of_birth ?? ""} onChange={(e) => setPlayerForm((prev) => ({ ...prev, date_of_birth: e.target.value }))} />
                <div className="grid gap-2 md:grid-cols-2">
                  <select className="rounded border p-2 text-sm" value={playerForm.sex ?? ""} onChange={(e) => setPlayerForm((prev) => ({ ...prev, sex: e.target.value }))}>
                    <option value="">Sex</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                  <input className="rounded border p-2 text-sm" placeholder="Position" value={playerForm.position ?? ""} onChange={(e) => setPlayerForm((prev) => ({ ...prev, position: e.target.value }))} />
                </div>
                <div className="grid gap-2 md:grid-cols-2">
                  <input className="rounded border p-2 text-sm" placeholder="Former Club" value={playerForm.former_club ?? ""} onChange={(e) => setPlayerForm((prev) => ({ ...prev, former_club: e.target.value }))} />
                  <input className="rounded border p-2 text-sm" placeholder="Present Club" value={playerForm.present_club ?? ""} onChange={(e) => setPlayerForm((prev) => ({ ...prev, present_club: e.target.value }))} />
                </div>
                <div className="grid gap-2 md:grid-cols-3">
                  <input className="rounded border p-2 text-sm" placeholder="Height" value={playerForm.height ?? ""} onChange={(e) => setPlayerForm((prev) => ({ ...prev, height: e.target.value }))} />
                  <input className="rounded border p-2 text-sm" placeholder="Weight" value={playerForm.weight ?? ""} onChange={(e) => setPlayerForm((prev) => ({ ...prev, weight: e.target.value }))} />
                  <input className="rounded border p-2 text-sm" placeholder="Jersey Nō" value={playerForm.jersey_number ?? ""} onChange={(e) => setPlayerForm((prev) => ({ ...prev, jersey_number: e.target.value }))} />
                </div>
                <div className="rounded border p-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Player Photo (optional)</label>
                  <input
                    type="file"
                    accept="image/*"
                    className="block w-full text-xs"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      void compressImageFile(file, 640)
                        .then((compressed) => setPlayerForm((prev) => ({ ...prev, profile_photo_url: compressed })))
                        .catch(() => setFeedback("Could not process player photo."));
                    }}
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    If no player photo is uploaded, the club logo is used by default. You can change this anytime.
                  </p>
                </div>
                {resolvePlayerPhoto(playerForm.profile_photo_url, registration.team_logo_url) ? (
                  <div className="flex items-center gap-3">
                    <img
                      src={resolvePlayerPhoto(playerForm.profile_photo_url, registration.team_logo_url)!}
                      alt="Player preview"
                      className={`h-24 w-24 rounded-full border ${playerForm.profile_photo_url ? "object-cover object-top" : "bg-white object-contain p-2"}`}
                    />
                    {playerForm.profile_photo_url ? (
                      <button
                        type="button"
                        className="rounded border px-3 py-1.5 text-xs font-semibold text-slate-600"
                        onClick={() => setPlayerForm((prev) => ({ ...prev, profile_photo_url: null }))}
                      >
                        Use club logo instead
                      </button>
                    ) : (
                      <p className="text-xs text-slate-500">Showing club logo (default)</p>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">Upload a club logo or player photo to show an avatar.</p>
                )}
                <div className="flex gap-2">
                  <button type="submit" className="rounded bg-[#14532d] px-4 py-2 text-sm font-bold text-white">
                    {editingPlayer ? "Update Player" : "Add Player"}
                  </button>
                  {editingPlayer ? (
                    <button
                      type="button"
                      className="rounded border px-4 py-2 text-sm"
                      onClick={() => {
                        setEditingPlayer(null);
                        setPlayerForm(emptyPlayer());
                      }}
                    >
                      Cancel
                    </button>
                  ) : null}
                </div>
              </div>
            </form>

            <div className="rounded-xl bg-white p-4 shadow">
              <h3 className="font-bold text-[#0a2348]">Team List</h3>
              <div className="mt-3 space-y-3">
                {players.map((player) => {
                  const avatarUrl = resolvePlayerPhoto(player.profile_photo_url, registration.team_logo_url);
                  const usingClubLogo = !player.profile_photo_url && Boolean(registration.team_logo_url);
                  const dobLabel = player.date_of_birth
                    ? new Date(player.date_of_birth).toLocaleDateString("en-US", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })
                    : "—";
                  const stats = [
                    { label: "Date of Birth", value: dobLabel },
                    { label: "Sex", value: player.sex || "—" },
                    { label: "Position", value: player.position || "—" },
                    { label: "Jersey Nō", value: player.jersey_number || "—" },
                    { label: "Height", value: player.height || "—" },
                    { label: "Weight", value: player.weight || "—" },
                    { label: "Former Club", value: player.former_club || "—" },
                    { label: "Present Club", value: player.present_club || "—" },
                  ];
                  return (
                  <article key={player.id} className="rounded border p-3">
                    <div className="flex items-start gap-3">
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full border bg-slate-100">
                        {avatarUrl ? (
                          <img
                            src={avatarUrl}
                            alt={player.full_name}
                            className={`h-full w-full ${usingClubLogo ? "object-contain p-1.5" : "object-cover object-top"}`}
                          />
                        ) : null}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="font-bold text-[#0a2348]">{player.full_name}</p>
                            <p className="text-xs text-slate-500">
                              {player.position || "Position N/A"} · Jersey {player.jersey_number || "-"}
                              {usingClubLogo ? " · Using club logo" : ""}
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <button type="button" className="rounded bg-orange px-2 py-1 text-xs text-white" onClick={() => setEditingPlayer(player)}>Edit</button>
                            <button
                              type="button"
                              className="rounded bg-red-600 px-2 py-1 text-xs text-white"
                              onClick={() => {
                                void deleteRosterPlayer(player.id).then(() => {
                                  void qc.invalidateQueries({ queryKey: ["league-roster-players", registrationId] });
                                  setFeedback("Player removed.");
                                });
                              }}
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-[#f8fafc] p-3 text-xs sm:grid-cols-4">
                      {stats.map((stat) => (
                        <div key={stat.label}>
                          <p className="font-semibold uppercase tracking-wide text-slate-400">{stat.label}</p>
                          <p className="mt-0.5 font-medium text-[#0a2348]">{stat.value}</p>
                        </div>
                      ))}
                    </div>
                  </article>
                  );
                })}
                {!players.length ? <p className="text-sm text-slate-500">No players added yet.</p> : null}
              </div>
            </div>
          </section>
        ) : (
          <section className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
            <form
              className="rounded-xl bg-white p-4 shadow"
              onSubmit={(e) => {
                e.preventDefault();
                void saveOfficialMutation.mutateAsync();
              }}
            >
              <h3 className="font-bold text-[#0a2348]">{editingOfficial ? "Edit Official" : "Add Official"}</h3>
              <div className="mt-3 grid gap-2">
                <input className="rounded border p-2 text-sm" placeholder="Name of Officials" value={officialForm.full_name ?? ""} onChange={(e) => setOfficialForm((prev) => ({ ...prev, full_name: e.target.value }))} required />
                <input className="rounded border p-2 text-sm" placeholder="Position" value={officialForm.position ?? ""} onChange={(e) => setOfficialForm((prev) => ({ ...prev, position: e.target.value }))} />
                <select className="rounded border p-2 text-sm" value={officialForm.gender ?? ""} onChange={(e) => setOfficialForm((prev) => ({ ...prev, gender: e.target.value }))}>
                  <option value="">Gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                </select>
                <div className="flex gap-2">
                  <button type="submit" className="rounded bg-[#14532d] px-4 py-2 text-sm font-bold text-white">
                    {editingOfficial ? "Update Official" : "Add Official"}
                  </button>
                  {editingOfficial ? (
                    <button
                      type="button"
                      className="rounded border px-4 py-2 text-sm"
                      onClick={() => {
                        setEditingOfficial(null);
                        setOfficialForm(emptyOfficial());
                      }}
                    >
                      Cancel
                    </button>
                  ) : null}
                </div>
              </div>
            </form>

            <div className="rounded-xl bg-white p-4 shadow">
              <h3 className="font-bold text-[#0a2348]">Officials List</h3>
              <div className="mt-3 space-y-3">
                {officials.map((official) => (
                  <article key={official.id} className="flex items-center justify-between rounded border p-3 text-sm">
                    <div>
                      <p className="font-bold text-[#0a2348]">{official.full_name}</p>
                      <p>{official.position || "Position N/A"} · {official.gender || "Gender N/A"}</p>
                    </div>
                    <div className="flex gap-2">
                      <button type="button" className="rounded bg-orange px-2 py-1 text-xs text-white" onClick={() => setEditingOfficial(official)}>Edit</button>
                      <button
                        type="button"
                        className="rounded bg-red-600 px-2 py-1 text-xs text-white"
                        onClick={() => {
                          void deleteRosterOfficial(official.id).then(() => {
                            void qc.invalidateQueries({ queryKey: ["league-roster-officials", registrationId] });
                            setFeedback("Official removed.");
                          });
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </article>
                ))}
                {!officials.length ? <p className="text-sm text-slate-500">No officials added yet.</p> : null}
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
