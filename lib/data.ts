export const siteConfig = {
  name: "Subramanya Hegde",
  title: "Subramanya Hegde — Full-Stack Developer",
  description:
    "Developer who builds systems that replace slow manual work in real businesses, from understanding the problem to running the tool every day.",
  url: "https://subramanyahegde.live",
  email: "subramanyah65@gmail.com",
  location: "Vellore, India",
  github: "https://github.com/subbu-h21",
  linkedin: "https://www.linkedin.com/in/subramanya-hegde-6099661a1",
};

export const skills = [
  {
    category: "Languages",
    items: [
      { name: "Python", icon: "python" },
      { name: "JavaScript", icon: "javascript" },
      { name: "TypeScript", icon: "typescript" },
      { name: "C++", icon: "cplusplus" },
      { name: "SQL", icon: "" },
    ],
  },
  {
    category: "Web",
    items: [
      { name: "React", icon: "react" },
      { name: "Next.js", icon: "nextdotjs" },
      { name: "Node.js", icon: "nodedotjs" },
      { name: "Express", icon: "express" },
      { name: "FastAPI", icon: "fastapi" },
      { name: "Flask", icon: "flask" },
      { name: "React Native", icon: "react" },
      { name: "Tailwind CSS", icon: "tailwindcss" },
    ],
  },
  {
    category: "Data",
    items: [
      { name: "PostgreSQL (Supabase)", icon: "postgresql" },
      { name: "MongoDB", icon: "mongodb" },
      { name: "MySQL", icon: "mysql" },
      { name: "SQLite", icon: "sqlite" },
      { name: "Firebase", icon: "firebase" },
      { name: "Pandas", icon: "pandas" },
    ],
  },
  {
    category: "AI and Automation",
    items: [
      { name: "LLM APIs", icon: "" },
      { name: "AI agents", icon: "" },
      { name: "Tool calling", icon: "" },
      { name: "Image extraction", icon: "" },
      { name: "Model evaluation", icon: "" },
      { name: "Playwright", icon: "" },
      { name: "Claude Code", icon: "claude" },
    ],
  },
  {
    category: "Tools",
    items: [
      { name: "Git", icon: "git" },
      { name: "Docker", icon: "docker" },
      { name: "WebSockets", icon: "socketdotio" },
      { name: "Vercel", icon: "vercel" },
      { name: "Cloudflare Tunnel", icon: "cloudflare" },
    ],
  },
  {
    category: "Creative",
    items: [
      { name: "Illustrator", icon: "illustrator" },
      { name: "Photoshop", icon: "photoshop" },
      { name: "After Effects", icon: "aftereffects" },
      { name: "Premiere Pro", icon: "premierepro" },
      { name: "Canva", icon: "canva" },
    ],
  },
];

export type Project = {
  id: string;
  title: string;
  date: string;
  category: string;
  /** The one line the case opens with. */
  impact: string;
  bullets: string[];
  tags: string[];
  /** Only for repositories that are public. */
  github?: string;
  /** Only where a real system diagram exists. */
  architecture?: string[];
};

