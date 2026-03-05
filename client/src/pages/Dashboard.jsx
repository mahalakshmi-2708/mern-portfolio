import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTypewriter, Cursor } from "react-simple-typewriter";
import { FaPhone, FaEnvelope, FaLinkedin, FaGithub, FaGlobe, FaDownload } from "react-icons/fa";
import Footer from "../components/Footer";
import { changePassword, getUserProfile, updateProfile, updateProfileImage } from "../utils/api";
import "./Dashboard.css";

const getImageUrl = (filename) =>
  filename
    ? `http://localhost:5000/uploads/${filename}`
    : "https://cdn-icons-png.flaticon.com/512/3135/3135715.png";

const normalizeUrl = (value = "") => {
  const text = String(value || "").trim();
  if (!text) return "";
  if (text.startsWith("http://") || text.startsWith("https://")) return text;
  return `https://${text}`;
};

const getNormalizedSocialLinks = (data = {}) => {
  const objectLinks =
    data?.socialLinks && typeof data.socialLinks === "object" && !Array.isArray(data.socialLinks)
      ? data.socialLinks
      : {};

  const arrayLinks = Array.isArray(data?.socialLinks) ? data.socialLinks : [];
  const pickFromArray = (platform) =>
    arrayLinks.find((item) => String(item?.platform || "").toLowerCase() === platform)?.url || "";

  return {
    linkedin: String(
      objectLinks.linkedin || data.linkedin || pickFromArray("linkedin") || ""
    ).trim(),
    github: String(
      objectLinks.github || data.github || pickFromArray("github") || ""
    ).trim(),
    portfolio: String(
      objectLinks.portfolio || data.portfolio || pickFromArray("portfolio") || pickFromArray("website") || ""
    ).trim(),
  };
};

const emptyProject = { title: "", description: "", link: "" };
const emptyCertification = { title: "", issuer: "", date: "" };
const SKILL_FALLBACK = [92, 86, 78, 72, 66, 60];

const normalizeCertificationList = (value) => {
  const list = Array.isArray(value) ? value : [];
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
      if (!text) return { ...emptyCertification };
      const parts = text.split("|").map((part) => part.trim()).filter(Boolean);
      return {
        title: parts[0] || "",
        issuer: parts[1] || "",
        date: parts[2] || "",
      };
    })
    .filter((item) => item.title || item.issuer || item.date);
};

