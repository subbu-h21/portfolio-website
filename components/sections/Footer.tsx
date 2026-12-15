import { siteConfig } from "@/lib/data";

export function Footer() {
  const year = new Date().getFullYear();

  const links = [
    { href: siteConfig.github, label: "GitHub" },
    { href: siteConfig.linkedin, label: "LinkedIn" },
    { href: `mailto:${siteConfig.email}`, label: "Email" },
  ];

  return (
    <footer className="foot proof">
      <div className="container">
        <p className="foot__mark">{siteConfig.name}</p>

        <div className="foot__row">
          <nav className="foot__links" aria-label="Elsewhere">
            {links.map(({ href, label }) => (
              <a
                key={label}
                href={href}
                target={href.startsWith("http") ? "_blank" : undefined}
                rel="noopener noreferrer"
              >
                {label}
              </a>
            ))}
          </nav>
          <p className="label">Built with Next.js in Vellore</p>
          <p className="label num">© {year}</p>
        </div>
      </div>
    </footer>
  );
}
