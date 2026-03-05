import axios from "axios";

const API = axios.create({
  baseURL: "http://localhost:5000/api",
});

API.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

API.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.href = "/";
    }
    return Promise.reject(err);
  }
);

export const registerUser = async (formData) => {
  const res = await API.post("/auth/register", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data;
};

export const loginUser = async (data) => {
  const res = await API.post("/auth/login", data);
  return res.data;
};

export const getUserProfile = async (id) => {
  const res = await API.get(`/users/${id}`);
  return res.data;
};

export const updateProfile = async (id, payload) => {
  const res = await API.put(`/users/${id}`, payload);
  return res.data;
};

export const updateProfileImage = async (id, file) => {
  const formData = new FormData();
  formData.append("profileImage", file);
  const res = await API.put(`/users/${id}/profile-image`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data;
};

export const changePassword = async (payload) => {
  const res = await API.put("/auth/change-password", payload);
  return res.data;
};
