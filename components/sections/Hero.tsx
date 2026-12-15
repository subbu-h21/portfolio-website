import { Wordmark } from "@/components/shared/Wordmark";
import { DotHoopShot } from "@/components/shared/DotHoopShot";
import { TypedTag } from "@/components/shared/TypedTag";
import { siteConfig } from "@/lib/data";

export function Hero() {
  return (
    <section className="hero" aria-label="Introduction">
      <DotHoopShot />

      <div className="container hero__inner">
        <div className="hero__copy">
          <Wordmark text={`${siteConfig.name}.`} />

          <div className="hero__foot">
            <TypedTag />
            <div className="hero__actions">
              <a href="#projects" className="btn btn--primary">
                View Projects
              </a>
              <a href="/resume.pdf" download className="btn">
                Resume
              </a>
            </div>
          </div>
        </div>

        <div className="hero__figure" data-figure-slot />
      </div>
    </section>
  );
}
