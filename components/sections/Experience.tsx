import { experiences } from "@/lib/data";
import { SectionWrapper, SectionHeading } from "../shared/SectionWrapper";

const typeLabels: Record<string, string> = {
  dev: "Dev",
  creative: "Creative",
  leadership: "Leadership",
  business: "Business",
  education: "Education",
};

export function Experience() {
  return (
    <SectionWrapper id="experience" className="section--tall section--open">
      <div className="grid12">
        <SectionHeading title="Experience" className="exp__head" />

        <ol className="reset set exp__rows">
          {experiences.map((exp, i) => (
            <li key={i} className="row" data-reveal>
              <div className="row__when">
                <span className="num">{exp.period}</span>
                <span className="label">{typeLabels[exp.type] ?? exp.type}</span>
              </div>
              <div className="row__title">
                <h3>{exp.role}</h3>
                {exp.subtitle && (
                  <p className="label">{exp.subtitle.split(" · ").join(", ")}</p>
                )}
              </div>
              {exp.bullets ? (
                <ul className="reset row__desc row__list">
                  {exp.bullets.map((b, k) => (
                    <li key={k}>{b}</li>
                  ))}
                </ul>
              ) : (
                <p className="row__desc">{exp.description}</p>
              )}
            </li>
          ))}
        </ol>
      </div>
    </SectionWrapper>
  );
}
