import { NeuralBrain } from "@/components/shared/NeuralBrain";
import { roles } from "@/lib/data";

const paragraphs = [
  "Right now, I spend most of my time working on AI, automation, and software projects, a lot of them inspired by real problems around me, especially in retail workflows and daily routines. I enjoy figuring out how systems work behind the scenes and then trying to simplify them with technology.",
  "I like learning by building, experimenting, breaking things, and slowly improving them until they actually feel useful.",
  "Product person who builds the systems organisations run on. Focused on improving working life for both owners and employees: assistants that put any information within easy reach, training that teaches the job, and tools that take over repetitive work. The goal is a more productive business and a better place to work.",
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
