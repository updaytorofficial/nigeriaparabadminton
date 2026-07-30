import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { LEAGUE_SEASON } from "./leagueApi";
import type { LeagueRegistration, LeagueRosterOfficial, LeagueRosterPlayer } from "../types/league";

function safeText(value: string | null | undefined, fallback = "—") {
  const trimmed = value?.trim();
  return trimmed ? trimmed : fallback;
}

function formatDob(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function slugifyFileName(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "club-team-list";
}

export async function downloadClubTeamListPdf(options: {
  registration: LeagueRegistration;
  players: LeagueRosterPlayer[];
  officials: LeagueRosterOfficial[];
}) {
  const { registration, players, officials } = options;
  const clubName = registration.club?.name ?? "Unknown Club";
  const genderLabel = registration.club?.gender === "female" ? "Female Team" : "Male Team";
  const coachName = registration.coach?.full_name ?? "Unknown Coach";
  const coachEmail = registration.coach?.email ?? "—";
  const coachPhone = registration.coach?.phone ?? "—";

  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 12;

  doc.setFillColor(20, 83, 45);
  doc.rect(0, 0, pageWidth, 28, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("Handball Federation Of Nigeria", marginX, 12);
  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.text(LEAGUE_SEASON, marginX, 20);

  doc.setTextColor(10, 35, 72);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(`${clubName} — Team List`, marginX, 38);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  doc.text(`Category: ${genderLabel}`, marginX, 46);
  doc.text(`Coach: ${coachName}`, marginX, 52);
  doc.text(`Email: ${coachEmail}`, marginX, 58);
  doc.text(`Phone: ${coachPhone}`, marginX, 64);
  doc.text(`Players: ${players.length}    Officials: ${officials.length}`, marginX, 70);
  doc.text(`Generated: ${new Date().toLocaleString("en-GB")}`, marginX, 76);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(20, 83, 45);
  doc.text("Players", marginX, 86);

  autoTable(doc, {
    startY: 90,
    head: [["#", "Name of Player", "DOB", "Sex", "Position", "Former Club", "Present Club", "Height", "Weight", "Jersey Nō"]],
    body: players.length
      ? players.map((player, index) => [
          String(index + 1),
          safeText(player.full_name),
          formatDob(player.date_of_birth),
          safeText(player.sex),
          safeText(player.position),
          safeText(player.former_club),
          safeText(player.present_club),
          safeText(player.height),
          safeText(player.weight),
          safeText(player.jersey_number),
        ])
      : [["—", "No players registered", "—", "—", "—", "—", "—", "—", "—", "—"]],
    styles: {
      fontSize: 8,
      cellPadding: 2,
      overflow: "linebreak",
      valign: "middle",
    },
    headStyles: {
      fillColor: [20, 83, 45],
      textColor: 255,
      fontStyle: "bold",
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    margin: { left: marginX, right: marginX },
  });

  const afterPlayersY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 100;
  let officialsStartY = afterPlayersY + 12;
  if (officialsStartY > doc.internal.pageSize.getHeight() - 40) {
    doc.addPage();
    officialsStartY = 20;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(20, 83, 45);
  doc.text("Officials", marginX, officialsStartY);

  autoTable(doc, {
    startY: officialsStartY + 4,
    head: [["#", "Name of Official", "Position", "Gender"]],
    body: officials.length
      ? officials.map((official, index) => [
          String(index + 1),
          safeText(official.full_name),
          safeText(official.position),
          safeText(official.gender),
        ])
      : [["—", "No officials registered", "—", "—"]],
    styles: {
      fontSize: 9,
      cellPadding: 2.5,
      overflow: "linebreak",
      valign: "middle",
    },
    headStyles: {
      fillColor: [10, 35, 72],
      textColor: 255,
      fontStyle: "bold",
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    margin: { left: marginX, right: marginX },
  });

  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Page ${page} of ${pageCount} · ${LEAGUE_SEASON}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 8,
      { align: "center" },
    );
  }

  const fileName = `${slugifyFileName(clubName)}-team-list-${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(fileName);
}
