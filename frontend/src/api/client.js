import axios from "axios";

export const api = axios.create({
  baseURL:
    import.meta.env.VITE_API_URL ||
    (import.meta.env.PROD ? "/api" : "http://localhost:5000/api"),
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  const row = document.cookie.split("; ").find((item) => item.startsWith("edmo_csrf="));
  if (row) {
    config.headers["X-CSRF-Token"] = decodeURIComponent(row.split("=")[1]);
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !String(error.config?.url || "").includes("/auth/login")) {
      window.dispatchEvent(new Event("edmo:unauthorized"));
    }
    return Promise.reject(error);
  },
);

export function errorMessage(error, fallback) {
  return error?.response?.data?.message || fallback;
}
