import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import Footer from "../components/Footer";
import { getUserProfile } from "../utils/api";

export default function Portfolio() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const data = await getUserProfile(id);
        setProfile(data);
      } catch (err) {
        console.error(err);
        navigate("/");
      }
    };
    loadProfile();
  }, [id, navigate]);

  if (!profile) return <h2 style={{ textAlign: "center" }}>Loading...</h2>;

  return (
    <div style={{ textAlign: "center", padding: 30 }}>
      {profile.profileImage && (
        <img
          src={`http://localhost:5000/uploads/${profile.profileImage}`}
          width="140"
          style={{ borderRadius: "50%", boxShadow: "0 0 25px rgba(78, 199, 255, 0.45)" }}
          alt="profile"
        />
      )}
      <h1>{profile.name}</h1>

      <p>{profile.skills?.join(" | ")}</p>
      {profile.contact && <p>Contact: {profile.contact}</p>}
      {profile.resume && (
        <a href={`http://localhost:5000/uploads/${profile.resume}`} target="_blank" rel="noreferrer">
          Download Resume
        </a>
      )}
      <h3>Projects</h3>
      {profile.projects?.map((project, index) => (
        <div key={index}>
          <h4>{project.title}</h4>
          <p>{project.description}</p>
          <a href={project.link} target="_blank" rel="noreferrer">
            View
          </a>
        </div>
      ))}
      <button onClick={() => navigate("/")}>Go Home</button>
      <div style={{ marginTop: 24 }}>
        <Footer profile={profile} />
      </div>
    </div>
  );
}
