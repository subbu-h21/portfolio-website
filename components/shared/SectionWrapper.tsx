import { cn } from "@/lib/utils";

interface SectionWrapperProps {
  id: string;
  className?: string;
  children: React.ReactNode;
}

/** One section: the outer element owns the paper and the block padding, the inner container the width. */
export function SectionWrapper({ id, className, children }: SectionWrapperProps) {
  return (
    <section id={id} className={cn("section", className)}>
      <div className="container">{children}</div>
    </section>
  );
}

/** A head block: the heading and at most one line beneath it. */
export function SectionHeading({
  title,
  subtitle,
  className,
}: {
  title: string;
  subtitle?: string;
  className?: string;
}) {
  return (
    <div className={cn("head", className)} data-reveal>
      <h2>{title}</h2>
      {subtitle && <p className="lead">{subtitle}</p>}
    </div>
  );
}
