import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { reportClientError } from "./api";
import { AuthProvider } from "./auth";
import "./index.css";

window.addEventListener("error", (e) => {
  reportClientError({
    path: window.location.pathname,
    message: e.message || "Frontend xatosi",
    details: `${e.filename ?? ""}:${e.lineno ?? 0}`,
  });
});

window.addEventListener("unhandledrejection", (e) => {
  const msg = e.reason instanceof Error ? e.reason.message : String(e.reason ?? "Unhandled promise rejection");
  reportClientError({
    path: window.location.pathname,
    message: msg,
  });
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
