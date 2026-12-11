import axios from "axios";
import { getToken, logout } from "./auth";

// one axios instance for the whole app
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "http://localhost:3000",
});

// attach the token to every request
api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = `JWT ${token}`; // must match fromAuthHeaderWithScheme('jwt') in jwt-config.js
  }
  return config;
});

// if the server says the token is not valid anymore, log out and go to the login page
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && getToken()) {
      logout();
      window.location.href = "/login";
    }
    return Promise.reject(error);
  },
);

export default api;
