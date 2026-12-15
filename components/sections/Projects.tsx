"use client";

import { useState } from "react";
import { ChevronUp, ChevronDown } from "lucide-react";
import { projects, type Project } from "@/lib/data";
import { SectionWrapper, SectionHeading } from "../shared/SectionWrapper";

function ArchitectureFlow({ steps }: { steps: string[] }) {
  return (
    <ol className="reset flow">
      {steps.map((step) => (
        <li key={step}>
          <span className="flow__step">{step}</span>
        </li>
      ))}
    </ol>
  );
}

function ProjectCase({ project }: { project: Project }) {
  const [archOpen, setArchOpen] = useState(true);

  return (
    <article className="case grid12" data-reveal>
      <header className="case__side">
        <h3 className="case__title">{project.title}</h3>
        <p className="label">{project.category}</p>
        <p className="label num">{project.date}</p>
        {project.github && (
          <div>
            <a href={project.github} className="btn btn--sm">
              GitHub
            </a>
          </div>
        )}
      </header>

      <div className="case__main">
        <p className="case__impact">{project.impact}</p>

        {project.bullets.length > 0 && (
          <ul className="reset case__list">
            {project.bullets.map((bullet, i) => (
              <li key={i}>{bullet}</li>
            ))}
          </ul>
        )}

        {project.architecture && (
          <div>
            <button
              onClick={() => setArchOpen(!archOpen)}
              className="flowbar"
              aria-expanded={archOpen}
            >
              <span>System architecture</span>
              {archOpen ? (
                <ChevronUp className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
            {archOpen && <ArchitectureFlow steps={project.architecture} />}
          </div>
        )}

        <p className="case__tags">{project.tags.join(", ")}</p>
      </div>
    </article>
  );
}

export function Projects() {
  return (
    <SectionWrapper id="projects" className="section--tall section--open">
      <div className="grid12">
        <SectionHeading
          title="Projects"
          subtitle="Real systems solving real problems: built, deployed, and used daily."
          className="proj__head"
        />
      </div>
      <div>
        {projects.map((project) => (
          <ProjectCase key={project.id} project={project} />
        ))}
      </div>
    </SectionWrapper>
  );
}
