"use client";

import { useState } from "react";
import { skills } from "@/lib/data";
import { brandIcons } from "@/lib/icons";
import { SectionWrapper, SectionHeading } from "../shared/SectionWrapper";

function Skill({ name, icon }: { name: string; icon: string }) {
  const [hovered, setHovered] = useState(false);
  const si = brandIcons[icon];

  return (
    <li
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="skill"
      data-on={hovered}
    >
      {si ? (
        <svg
          viewBox="0 0 24 24"
          xmlns="http://www.w3.org/2000/svg"
          width="16"
          height="16"
          aria-hidden="true"
          style={{ fill: hovered ? `#${si.hex}` : "currentColor" }}
        >
          <path d={si.path} />
        </svg>
      ) : (
        <span className="skill__dot" aria-hidden="true" />
      )}
      <span>{name}</span>
    </li>
  );
}

export function Skills() {
  return (
    <SectionWrapper id="skills" className="section--tall band-2">
      <div className="grid12">
        <SectionHeading
          title="Tech stack"
          subtitle="Languages, frameworks, and infrastructure I use to bring ideas to production."
          className="skills__head"
        />

        <div className="skills__table">
          <ul className="reset set">
            {skills.map((group) => (
              <li key={group.category} className="skills__row" data-reveal>
                <h3 className="skills__cat">{group.category}</h3>
                <ul className="reset skills__items">
                  {group.items.map((skill) => (
                    <Skill key={skill.name} name={skill.name} icon={skill.icon} />
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </SectionWrapper>
  );
}
