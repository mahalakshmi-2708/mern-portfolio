const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();
const User = require("../models/User");
const upload = require("../middleware/upload");

const normalizeSkills = (value) => {
  if (value === undefined || value === null) return [];
  const list = Array.isArray(value) ? value : String(value).split(",");
  const seen = new Set();

  return list
    .map((item) => String(item || "").trim())
    .filter(Boolean)
    .filter((item) => {
      const key = item.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
};

const normalizeProjects = (projects) => {
  if (projects === undefined || projects === null) return [];

  if (Array.isArray(projects)) {
    return projects
      .map((project) => ({
        title: String(project?.title || "").trim(),
        description: String(project?.description || "").trim(),
        link: String(project?.link || "").trim(),
      }))
      .filter((project) => project.title || project.description || project.link);
  }

  return String(projects)
    .split("\n")
    .map((line) => String(line || "").trim())
    .filter(Boolean)
    .map((title) => ({ title, description: "", link: "" }));
};

const normalizeCertifications = (value) => {
  if (value === undefined || value === null) return [];

  const list = Array.isArray(value) ? value : [value];
  return list
    .map((item) => {
      if (item && typeof item === "object" && !Array.isArray(item)) {
        return {
          title: String(item.title || "").trim(),
          issuer: String(item.issuer || "").trim(),
          date: String(item.date || "").trim(),
        };
      }

      const text = String(item || "").trim();
      if (!text) return { title: "", issuer: "", date: "" };
      const parts = text.split("|").map((part) => part.trim()).filter(Boolean);

      return {
        title: parts[0] || text,
        issuer: parts[1] || "",
        date: parts[2] || "",
      };
    })
    .filter((item) => item.title || item.issuer || item.date);
};

const normalizeSocialLinks = (value, fallbacks = {}) => {
  const base = {
    linkedin: String(fallbacks.linkedin || "").trim(),
    github: String(fallbacks.github || "").trim(),
    portfolio: String(fallbacks.portfolio || "").trim(),
  };

  if (value === undefined || value === null) return base;

  let links = value;
  if (typeof links === "string") {
    const trimmed = links.trim();
    if (!trimmed) return base;
    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      try {
        links = JSON.parse(trimmed);
      } catch {
        return base;
      }
    } else {
      return base;
    }
  }

  if (!links || typeof links !== "object" || Array.isArray(links)) return base;

  return {
    linkedin: String(links.linkedin || base.linkedin || "").trim(),
    github: String(links.github || base.github || "").trim(),
    portfolio: String(links.portfolio || base.portfolio || "").trim(),
  };
};

const validateUpdateBody = (body) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "Request body must be a JSON object";
  }

  if (body.name !== undefined && typeof body.name !== "string") {
    return "name must be a string";
  }

  if (body.name !== undefined && String(body.name).trim().length < 3) {
    return "name must be at least 3 characters";
  }

  if (body.bio !== undefined && typeof body.bio !== "string") {
    return "bio must be a string";
  }

  if (body.contact !== undefined && typeof body.contact !== "string") {
    return "contact must be a string";
  }

  if (body.linkedin !== undefined && typeof body.linkedin !== "string") {
    return "linkedin must be a string";
  }

  if (body.github !== undefined && typeof body.github !== "string") {
    return "github must be a string";
  }

  if (body.portfolio !== undefined && typeof body.portfolio !== "string") {
    return "portfolio must be a string";
  }

  if (
    body.socialLinks !== undefined &&
    (typeof body.socialLinks !== "object" || Array.isArray(body.socialLinks) || body.socialLinks === null)
  ) {
    return "socialLinks must be an object";
  }

  if (body.socialLinks && typeof body.socialLinks === "object") {
    const { linkedin, github, portfolio } = body.socialLinks;
    if (linkedin !== undefined && typeof linkedin !== "string") {
      return "socialLinks.linkedin must be a string";
    }
    if (github !== undefined && typeof github !== "string") {
      return "socialLinks.github must be a string";
    }
    if (portfolio !== undefined && typeof portfolio !== "string") {
      return "socialLinks.portfolio must be a string";
    }
  }

  if (
    body.skills !== undefined &&
    !(Array.isArray(body.skills) || typeof body.skills === "string")
  ) {
    return "skills must be an array of strings or a comma separated string";
  }

  if (Array.isArray(body.skills)) {
    const invalidSkill = body.skills.some((skill) => typeof skill !== "string");
    if (invalidSkill) return "skills must contain only strings";
  }

  if (body.projects !== undefined && !Array.isArray(body.projects)) {
    return "projects must be an array";
  }

  if (Array.isArray(body.projects)) {
    const invalidProject = body.projects.some((project) => {
      if (!project || typeof project !== "object" || Array.isArray(project)) {
        return true;
      }
      if (project.title !== undefined && typeof project.title !== "string") {
        return true;
      }
      if (project.description !== undefined && typeof project.description !== "string") {
        return true;
      }
      if (project.link !== undefined && typeof project.link !== "string") {
        return true;
      }
      return false;
    });

    if (invalidProject) {
      return "each project must be an object with string fields: title, description, link";
    }
  }

  if (body.certifications !== undefined && !Array.isArray(body.certifications)) {
    return "certifications must be an array";
  }

  if (Array.isArray(body.certifications)) {
    const invalidCertification = body.certifications.some((item) => {
      if (typeof item === "string") return false;
      if (!item || typeof item !== "object" || Array.isArray(item)) return true;
      if (item.title !== undefined && typeof item.title !== "string") return true;
      if (item.issuer !== undefined && typeof item.issuer !== "string") return true;
      if (item.date !== undefined && typeof item.date !== "string") return true;
      return false;
    });

    if (invalidCertification) {
      return "each certification must be a string or an object with title, issuer, and date";
    }
  }

  return null;
};

