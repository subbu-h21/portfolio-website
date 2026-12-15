import { NeuralBrain } from "@/components/shared/NeuralBrain";
import { roles } from "@/lib/data";

const paragraphs = [
  "Right now, I spend most of my time working on AI, automation, and software projects, a lot of them inspired by real problems around me, especially in retail workflows and daily routines. I enjoy figuring out how systems work behind the scenes and then trying to simplify them with technology.",
  "I like learning by building, experimenting, breaking things, and slowly improving them until they actually feel useful.",
  "Built and maintains the software behind a multi-branch pharmacy's operations, and has delivered tools for a CA firm, a pharma distributor and the Lions Club.",
];

export function About() {
  return (
    <section id="about" className="section section--tall band-ink">
      <div className="container grid12">
        <div className="about__text" data-reveal>
          <h2>About me</h2>
          <p className="about__quote">
            I build random things that usually start with me thinking, &quot;there has to be a
            better way to do this.&quot;
          </p>
          <div className="about__body">
            {paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
            <p className="label">{roles.join(", ")}</p>
          </div>
        </div>

        <div className="about__plate" data-reveal>
          <NeuralBrain />
        </div>
      </div>
    </section>
  );
}
