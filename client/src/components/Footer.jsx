import { FaLinkedinIn, FaGithub, FaEnvelope } from "react-icons/fa";
import "./Footer.css";

const normalizeUrl = (value = "") => {
  const text = String(value || "").trim();
  if (!text) return "";
  if (text.startsWith("http://") || text.startsWith("https://")) return text;
  return `https://${text}`;
};

export default function Footer({ profile = {} }) {
  const name = profile?.name || "Your Name";
  const linkedin = profile?.socialLinks?.linkedin || profile?.linkedin || "";
  const github = profile?.socialLinks?.github || profile?.github || "";
  const email = profile?.email || "";

  return (
    <footer className="app-footer">
      <p className="footer-copy">{"\u00A9"} 2026 {name}</p>

      <div className="footer-socials" aria-label="Footer social links">
        {linkedin && (
          <a
            href={normalizeUrl(linkedin)}
            target="_blank"
            rel="noreferrer"
            aria-label="LinkedIn"
            title="LinkedIn"
          >
            <FaLinkedinIn />
          </a>
        )}

        {github && (
          <a
            href={normalizeUrl(github)}
            target="_blank"
            rel="noreferrer"
            aria-label="GitHub"
            title="GitHub"
          >
            <FaGithub />
          </a>
        )}

        {email && (
          <a href={`mailto:${email}`} aria-label="Email" title="Email">
            <FaEnvelope />
          </a>
        )}
      </div>

      <p className="footer-tech">Built with MERN Stack</p>
    </footer>
  );
}
