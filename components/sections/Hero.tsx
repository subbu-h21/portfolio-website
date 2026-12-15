import { Wordmark } from "@/components/shared/Wordmark";
import { DotHoopShot } from "@/components/shared/DotHoopShot";
import { siteConfig } from "@/lib/data";

export function Hero() {
  return (
    <section className="hero" aria-label="Introduction">
      <DotHoopShot />

      <div className="container hero__inner">
        <div className="hero__copy">
          <Wordmark text={`${siteConfig.name}.`} />

          <div className="hero__foot">
            <p className="hero__tag">
              <code className="hero__code">
                <span className="tag__br" aria-hidden="true">
                  &lt;
                </span>
                Difference Maker
                <span className="tag__br" aria-hidden="true">
                  &gt;
                </span>
              </code>
              <span className="typing" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
            </p>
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