export const projects: Project[] = [
  {
    id: "gst-reconciliation",
    title: "GST Reconciliation Engine",
    date: "2026",
    category: "CA firm",
    impact: "Cut GST reconciliation from hours to minutes",
    bullets: [
      "Matches purchase registers against GSTR-2B, at around 500 invoices per file",
      "Designed a 5-stage engine where fixed rules settle clear matches and AI handles only ambiguous ones, such as invoice numbers written differently",
      "Kept results auditable: the AI only compares invoices whose amounts already agree, and low-confidence matches go to human review",
      "Built a web app that detects each client's column names, shows live progress and exports a colour-coded Excel report",
      "Currently adding per-run scaling of amounts so real figures never reach the AI",
    ],
    tags: ["Python", "Flask", "Pandas", "NetworkX"],
  },
  {
    id: "blood-link",
    title: "Blood Link",
    date: "2026",
    category: "Lions Club",
    impact: "Portals that match donors to requests, with timed escalation when nobody responds",
    bullets: [
      "Built public, donor, blood bank and admin portals",
      "Restricted donor phone numbers to authorised staff, with every reveal logged",
      "Automated stock updates for 5 blood banks from the government's e-RaktKosh portal",
    ],
    tags: ["Next.js", "TypeScript", "Supabase"],
    github: "https://github.com/subbu-h21/blood_link_lions_club",
  },
  {
    id: "ask-your-data",
    title: "Ask Your Data",
    date: "2026",
    category: "Open source",
    impact: "An AI agent that writes and runs Python to answer questions about spreadsheets",
    bullets: [
      "Answers with charts, tables and findings",
      "Links related files even when names are spelled differently, and reports what did not match",
    ],
    tags: ["Python", "FastAPI", "React", "TypeScript"],
    github: "https://github.com/subbu-h21/ask-your-data",
  },
  {
    id: "concept-renderer",
    title: "Concept Renderer",
    date: "2026",
    category: "Open source",
    impact: "51 interactive 3D and 2D lessons that teachers control live in class",
    bullets: ["Shared with teachers at my college"],
    tags: ["React", "three.js"],
    github: "https://github.com/subbu-h21/concept-renderer",
  },
  {
    id: "share-claude",
    title: "share-claude",
    date: "2026",
    category: "Open source",
    impact: "A self-hosted hub that lets several people work in one Claude Code session from their browsers",
    bullets: [],
    tags: ["Node.js", "Cloudflare Tunnel"],
    github: "https://github.com/subbu-h21/share-claude-hub",
  },
  {
    id: "box-dispatch",
    title: "Box Dispatch",
    date: "2026",
    category: "Pharma distributor",
    impact: "A system that records boxes sent to each medical shop and prints dispatch lists and stickers",
    bullets: [
      "Delivered a website, an Android app and a one-click installer and updater for non-technical staff",
    ],
    tags: ["FastAPI", "React", "React Native"],
    github: "https://github.com/subbu-h21/box-management",
  },
  {
    id: "doctor-appointment",
    title: "Doctor Appointment Booking",
    date: "2026",
    category: "Full-stack",
    impact: "Patient, doctor and admin dashboards with JWT login, role-based access and Razorpay/Stripe payments",
    bullets: [],
    tags: ["MongoDB", "Express", "React", "Node.js"],
    github: "https://github.com/subbu-h21/Shubhada_appointment_booking",
  },
];

export type Experience = {
  role: string;
  subtitle?: string;
  period: string;
  description?: string;
  bullets?: string[];
  type: "dev" | "creative" | "leadership" | "business" | "education";
};

export const experiences: Experience[] = [
  {
    role: "In-House Developer",
    subtitle: "Shubhada Pharma, family-run multi-branch pharmacy",
    period: "2025 – Present",
    bullets: [
      "Built and run 16 internal apps and services for purchasing, billing, stock, leave, payments and CCTV.",
      "Built the pharmacy's billing desk (React, TypeScript) with keyboard and voice entry, live stock from both branches and bill printing, plus billing from prescription photos over WhatsApp; it handles 900+ bills on a working day, over 90% of all bills.",
      "Built a bill entry system that reads supplier bill photos with AI, matches products to the catalogue and saves them to the CRM through its API; it handled 980+ deliveries and 5,800+ line items in 17 days, at about 2.5 minutes per bill.",
      "Built a WhatsApp assistant that answers questions on sales, stock, rack locations, leave and payments, with role-based access for 37 people; it handled 1,600+ AI requests in six weeks.",
      "Built order automation (Python, FastAPI, Playwright) that collects reorder suggestions, matches products across distributors, weighs their schemes and fills each cart for approval; 4,000+ product orders placed for two branches since October.",
      "Built demand forecasts, reorder signals and pricing-error checks over 630,000+ rows of sales and purchase data.",
      "Cut bank reconciliation from 6 hours to 1 hour with AI-assisted transaction matching.",
      "Compared 5 LLMs on medicine matching and caught one confusing two look-alike brands.",
      "Built real-time payment alerts: an Android app reads bank SMS and shows incoming payments on shop PCs through Firebase and WebSockets.",
      "Built leave management, rack and bin planning and a CCTV clip finder that locates the video for a bill.",
    ],
    type: "dev",
  },
  {
    role: "Freelance Video Editor and Motion Designer",
    period: "2023 – 2024",
    description:
      "Edited short-form reels and motion graphics in After Effects and Premiere Pro, and ran a hands-on video-editing workshop for working professionals.",
    type: "creative",
  },
  {
    role: "Social Media Manager",
    subtitle: "Toastmasters International, VIT Vellore",
    period: "2023 – 2024",
    description: "Designed posters and Instagram content to promote club events.",
    type: "leadership",
  },
  {
    role: "Co-Founder",
    subtitle: "RedChilli Foods",
    period: "2020",
    description:
      "Ran a home-based burger delivery service in Sirsi during COVID, including its website, Instagram marketing, customer communication and operations.",
    type: "business",
  },
  {
    role: "B.Tech in Mechanical Engineering",
    subtitle: "Vellore Institute of Technology, Vellore",
    period: "2023 – 2027 (expected)",
    description: "CGPA 7/10",
    type: "education",
  },
];

export const roles = [
  "Full-Stack Developer",
  "Python",
  "TypeScript",
  "AI and Automation",
  "Internal tools",
];