router.get("/:id", async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select("-password");
    if (!user) return res.status(404).json({ message: "User not found" });
    return res.json(user);
  } catch {
    return res.status(404).json({ message: "User not found" });
  }
});

router.put("/:id/profile-image", upload.single("profileImage"), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid user id" });
    }

    if (!req.file?.filename) {
      return res.status(400).json({ message: "Profile image is required" });
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: { profileImage: req.file.filename } },
      { returnDocument: "after", runValidators: true }
    ).select("-password");

    if (!user) return res.status(404).json({ message: "User not found" });
    return res.json(user);
  } catch (error) {
    console.error("PUT /api/users/:id/profile-image error:", error);
    return res.status(500).json({ message: "Failed to update profile image" });
  }
});

router.put("/:id", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid user id" });
    }

    const parsedBody = { ...req.body };

    if (typeof parsedBody.skills === "string") {
      const trimmed = parsedBody.skills.trim();
      if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
        try {
          parsedBody.skills = JSON.parse(trimmed);
        } catch {
          return res.status(400).json({ message: "Invalid skills format" });
        }
      }
    }

    if (typeof parsedBody.projects === "string") {
      const trimmed = parsedBody.projects.trim();
      if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
        try {
          parsedBody.projects = JSON.parse(trimmed);
        } catch {
          return res.status(400).json({ message: "Invalid projects format" });
        }
      }
    }

    if (typeof parsedBody.socialLinks === "string") {
      const trimmed = parsedBody.socialLinks.trim();
      if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
        try {
          parsedBody.socialLinks = JSON.parse(trimmed);
        } catch {
          return res.status(400).json({ message: "Invalid socialLinks format" });
        }
      }
    }

    if (typeof parsedBody.certifications === "string") {
      const trimmed = parsedBody.certifications.trim();
      if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
        try {
          parsedBody.certifications = JSON.parse(trimmed);
        } catch {
          return res.status(400).json({ message: "Invalid certifications format" });
        }
      } else {
        parsedBody.certifications = [trimmed];
      }
    }

    const validationError = validateUpdateBody(parsedBody);
    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    const { name, bio, contact, linkedin, github, portfolio, socialLinks, skills, projects, certifications } = parsedBody;

    const updatedData = {};

    if (name !== undefined) updatedData.name = String(name || "").trim();
    if (bio !== undefined) updatedData.bio = String(bio || "").trim();
    if (contact !== undefined) updatedData.contact = String(contact || "").trim();
    if (linkedin !== undefined) updatedData.linkedin = String(linkedin || "").trim();
    if (github !== undefined) updatedData.github = String(github || "").trim();

    if (socialLinks !== undefined || linkedin !== undefined || github !== undefined || portfolio !== undefined) {
      updatedData.socialLinks = normalizeSocialLinks(socialLinks, {
        linkedin,
        github,
        portfolio,
      });

      if (updatedData.socialLinks.linkedin && linkedin === undefined) {
        updatedData.linkedin = updatedData.socialLinks.linkedin;
      }
      if (updatedData.socialLinks.github && github === undefined) {
        updatedData.github = updatedData.socialLinks.github;
      }
    }

    if (skills !== undefined) updatedData.skills = normalizeSkills(skills);
    if (projects !== undefined) updatedData.projects = normalizeProjects(projects);
    if (certifications !== undefined) updatedData.certifications = normalizeCertifications(certifications);

    if (!Object.keys(updatedData).length) {
      return res.status(400).json({ message: "No valid fields to update" });
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: updatedData },
      {
        returnDocument: "after",
        runValidators: true,
      }
    ).select("-password");

    if (!user) return res.status(404).json({ message: "User not found" });

    return res.json(user);
  } catch (error) {
    if (error?.name === "ValidationError" || error?.name === "CastError") {
      return res.status(400).json({
        message: "Invalid update payload",
        error: error.message,
      });
    }

    console.error("PUT /api/users/:id error:", error);
    return res.status(500).json({
      message: "Update failed",
      error: error.message,
    });
  }
});

module.exports = router;
