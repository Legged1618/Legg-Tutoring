"use client";

import { useState } from "react";
import { CAMPUSES } from "@/lib/campusCourses";

/**
 * Course finder for nearby campuses: pick a school, see the math courses
 * students there most often need help with, by catalog number. Lists live in
 * lib/campusCourses.ts, shared with the intro call form.
 */

export default function CampusCourses() {
  const [active, setActive] = useState(CAMPUSES[0].id);
  const campus = CAMPUSES.find((c) => c.id === active) ?? CAMPUSES[0];

  return (
    <div className="campus-courses">
      <div className="campus-tabs" role="tablist" aria-label="Choose your school">
        {CAMPUSES.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={c.id === active}
            className={`campus-tab${c.id === active ? " active" : ""}`}
            onClick={() => setActive(c.id)}
          >
            {c.name}
          </button>
        ))}
      </div>
      <ul className="campus-course-list" role="tabpanel" aria-label={`${campus.name} courses`}>
        {campus.courses.map(([code, title]) => (
          <li key={code}>
            <span className="campus-code">{code}</span>
            <span className="campus-title">{title}</span>
          </li>
        ))}
      </ul>
      <p className="campus-fine">
        Legg Tutoring is an independent service, proudly unaffiliated with any institution of higher
        learning.
      </p>
    </div>
  );
}
