"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Send, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { siteConfig } from "@/lib/data";
import { SectionWrapper } from "../shared/SectionWrapper";

const schema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Please enter a valid email"),
  message: z.string().min(10, "Message must be at least 10 characters"),
  honeypot: z.string().max(0, "Bot detected"),
});

type FormData = z.infer<typeof schema>;

export function Contact() {
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    if (data.honeypot) return;
    setSubmitting(true);

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!res.ok) throw new Error("Failed to send");

      toast.success("Message sent!", {
        description: "I'll get back to you within 24 hours.",
      });
      reset();
    } catch {
      toast.error("Failed to send message", {
        description: "Please try emailing me directly.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const links = [
    { href: `mailto:${siteConfig.email}`, name: "Email", label: siteConfig.email },
    { href: siteConfig.github, name: "GitHub", label: "github.com/subbu-h21" },
    {
      href: siteConfig.linkedin,
      name: "LinkedIn",
      label: "linkedin.com/in/subramanya-hegde-6099661a1",
    },
  ];

  return (
    <SectionWrapper id="contact" className="section--tall section--end">
      <div className="grid12">
        {/* Left side */}
        <div className="contact__text" data-reveal>
          <div className="head">
            <h2>Let&apos;s Build Something</h2>
          </div>
          <p className="lead contact__line">
            Have a project in mind, lets collaborate, My inbox is open.
          </p>

          <ul className="reset set contact__links">
            {links.map(({ href, name, label }) => (
              <li key={href}>
                <a
                  href={href}
                  target={href.startsWith("http") ? "_blank" : undefined}
                  rel="noopener noreferrer"
                >
                  <span className="label">{name}</span>
                  <span>{label}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>

        {/* Contact form */}
        <div className="contact__sheet" data-reveal>
          <div className="sheet crop crop--lg">
            <form onSubmit={handleSubmit(onSubmit)} className="form">
              {/* Honeypot */}
              <input
                type="text"
                className="honey"
                tabIndex={-1}
                aria-hidden="true"
                {...register("honeypot")}
              />

              <div className="field">
                <label htmlFor="name" className="field__label">
                  Name
                </label>
                <div className="field__control">
                  <input
                    id="name"
                    placeholder="Subramanya Hegde"
                    className="input"
                    aria-invalid={errors.name ? "true" : undefined}
                    {...register("name")}
                  />
                </div>
                {errors.name && <p className="field__error">{errors.name.message}</p>}
              </div>

              <div className="field">
                <label htmlFor="email" className="field__label">
                  Email
                </label>
                <div className="field__control">
                  <input
                    id="email"
                    type="email"
                    placeholder="hello@example.com"
                    className="input"
                    aria-invalid={errors.email ? "true" : undefined}
                    {...register("email")}
                  />
                </div>
                {errors.email && <p className="field__error">{errors.email.message}</p>}
              </div>

              <div className="field">
                <label htmlFor="message" className="field__label">
                  Message
                </label>
                <div className="field__control">
                  <textarea
                    id="message"
                    placeholder="Tell me about your project or just say hi..."
                    rows={5}
                    className="input"
                    aria-invalid={errors.message ? "true" : undefined}
                    {...register("message")}
                  />
                </div>
                {errors.message && <p className="field__error">{errors.message.message}</p>}
              </div>

              <button
                type="submit"
                disabled={submitting}
                aria-busy={submitting}
                className="btn btn--primary"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 spin" aria-hidden="true" />
                ) : (
                  <Send className="w-4 h-4" aria-hidden="true" />
                )}
                {submitting ? "Sending..." : "Send Message"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </SectionWrapper>
  );
}
