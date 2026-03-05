const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const path = require("path");
const User = require("../models/User");
const upload = require("../middleware/upload");
const { parseResumeFile } = require("../utils/resumeParser");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const unique = (items = []) => {
  const seen = new Set();
  return items
    .map((item) => String(item || "").trim())
    .filter(Boolean)
    .filter((item) => {
      const key = item.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
};

const parseSkills = (value) => {
  if (!value) return [];
  if (Array.isArray(value)) return unique(value);
  return unique(String(value).split(","));
};

const normalizeSocialLinks = (value, fallbacks = {}) => {
  const defaults = {
    linkedin: String(fallbacks.linkedin || "").trim(),
    github: String(fallbacks.github || "").trim(),
    portfolio: String(fallbacks.portfolio || "").trim(),
  };

  if (!value) return defaults;

  let links = value;
  if (typeof links === "string") {
    const trimmed = links.trim();
    if (!trimmed) return defaults;
    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      try {
        links = JSON.parse(trimmed);
      } catch {
        return defaults;
      }
    } else {
      return defaults;
    }
  }

  if (!links || typeof links !== "object" || Array.isArray(links)) {
    return defaults;
  }

  return {
    linkedin: String(links.linkedin || defaults.linkedin || "").trim(),
    github: String(links.github || defaults.github || "").trim(),
    portfolio: String(links.portfolio || defaults.portfolio || "").trim(),
  };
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

router.post(
  "/register",
  upload.fields([
    { name: "profileImage", maxCount: 1 },
    { name: "resume", maxCount: 1 },
  ]),
  async (req, res) => {
    try {
      const {
        name = "",
        email = "",
        password = "",
        bio = "",
        contact = "",
        linkedin = "",
        github = "",
        portfolio = "",
        socialLinks = {},
      } = req.body;

      if (!name.trim() || !email.trim() || !password.trim()) {
        return res.status(400).json({ message: "Name, email and password are required" });
      }

      if (!EMAIL_REGEX.test(email.trim())) {
        return res.status(400).json({ message: "Please enter a valid email" });
      }

      if (password.length < 6) {
        return res.status(400).json({ message: "Password must be at least 6 characters" });
      }

      const existing = await User.findOne({ email: email.trim().toLowerCase() });
      if (existing) {
        return res.status(400).json({ message: "Email already registered" });
      }

      const resumeFile = req.files?.resume?.[0];
      const parsed = resumeFile
        ? parseResumeFile(path.join(__dirname, "..", "uploads", resumeFile.filename))
        : { skills: [], education: [], projects: [], certifications: [] };

      const inputSkills = parseSkills(req.body.skills);
      const finalSkills = unique([...inputSkills, ...(parsed.skills || [])]);

      const hashedPassword = await bcrypt.hash(password, 10);

      const newUser = new User({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password: hashedPassword,
        bio: bio.trim(),
        contact: String(contact).trim(),
        linkedin: String(linkedin).trim(),
        github: String(github).trim(),
        socialLinks: normalizeSocialLinks(socialLinks, { linkedin, github, portfolio }),
        skills: finalSkills,
        education: parsed.education || [],
        projects: parsed.projects || [],
        certifications: normalizeCertifications(parsed.certifications || []),
        profileImage: req.files?.profileImage?.[0]?.filename || "",
        resume: resumeFile?.filename || "",
      });

      await newUser.save();

      const userSafe = await User.findById(newUser._id).select("-password");
      res.status(201).json({ message: "Registered successfully", user: userSafe });
    } catch (error) {
      if (error.code === 11000) {
        return res.status(400).json({ message: "Email already registered" });
      }
      return res.status(500).json({ message: error.message || "Server error" });
    }
  }
);

router.post("/login", async (req, res) => {
  try {
    const { email = "", password = "" } = req.body;

    if (!email.trim() || !password.trim()) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) return res.status(400).json({ message: "User not found" });

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(400).json({ message: "Wrong password" });

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });
    const userSafe = await User.findById(user._id).select("-password");

    res.json({ token, user: userSafe });
  } catch (error) {
    res.status(500).json({ message: "Login failed" });
  }
});

router.put("/change-password", async (req, res) => {
  try {
    const { userId, currentPassword, newPassword } = req.body;
    const normalizedUserId = String(userId || "").trim();

    if (!normalizedUserId || !currentPassword || !newPassword) {
      return res.status(400).json({ message: "All fields required" });
    }

    if (!mongoose.Types.ObjectId.isValid(normalizedUserId)) {
      return res.status(400).json({ message: "Invalid userId" });
    }

    const user = await User.findById(normalizedUserId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const valid = await bcrypt.compare(currentPassword, user.password);
    if (!valid) {
      return res.status(400).json({ message: "Current password incorrect" });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    res.json({ message: "Password updated successfully" });
  } catch (error) {
    console.error("PUT /api/auth/change-password error:", error);
    res.status(500).json({ message: "Failed to change password" });
  }
});

module.exports = router;
