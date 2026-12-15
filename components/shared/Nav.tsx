"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X } from "lucide-react";
import { smoothScrollTo } from "@/components/shared/SmoothScroll";

const navLinks = [
  { label: "About", href: "#about" },
  { label: "Skills", href: "#skills" },
  { label: "Projects", href: "#projects" },
  { label: "Experience", href: "#experience" },
  { label: "Contact", href: "#contact" },
];

export function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 40);

      // The section whose top is nearest above the fold, whatever order the links are listed in.
      let current = "";
      let best = -Infinity;
      for (const link of navLinks) {
        const id = link.href.replace("#", "");
        const el = document.getElementById(id);
        if (el) {
          const top = el.offsetTop - 120;
          if (window.scrollY >= top && top > best) {
            best = top;
            current = id;
          }
        }
      }
      setActive(current);
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollTo = (href: string) => {
    smoothScrollTo(href);
    setMenuOpen(false);
  };

  return (
    <>
      <nav className="nav" data-scrolled={scrolled} aria-label="Main">
        <div className="container nav__bar">
          {/* Wordmark */}
          <button
            onClick={() => smoothScrollTo(0)}
            className="nav__mark"
            aria-label="Back to top"
          >
            SH.
          </button>

          {/* Desktop links */}
          <div className="nav__links">
            {navLinks.map((link) => {
              const id = link.href.replace("#", "");
              const isActive = active === id;
              return (
                <button
                  key={link.href}
                  onClick={() => scrollTo(link.href)}
                  className="nav__link"
                  aria-current={isActive ? "true" : undefined}
                >
                  {link.label}
                  {isActive && (
                    <motion.span layoutId="nav-indicator" className="nav__rule" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="nav__side">
            <span className="nav__avail">Available for work</span>
            <a href="/resume.pdf" download className="btn btn--sm">
              Resume
            </a>
            <button
              className="nav__burger"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label="Toggle menu"
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile menu */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="menu"
          >
            {navLinks.map((link) => (
              <button
                key={link.href}
                onClick={() => scrollTo(link.href)}
                className="menu__link"
              >
                {link.label}
              </button>
            ))}
            <a
              href="/resume.pdf"
              download
              className="btn btn--primary"
              onClick={() => setMenuOpen(false)}
            >
              Download Resume
            </a>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
