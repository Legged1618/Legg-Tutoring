"use client";

import { useState } from "react";

/**
 * Course finder for nearby campuses: pick a school, see the math courses
 * students there most often need help with, by catalog number. Lists match
 * the v3 campus flyers.
 */

type Campus = { id: string; name: string; courses: [string, string][] };

const CAMPUSES: Campus[] = [
  {
    id: "vt",
    name: "Virginia Tech",
    courses: [
      ["MATH 1014", "Precalculus"],
      ["MATH 1214", "Preparation for Calculus"],
      ["MATH 1025 & 1026", "Elementary Calculus"],
      ["MATH 1524", "Business Calculus"],
      ["MATH 1225 & 1226", "Calculus I & II"],
      ["MATH 2204", "Multivariable Calculus"],
      ["MATH 2114", "Linear Algebra"],
      ["MATH 2214", "Differential Equations"],
      ["MATH 2534", "Discrete Mathematics"],
    ],
  },
  {
    id: "radford",
    name: "Radford",
    courses: [
      ["MATH 125", "Precalculus I"],
      ["MATH 169", "Calculus I with Precalculus"],
      ["MATH 171", "Calculus I"],
      ["MATH 172", "Calculus II"],
      ["MATH 271", "Calculus III"],
      ["MATH 260", "Linear Algebra"],
      ["MATH 346", "Differential Equations"],
      ["MATH 142", "Discrete Mathematics"],
    ],
  },
  {
    id: "roanoke",
    name: "Roanoke College",
    courses: [
      ["MATH 111", "Math Models for Management"],
      ["MATH 121", "Calculus I"],
      ["MATH 122", "Calculus II"],
      ["MATH 321", "Vector Calculus"],
      ["MATH 201", "Linear Algebra"],
      ["MATH 331", "Differential Equations"],
      ["MATH 131", "Discrete Mathematics"],
    ],
  },
  {
    id: "hollins",
    name: "Hollins",
    courses: [
      ["MATH 100", "Intro to Quantitative Reasoning"],
      ["MATH 105", "Quantitative Reasoning"],
      ["MATH 130", "Modeling with Precalculus"],
      ["MATH 140", "Precalculus"],
      ["MATH 241", "Calculus I"],
      ["MATH 242", "Calculus II"],
      ["MATH 255", "Matrices & Linear Algebra"],
      ["MATH 351", "Differential Equations"],
    ],
  },
  {
    id: "vwcc",
    name: "Virginia Western",
    courses: [
      ["MTH 154", "Quantitative Reasoning"],
      ["MTH 161 & 162", "Precalculus I & II"],
      ["MTH 167", "Precalculus with Trigonometry"],
      ["MTH 261 & 262", "Applied Calculus I & II"],
      ["MTH 263 & 264", "Calculus I & II"],
      ["MTH 265", "Calculus III"],
      ["MTH 266", "Linear Algebra"],
      ["MTH 267", "Differential Equations"],
    ],
  },
];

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
