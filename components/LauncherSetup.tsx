"use client";

import { useEffect, useState } from "react";
import { BOARD_LAUNCHER_DOWNLOAD } from "@/lib/board";
import { LAUNCHER_FLAG } from "@/components/BoardButtons";

/** Hub setup row for the board launcher. "Installed" is remembered per browser. */
export default function LauncherSetup() {
  const [installed, setInstalled] = useState<boolean | null>(null);
  useEffect(() => {
    setInstalled(window.localStorage.getItem(LAUNCHER_FLAG) === "1");
  }, []);

  function mark(value: boolean) {
    if (value) window.localStorage.setItem(LAUNCHER_FLAG, "1");
    else window.localStorage.removeItem(LAUNCHER_FLAG);
    setInstalled(value);
  }

  if (installed === null) return null;

  return (
    <li className={`setup-item${installed ? " done" : ""}`}>
      <span className="setup-check" aria-hidden="true">{installed ? "✓" : "!"}</span>
      <div>
        <strong>Board launcher</strong>
        <div className="meta">
          {installed ? (
            <>
              Installed on this computer.{" "}
              <button type="button" className="link-button" onClick={() => mark(false)}>
                Undo
              </button>
            </>
          ) : (
            <>
              Lets the board buttons start Xournal++. On your laptop:{" "}
              <a href={BOARD_LAUNCHER_DOWNLOAD}>download it</a>, unzip, run Install Board Launcher.bat, then{" "}
              <button type="button" className="link-button" onClick={() => mark(true)}>
                mark it installed
              </button>
              .
            </>
          )}
        </div>
      </div>
    </li>
  );
}
