"use client";

import { useEffect, useState } from "react";
import { BOARD_LAUNCHER_DOWNLOAD, boardExportUrl, boardOpenUrl } from "@/lib/board";

export const LAUNCHER_FLAG = "legg-board-launcher-installed";

/**
 * The tutor's session shortcuts: Start session (Meet in a new tab plus
 * today's board), Open board, and Board PDF. The board links need the
 * board launcher installed on this computer; until it's marked installed,
 * a short note says where to get it.
 */
export default function BoardButtons({
  student,
  meetingUrl,
  showExport = false,
  size = "sm",
  hint = true,
}: {
  student: string;
  meetingUrl?: string | null;
  showExport?: boolean;
  size?: "sm" | "md";
  /** Show the "needs the board launcher" note when it isn't marked installed. */
  hint?: boolean;
}) {
  const [installed, setInstalled] = useState(true);
  useEffect(() => {
    setInstalled(window.localStorage.getItem(LAUNCHER_FLAG) === "1");
  }, []);

  const sm = size === "sm" ? " btn-sm" : "";

  function startSession() {
    if (meetingUrl) window.open(meetingUrl, "_blank", "noopener");
    window.location.href = boardOpenUrl(student);
  }

  return (
    <>
      {meetingUrl && (
        <button type="button" className={`btn btn-auto${sm}`} onClick={startSession} title="Opens Google Meet and today's board">
          Start session
        </button>
      )}
      <a href={boardOpenUrl(student)} className={`btn btn-secondary btn-auto${sm}`} title="Open today's Xournal++ board">
        Open board
      </a>
      {showExport && (
        <a href={boardExportUrl(student)} className={`btn btn-secondary btn-auto${sm}`} title="Save the latest board as a PDF">
          Board PDF
        </a>
      )}
      {hint && !installed && (
        <span className="board-hint">
          Board buttons need the <a href={BOARD_LAUNCHER_DOWNLOAD}>board launcher</a> on this computer.
        </span>
      )}
    </>
  );
}
