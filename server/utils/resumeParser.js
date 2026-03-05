const fs = require("fs");

const SECTION_LIMIT = 900;

const normalize = (value = "") =>
  value
    .replace(/\r/g, "\n")
    .replace(/\s+/g, " ")
    .replace(/[\u0000-\u001F]+/g, " ")
    .trim();

const unique = (items = []) => {
  const seen = new Set();
  return items.filter((item) => {
    const key = item.toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const splitItems = (value = "") =>
  value
    .split(/[,;|\n\u2022\-]/)
    .map((part) => normalize(part))
    .filter((part) => part.length > 1 && part.length < 80);

const captureSection = (text, sectionNames = []) => {
  if (!text) return "";
  const pattern = sectionNames.join("|");
  const boundary = "skills?|education|projects?|certifications?|experience|summary|profile|contact";
  const regex = new RegExp(
    `(?:${pattern})\\s*[:\\-]?\\s*([\\s\\S]{1,${SECTION_LIMIT}}?)(?=(?:${boundary})\\s*[:\\-]|$)`,
    "i"
  );
  const match = text.match(regex);
  return match ? normalize(match[1]) : "";
};

const captureLines = (text, sectionNames = []) => {
  const section = captureSection(text, sectionNames);
  if (!section) return [];

  return unique(
    section
      .replace(/\s{2,}/g, "\n")
      .split(/\n|\.|\u2022/)
      .map((line) => normalize(line))
      .filter((line) => line.length > 2 && line.length < 180)
  ).slice(0, 8);
};

const parseResumeContent = (rawText = "") => {
  const text = normalize(rawText);

  const parsedSkills = splitItems(captureSection(text, ["skills", "technical skills", "technologies"]));
  const education = captureLines(text, ["education", "academics", "qualification"]);
  const projectLines = captureLines(text, ["projects", "project work", "personal projects"]);
  const certifications = captureLines(text, ["certifications", "certificates", "licenses"]);

  const projects = projectLines.map((title) => ({ title, description: "", link: "" }));

  return {
    skills: unique(parsedSkills).slice(0, 20),
    education,
    projects,
    certifications,
  };
};

const parseResumeFile = (resumePath) => {
  try {
    const buffer = fs.readFileSync(resumePath);
    const rawText = buffer.toString("latin1");
    return parseResumeContent(rawText);
  } catch (error) {
    return { skills: [], education: [], projects: [], certifications: [] };
  }
};

module.exports = { parseResumeFile };