export default function Dashboard() {
  const navigate = useNavigate();
  const savedUser = JSON.parse(localStorage.getItem("user") || "null");

  const [active, setActive] = useState("home");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [aboutEdit, setAboutEdit] = useState(false);
  const [projectEdit, setProjectEdit] = useState(false);
  const [contactEdit, setContactEdit] = useState(false);
  const [animateSkillBars, setAnimateSkillBars] = useState(false);
  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmNewPassword: "",
  });
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const [profileImageFile, setProfileImageFile] = useState(null);
  const [profileImageSaving, setProfileImageSaving] = useState(false);
  const [profileImageStatus, setProfileImageStatus] = useState("");

  const [editData, setEditData] = useState({
    name: "",
    bio: "",
    contact: "",
    socialLinks: {
      linkedin: "",
      github: "",
      portfolio: "",
    },
    skills: "",
    projects: [],
    certifications: [],
  });

  useEffect(() => {
    if (!savedUser?._id) {
      navigate("/");
      return;
    }

    const loadProfile = async () => {
      try {
        setLoading(true);
        setError("");
        const data = await getUserProfile(savedUser._id);
        const normalizedSocialLinks = getNormalizedSocialLinks(data);

        setProfile({ ...data, socialLinks: normalizedSocialLinks });
        setEditData({
          name: data.name || "",
          bio: data.bio || "",
          contact: data.contact || "",
          socialLinks: normalizedSocialLinks,
          skills: (data.skills || []).join(", "),
          projects: (data.projects || []).length ? data.projects : [{ ...emptyProject }],
          certifications: normalizeCertificationList(data.certifications || []),
        });
      } catch (err) {
        setError(err.response?.data?.message || "Failed to load profile");
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, [navigate, savedUser?._id]);

  const roles = useMemo(() => {
    const fromSkills = (profile?.skills || []).slice(0, 4);
    return fromSkills.length ? fromSkills : ["MERN Developer", "Frontend Developer", "Backend Developer"];
  }, [profile?.skills]);

  const [typedText] = useTypewriter({
    words: roles,
    loop: true,
    typeSpeed: 80,
    deleteSpeed: 45,
    delaySpeed: 1400,
  });

  useEffect(() => {
    if (active !== "about") {
      setAnimateSkillBars(false);
      return;
    }
    const timer = setTimeout(() => setAnimateSkillBars(true), 120);
    return () => clearTimeout(timer);
  }, [active]);

  const skillProgress = useMemo(() => {
    const sourceSkills = Array.isArray(profile?.skills) ? profile.skills : [];
    return sourceSkills.map((rawSkill, index) => {
      const text = String(rawSkill || "").trim();
      if (!text) return null;

      const percentMatch = text.match(/(\d{1,3})\s*%/);
      const percent = percentMatch
        ? Math.max(1, Math.min(100, Number(percentMatch[1])))
        : SKILL_FALLBACK[index % SKILL_FALLBACK.length];
      const name = text.replace(/\(?\s*\d{1,3}\s*%?\s*\)?/g, "").trim() || text;

      return { name, percent };
    }).filter(Boolean);
  }, [profile?.skills]);

  const timelineItems = useMemo(() => {
    const education = Array.isArray(profile?.education) ? profile.education : [];
    const achievementsSource = Array.isArray(profile?.experience) && profile.experience.length
      ? profile.experience
      : (Array.isArray(profile?.projects) ? profile.projects.map((project) => project?.title).filter(Boolean) : []);

    const parseTimelineText = (text, fallbackYear) => {
      const normalized = String(text || "").trim();
      if (!normalized) return null;

      const yearMatch = normalized.match(/\b(19|20)\d{2}\b/);
      const year = yearMatch ? yearMatch[0] : String(fallbackYear);
      const cleaned = yearMatch ? normalized.replace(yearMatch[0], "").replace(/^[\s\-:|]+/, "").trim() : normalized;
      return { year, detail: cleaned || normalized };
    };

    const yearBase = new Date().getFullYear();
    const educationItems = education
      .map((item, index) => parseTimelineText(item, yearBase - (education.length - index)))
      .filter(Boolean)
      .map((item) => ({ ...item, type: "Education" }));

    const achievementItems = achievementsSource
      .map((item, index) => parseTimelineText(item, yearBase - (achievementsSource.length - index)))
      .filter(Boolean)
      .map((item) => ({ ...item, type: "Achievement" }));

    return [...educationItems, ...achievementItems];
  }, [profile?.education, profile?.experience, profile?.projects]);

  const certificationCards = useMemo(() => {
    return normalizeCertificationList(profile?.certifications || []);
  }, [profile?.certifications]);

  const resetEditState = () => {
    if (!profile) return;
    setEditData({
      name: profile.name || "",
      bio: profile.bio || "",
      contact: profile.contact || "",
      socialLinks: {
        linkedin: profile?.socialLinks?.linkedin || "",
        github: profile?.socialLinks?.github || "",
        portfolio: profile?.socialLinks?.portfolio || "",
      },
      skills: (profile.skills || []).join(", "),
      projects: (profile.projects || []).length ? profile.projects : [{ ...emptyProject }],
      certifications: normalizeCertificationList(profile.certifications || []),
    });
    setAboutEdit(false);
    setProjectEdit(false);
    setContactEdit(false);
  };

  const handleSave = async () => {
    if (!savedUser?._id) return;
    const trimmedName = String(editData.name || "").trim();
    if (trimmedName.length < 3) {
      setError("Name must be at least 3 characters");
      setSuccessMessage("");
      return;
    }

    const payload = {
      name: trimmedName,
      bio: editData.bio,
      contact: editData.contact,
      linkedin: String(editData.socialLinks.linkedin || "").trim(),
      github: String(editData.socialLinks.github || "").trim(),
      portfolio: String(editData.socialLinks.portfolio || "").trim(),
      socialLinks: {
        linkedin: String(editData.socialLinks.linkedin || "").trim(),
        github: String(editData.socialLinks.github || "").trim(),
        portfolio: String(editData.socialLinks.portfolio || "").trim(),
      },
      skills: editData.skills
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
      projects: (editData.projects || [])
        .map((project) => ({
          title: String(project.title || "").trim(),
          description: String(project.description || "").trim(),
          link: String(project.link || "").trim(),
        }))
        .filter((project) => project.title || project.description || project.link),
      certifications: (editData.certifications || [])
        .map((item) => ({
          title: String(item.title || "").trim(),
          issuer: String(item.issuer || "").trim(),
          date: String(item.date || "").trim(),
        }))
        .filter((item) => item.title || item.issuer || item.date),
    };

    try {
      setSaving(true);
      setError("");
      const updated = await updateProfile(savedUser._id, payload);
      const normalizedSocialLinks = getNormalizedSocialLinks({
        ...updated,
        socialLinks:
          updated?.socialLinks && typeof updated.socialLinks === "object"
            ? updated.socialLinks
            : payload.socialLinks,
        linkedin: updated?.linkedin ?? payload.linkedin,
        github: updated?.github ?? payload.github,
        portfolio: updated?.portfolio ?? payload.portfolio,
      });

      const mergedUpdated = { ...updated, socialLinks: normalizedSocialLinks };
      setProfile(mergedUpdated);
      setSuccessMessage("Profile updated successfully");
      setAboutEdit(false);
      setProjectEdit(false);
      setContactEdit(false);
      localStorage.setItem("user", JSON.stringify({ ...savedUser, ...mergedUpdated }));
      window.dispatchEvent(new Event("storage"));
    } catch (err) {
      setError(err.response?.data?.message || "Update failed");
      setSuccessMessage("");
    } finally {
      setSaving(false);
    }
  };

  const updateProject = (index, key, value) => {
    setEditData((prev) => {
      const nextProjects = [...prev.projects];
      nextProjects[index] = { ...nextProjects[index], [key]: value };
      return { ...prev, projects: nextProjects };
    });
  };

  const addProject = () => {
    setEditData((prev) => ({
      ...prev,
      projects: [...prev.projects, { ...emptyProject }],
    }));
  };

  const removeProject = (index) => {
    setEditData((prev) => ({
      ...prev,
      projects: prev.projects.filter((_, i) => i !== index),
    }));
  };

  const updateCertification = (index, key, value) => {
    setEditData((prev) => {
      const next = [...prev.certifications];
      next[index] = { ...next[index], [key]: value };
      return { ...prev, certifications: next };
    });
  };

  const addCertification = () => {
    setEditData((prev) => ({
      ...prev,
      certifications: [...prev.certifications, { ...emptyCertification }],
    }));
  };

  const removeCertification = (index) => {
    setEditData((prev) => ({
      ...prev,
      certifications: prev.certifications.filter((_, i) => i !== index),
    }));
  };

  const handleChangePassword = async () => {
    setPasswordError("");
    setPasswordSuccess("");
    const currentUserId = String(savedUser?._id || savedUser?.id || profile?._id || "").trim();

    if (!currentUserId) {
      setPasswordError("User session not found");
      return;
    }

    if (!passwordData.currentPassword.trim()) {
      setPasswordError("Current password is required");
      return;
    }

    if (passwordData.newPassword.length < 6) {
      setPasswordError("New password must be at least 6 characters");
      return;
    }

    if (passwordData.newPassword !== passwordData.confirmNewPassword) {
      setPasswordError("Confirm password must match new password");
      return;
    }

    try {
      setPasswordSaving(true);
      const response = await changePassword({
        userId: currentUserId,
        currentPassword: passwordData.currentPassword.trim(),
        newPassword: passwordData.newPassword.trim(),
      });
      setPasswordSuccess(response?.message || "Password changed successfully");
      setPasswordData({
        currentPassword: "",
        newPassword: "",
        confirmNewPassword: "",
      });
    } catch (err) {
      const apiMessage = err.response?.data?.message;
      const fallback = err.response ? "Failed to change password" : "Unable to reach server";
      setPasswordError(apiMessage || fallback);
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleProfileImageUpload = async () => {
    const currentUserId = String(savedUser?._id || savedUser?.id || profile?._id || "").trim();
    if (!currentUserId) {
      setProfileImageStatus("User session not found");
      return;
    }
    if (!profileImageFile) {
      setProfileImageStatus("Please choose a profile image");
      return;
    }

    try {
      setProfileImageSaving(true);
      setProfileImageStatus("");
      const updated = await updateProfileImage(currentUserId, profileImageFile);
      const mergedUpdated = {
        ...profile,
        ...updated,
        socialLinks: getNormalizedSocialLinks({ ...profile, ...updated }),
      };
      setProfile(mergedUpdated);
      localStorage.setItem("user", JSON.stringify({ ...savedUser, ...mergedUpdated }));
      setProfileImageFile(null);
      setProfileImageStatus("Profile photo updated successfully");
    } catch (err) {
      setProfileImageStatus(err.response?.data?.message || "Failed to update profile image");
    } finally {
      setProfileImageSaving(false);
    }
  };

  const closeSidebar = () => setSidebarOpen(false);

  if (loading) return <div className="loading-screen">Loading dashboard...</div>;

  if (!profile) {
    return (
      <div className="loading-screen">
        <p>{error || "Profile not found"}</p>
      </div>
    );
  }

  const social = getNormalizedSocialLinks(profile);
  const menuItems = [
    { key: "home", label: "Home" },
    { key: "about", label: "About" },
    { key: "projects", label: "Projects" },
    { key: "contact", label: "Contact" },
    { key: "password", label: "Change Password" },
  ];

  return (
    <div className="dash-wrap">
      <div className="mobile-top-controls">
        <button
          type="button"
          className={`hamburger-btn ${sidebarOpen ? "open" : ""}`}
          onClick={() => setSidebarOpen((prev) => !prev)}
          aria-label="Toggle sidebar menu"
        >
          <span />
          <span />
          <span />
        </button>
        <span className="mobile-controls-spacer" />
      </div>

      {sidebarOpen && (
        <button
          type="button"
          className="sidebar-backdrop"
          onClick={closeSidebar}
          aria-label="Close sidebar"
        />
      )}

      <aside className={`dash-sidebar glass ${sidebarOpen ? "open" : ""}`}>
        <button type="button" className="sidebar-close-btn" onClick={closeSidebar}>
          Close
        </button>
        <img
          src={getImageUrl(profile.profileImage)}
          alt="Profile"
          className="sidebar-avatar"
          onError={(e) => {
            e.currentTarget.src = "https://cdn-icons-png.flaticon.com/512/3135/3135715.png";
          }}
        />
        <h3>{profile.name || savedUser?.name}</h3>
        <nav>
          {menuItems.map((item) => (
            <button
              key={item.key}
              className={`menu-btn ${active === item.key ? "active" : ""}`}
              onClick={() => {
                setActive(item.key);
                setAboutEdit(false);
                setProjectEdit(false);
                setContactEdit(false);
                closeSidebar();
              }}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <button
          className="logout-btn"
          onClick={() => {
            localStorage.removeItem("token");
            localStorage.removeItem("user");
            closeSidebar();
            navigate("/");
          }}
        >
          Logout
        </button>
      </aside>

      <main className="dash-content">
        {error && <p className="status-msg error">{error}</p>}
        {successMessage && <p className="status-msg success">{successMessage}</p>}

        {active === "home" && (
          <section className="glass section home-grid">
            <div>
              <p className="section-kicker">Welcome😄..</p>
              <h1>Hello, {profile.name}</h1>
              <h3>
                {typedText}
                <Cursor cursorStyle="|" />
              </h3>
              <p>{profile.bio || "Add your bio in About section."}</p>

              <div className="social-links hero-contact-icons">
                {social.linkedin && (
                  <a href={normalizeUrl(social.linkedin)} target="_blank" rel="noreferrer" title="LinkedIn">
                    <span className="social-icon"><FaLinkedin /></span>
                  </a>
                )}
                {social.github && (
                  <a href={normalizeUrl(social.github)} target="_blank" rel="noreferrer" title="GitHub">
                    <span className="social-icon"><FaGithub /></span>
                  </a>
                )}
                {social.portfolio && (
                  <a href={normalizeUrl(social.portfolio)} target="_blank" rel="noreferrer" title="Portfolio">
                    <span className="social-icon"><FaGlobe /></span>
                  </a>
                )}
                {profile.email && (
                  <a href={`mailto:${profile.email}`} title="Email">
                    <span className="social-icon"><FaEnvelope /></span>
                  </a>
                )}
                {profile.contact && (
                  <a href={`tel:${profile.contact}`} title="Phone">
                    <span className="social-icon"><FaPhone /></span>
                  </a>
                )}
              </div>
              <div className="contact-links">
                {profile.email && (
                  <p>
                    <strong>Email:</strong>{" "}
                    <a className="inline-link" href={`mailto:${profile.email}`}>{profile.email}</a>
                  </p>
                )}
                {profile.contact && (
                  <p>
                    <strong>Phone:</strong>{" "}
                    <a className="inline-link" href={`tel:${profile.contact}`}>{profile.contact}</a>
                  </p>
                )}
                {social.linkedin && (
                  <p>
                    <strong>LinkedIn:</strong>{" "}
                    <a className="inline-link" href={normalizeUrl(social.linkedin)} target="_blank" rel="noreferrer">
                      {social.linkedin}
                    </a>
                  </p>
                )}
                {social.github && (
                  <p>
                    <strong>GitHub:</strong>{" "}
                    <a className="inline-link" href={normalizeUrl(social.github)} target="_blank" rel="noreferrer">
                      {social.github}
                    </a>
                  </p>
                )}
                {social.portfolio && (
                  <p>
                    <strong>Portfolio:</strong>{" "}
                    <a className="inline-link" href={normalizeUrl(social.portfolio)} target="_blank" rel="noreferrer">
                      {social.portfolio}
                    </a>
                  </p>
                )}
              </div>
            </div>
            <div className="home-image-wrap">
              <img
                src={getImageUrl(profile.profileImage)}
                alt="Profile"
                className="home-avatar"
                onError={(e) => {
                  e.currentTarget.src = "https://cdn-icons-png.flaticon.com/512/3135/3135715.png";
                }}
              />
            </div>
          </section>
        )}

        {active === "about" && (
          <section className="glass section">
            <div className="section-head">
              <h2>About</h2>
              {!aboutEdit ? (
                <button onClick={() => setAboutEdit(true)}>Edit</button>
              ) : (
                <div className="inline-actions">
                  <button className="ghost" onClick={resetEditState}>Cancel</button>
                  <button onClick={handleSave} disabled={saving}>{saving ? "Saving..." : "Save"}</button>
                </div>
              )}
            </div>

            {aboutEdit ? (
              <div className="form-grid">
                <section className="profile-block">
                  <h3 className="subsection-title">Change Profile Photo</h3>
                  <div className="profile-image-editor">
                    <img
                      src={getImageUrl(profile.profileImage)}
                      alt="Current profile"
                      className="profile-image-preview"
                      onError={(e) => {
                        e.currentTarget.src = "https://cdn-icons-png.flaticon.com/512/3135/3135715.png";
                      }}
                    />
                    <div className="profile-image-actions">
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => setProfileImageFile(e.target.files?.[0] || null)}
                      />
                      <button
                        type="button"
                        onClick={handleProfileImageUpload}
                        disabled={profileImageSaving}
                      >
                        {profileImageSaving ? "Uploading..." : "Update Photo"}
                      </button>
                    </div>
                  </div>
                  {profileImageStatus && (
                    <p className={`status-msg ${profileImageStatus.includes("successfully") ? "success" : "error"}`}>
                      {profileImageStatus}
                    </p>
                  )}
                </section>
                <input
                  value={editData.name}
                  onChange={(e) => setEditData((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="Name"
                />
                <textarea
                  rows="5"
                  value={editData.bio}
                  onChange={(e) => setEditData((prev) => ({ ...prev, bio: e.target.value }))}
                  placeholder="Bio"
                />
                <input
                  value={editData.contact}
                  onChange={(e) => setEditData((prev) => ({ ...prev, contact: e.target.value }))}
                  placeholder="Contact number"
                />
                <input
                  value={editData.skills}
                  onChange={(e) => setEditData((prev) => ({ ...prev, skills: e.target.value }))}
                  placeholder="Skills (comma separated)"
                />
                <input
                  value={editData.socialLinks.linkedin}
                  onChange={(e) =>
                    setEditData((prev) => ({
                      ...prev,
                      socialLinks: { ...prev.socialLinks, linkedin: e.target.value },
                    }))
                  }
                  placeholder="LinkedIn URL"
                />
                <input
                  value={editData.socialLinks.github}
                  onChange={(e) =>
                    setEditData((prev) => ({
                      ...prev,
                      socialLinks: { ...prev.socialLinks, github: e.target.value },
                    }))
                  }
                  placeholder="GitHub URL"
                />
                <input
                  value={editData.socialLinks.portfolio}
                  onChange={(e) =>
                    setEditData((prev) => ({
                      ...prev,
                      socialLinks: { ...prev.socialLinks, portfolio: e.target.value },
                    }))
                  }
                  placeholder="Portfolio/Website URL"
                />
                <div className="certifications-editor glass-lite">
                  <div className="certifications-head">
                    <h3>Certifications</h3>
                    <button type="button" onClick={addCertification}>Add Certification</button>
                  </div>
                  {editData.certifications.length ? (
                    <div className="certification-edit-list">
                      {editData.certifications.map((cert, index) => (
                        <div className="certification-edit-card" key={`cert-edit-${index}`}>
                          <input
                            value={cert.title}
                            onChange={(e) => updateCertification(index, "title", e.target.value)}
                            placeholder="Title"
                          />
                          <input
                            value={cert.issuer}
                            onChange={(e) => updateCertification(index, "issuer", e.target.value)}
                            placeholder="Issuer"
                          />
                          <input
                            value={cert.date}
                            onChange={(e) => updateCertification(index, "date", e.target.value)}
                            placeholder="Date"
                          />
                          <button
                            type="button"
                            className="ghost"
                            onClick={() => removeCertification(index)}
                          >
                            Delete
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="muted">No certifications added.</p>
                  )}
                </div>
              </div>
            ) : (
              <>
                <p><strong>Name:</strong> {profile.name || "Not added"}</p>
                <p>{profile.bio || "No bio available."}</p>
                <p><strong>Contact:</strong> {profile.contact || "Not added"}</p>
                <div className="skill-list">
                  {profile.skills?.length ? (
                    profile.skills.map((skill, index) => (
                      <span key={`${skill}-${index}`} className="skill-chip">{skill}</span>
                    ))
                  ) : (
                    <span className="muted">No skills added</span>
                  )}
                </div>

                <section className="profile-block">
                  <h3 className="subsection-title">Skills</h3>
                  {skillProgress.length ? (
                    <div className="skill-progress-list">
                      {skillProgress.map((item, index) => (
                        <div className="skill-progress-row" key={`${item.name}-${index}`}>
                          <div className="skill-progress-meta">
                            <span>{item.name}</span>
                            <span>{item.percent}%</span>
                          </div>
                          <div className="progress-track">
                            <span
                              className="progress-fill"
                              style={{ width: animateSkillBars ? `${item.percent}%` : "0%" }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="muted">No skills available for progress view.</p>
                  )}
                </section>

                <section className="profile-block">
                  <h3 className="subsection-title">Timeline</h3>
                  {timelineItems.length ? (
                    <div className="timeline-list">
                      {timelineItems.map((item, index) => (
                        <div className="timeline-item" key={`${item.type}-${item.year}-${index}`}>
                          <div className="timeline-year">{item.year}</div>
                          <div className="timeline-content">
                            <p className="timeline-type">{item.type}</p>
                            <p>{item.detail}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="muted">Add education or achievements to display timeline.</p>
                  )}
                </section>

                <section className="profile-block">
                  <h3 className="subsection-title">Certifications</h3>
                  {certificationCards.length ? (
                    <div className="cert-grid">
                      {certificationCards.map((cert, index) => (
                        <article className="cert-card" key={`${cert.title}-${index}`}>
                          <h4>{cert.title || "Certification"}</h4>
                          <p><strong>Issuer:</strong> {cert.issuer || "Not specified"}</p>
                          <p><strong>Date:</strong> {cert.date || "N/A"}</p>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <p className="muted">No certifications added.</p>
                  )}
                </section>
              </>
            )}

            {profile.resume && (
              <a
                className="resume-download-btn"
                href={getImageUrl(profile.resume)}
                target="_blank"
                rel="noreferrer"
                download={`${(profile.name || "resume").replace(/\s+/g, "_")}_resume.pdf`}
              >
                <FaDownload />
                Download Resume
              </a>
            )}
          </section>
        )}

        {active === "projects" && (
          <section className="glass section">
            <div className="section-head">
              <h2>Projects</h2>
              {!projectEdit ? (
                <button onClick={() => setProjectEdit(true)}>Edit Projects</button>
              ) : (
                <div className="inline-actions">
                  <button className="ghost" onClick={resetEditState}>Cancel</button>
                  <button onClick={handleSave} disabled={saving}>{saving ? "Saving..." : "Save"}</button>
                </div>
              )}
            </div>

            {projectEdit ? (
              <div className="project-edit-list">
                {editData.projects.map((project, index) => (
                  <div key={`project-${index}`} className="project-edit-card">
                    <input
                      placeholder="Title"
                      value={project.title}
                      onChange={(e) => updateProject(index, "title", e.target.value)}
                    />
                    <textarea
                      rows="3"
                      placeholder="Description"
                      value={project.description}
                      onChange={(e) => updateProject(index, "description", e.target.value)}
                    />
                    <input
                      placeholder="Visit link"
                      value={project.link}
                      onChange={(e) => updateProject(index, "link", e.target.value)}
                    />
                    <button className="ghost" onClick={() => removeProject(index)}>Remove</button>
                  </div>
                ))}
                <button onClick={addProject}>Add Project</button>
              </div>
            ) : (
              <div className="projects-grid">
                {profile.projects?.length ? (
                  profile.projects.map((project, index) => (
                    <article key={`project-view-${index}`} className="project-card">
                      <h3>{project.title || "Untitled"}</h3>
                      <p>{project.description || "No description"}</p>
                      {project.link ? (
                        <a href={project.link} target="_blank" rel="noreferrer">Visit</a>
                      ) : (
                        <span className="muted">No link</span>
                      )}
                    </article>
                  ))
                ) : (
                  <p className="muted">No projects added yet.</p>
                )}
              </div>
            )}
          </section>
        )}

        {active === "contact" && (
          <section className="glass section">
            <div className="section-head">
              <h2>Contact</h2>
              {!contactEdit ? (
                <button onClick={() => setContactEdit(true)}>Edit</button>
              ) : (
                <div className="inline-actions">
                  <button className="ghost" onClick={resetEditState}>Cancel</button>
                  <button onClick={handleSave} disabled={saving}>{saving ? "Saving..." : "Save"}</button>
                </div>
              )}
            </div>

            {contactEdit ? (
              <div className="form-grid">
                <input
                  value={editData.contact}
                  onChange={(e) => setEditData((prev) => ({ ...prev, contact: e.target.value }))}
                  placeholder="Contact number"
                />
                <input
                  value={editData.socialLinks.linkedin}
                  onChange={(e) =>
                    setEditData((prev) => ({
                      ...prev,
                      socialLinks: { ...prev.socialLinks, linkedin: e.target.value },
                    }))
                  }
                  placeholder="LinkedIn URL"
                />
                <input
                  value={editData.socialLinks.github}
                  onChange={(e) =>
                    setEditData((prev) => ({
                      ...prev,
                      socialLinks: { ...prev.socialLinks, github: e.target.value },
                    }))
                  }
                  placeholder="GitHub URL"
                />
                <input
                  value={editData.socialLinks.portfolio}
                  onChange={(e) =>
                    setEditData((prev) => ({
                      ...prev,
                      socialLinks: { ...prev.socialLinks, portfolio: e.target.value },
                    }))
                  }
                  placeholder="Portfolio/Website URL"
                />
              </div>
            ) : (
              <>
                <p>
                  <strong>Email:</strong>{" "}
                  {profile.email ? (
                    <a className="inline-link" href={`mailto:${profile.email}`}>{profile.email}</a>
                  ) : (
                    "Not added"
                  )}
                </p>
                <p>
                  <strong>Phone:</strong>{" "}
                  {profile.contact ? (
                    <a className="inline-link" href={`tel:${profile.contact}`}>{profile.contact}</a>
                  ) : (
                    "Not added"
                  )}
                </p>
                <p>
                  <strong>LinkedIn:</strong>{" "}
                  {social.linkedin ? (
                    <a className="inline-link" href={normalizeUrl(social.linkedin)} target="_blank" rel="noreferrer">
                      {social.linkedin}
                    </a>
                  ) : (
                    "Not added"
                  )}
                </p>
                <p>
                  <strong>GitHub:</strong>{" "}
                  {social.github ? (
                    <a className="inline-link" href={normalizeUrl(social.github)} target="_blank" rel="noreferrer">
                      {social.github}
                    </a>
                  ) : (
                    "Not added"
                  )}
                </p>
                <p>
                  <strong>Portfolio:</strong>{" "}
                  {social.portfolio ? (
                    <a className="inline-link" href={normalizeUrl(social.portfolio)} target="_blank" rel="noreferrer">
                      {social.portfolio}
                    </a>
                  ) : (
                    "Not added"
                  )}
                </p>

                <div className="social-links contact-links">
                  {profile.contact && (
                    <a href={`tel:${profile.contact}`}>
                      <span className="social-icon"><FaPhone /></span>
                      Phone
                    </a>
                  )}
                  {profile.email && (
                    <a href={`mailto:${profile.email}`}>
                      <span className="social-icon"><FaEnvelope /></span>
                      Email
                    </a>
                  )}
                  {social.linkedin && (
                    <a href={normalizeUrl(social.linkedin)} target="_blank" rel="noreferrer">
                      <span className="social-icon"><FaLinkedin /></span>
                      {social.linkedin}
                    </a>
                  )}
                  {social.github && (
                    <a href={normalizeUrl(social.github)} target="_blank" rel="noreferrer">
                      <span className="social-icon"><FaGithub /></span>
                      {social.github}
                    </a>
                  )}
                  {social.portfolio && (
                    <a href={normalizeUrl(social.portfolio)} target="_blank" rel="noreferrer">
                      <span className="social-icon"><FaGlobe /></span>
                      {social.portfolio}
                    </a>
                  )}
                </div>
              </>
            )}
          </section>
        )}

        {active === "password" && (
          <section className="glass section">
            <div className="section-head">
              <h2>Change Password</h2>
            </div>
            <div className="password-change-grid">
              <input
                type="password"
                value={passwordData.currentPassword}
                onChange={(e) =>
                  setPasswordData((prev) => ({ ...prev, currentPassword: e.target.value }))
                }
                placeholder="Current Password"
              />
              <input
                type="password"
                value={passwordData.newPassword}
                onChange={(e) =>
                  setPasswordData((prev) => ({ ...prev, newPassword: e.target.value }))
                }
                placeholder="New Password"
              />
              <input
                type="password"
                value={passwordData.confirmNewPassword}
                onChange={(e) =>
                  setPasswordData((prev) => ({ ...prev, confirmNewPassword: e.target.value }))
                }
                placeholder="Confirm New Password"
              />
              <button type="button" onClick={handleChangePassword} disabled={passwordSaving}>
                {passwordSaving ? "Updating..." : "Change Password"}
              </button>
            </div>
            {passwordError && <p className="status-msg error">{passwordError}</p>}
            {passwordSuccess && <p className="status-msg success">{passwordSuccess}</p>}
          </section>
        )}

        <Footer profile={profile} />
      </main>
    </div>
  );
}
