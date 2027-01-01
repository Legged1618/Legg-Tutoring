/**
 * Links that start the tutor's Xournal++ board on his Windows laptop.
 * They only work there, after "Install Board Launcher.bat" (from
 * /downloads/board-launcher.zip, sources in studio/board-launcher/) has
 * registered the leggboard:// scheme. The script cleans the name again, so
 * a link can never write outside Documents\Legg Tutoring\Sessions.
 */
export const BOARD_LAUNCHER_DOWNLOAD = "/downloads/board-launcher.zip";

/** The same cleaning New-Session.ps1 does, so the site and the folder agree. */
export function boardStudentName(raw: string | null | undefined): string {
  return (raw ?? "")
    .replace(/[^\p{L}\p{N} '-]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60)
    .trim();
}

/** Opens (or creates) today's board for this student. */
export function boardOpenUrl(student: string | null | undefined): string {
  const name = boardStudentName(student);
  return name ? `leggboard://new?student=${encodeURIComponent(name)}` : "leggboard://new";
}

/** Exports the student's latest board to PDF and shows it in Explorer. */
export function boardExportUrl(student: string | null | undefined): string {
  return `leggboard://export?student=${encodeURIComponent(boardStudentName(student))}`;
}
