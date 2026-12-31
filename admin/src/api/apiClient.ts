import axios from "axios";

// Read base URL from environment variables
const baseURL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8080/api";

export const apiClient = axios.create({
  baseURL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Use local storage to keep the admin token
export const getToken = (): string | null => localStorage.getItem("adminToken");
export const setToken = (token: string) => localStorage.setItem("adminToken", token);
export const removeToken = () => localStorage.removeItem("adminToken");

// Request interceptor to attach token
apiClient.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});
