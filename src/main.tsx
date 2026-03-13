import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { ErrorBoundary } from "./ErrorBoundary";
import App from "./App";
import "./index.css";

function showError(root: HTMLElement, err: unknown) {
  const msg = err instanceof Error ? err.message : String(err);
  root.innerHTML =
    '<div style="padding:24px;font-family:sans-serif;max-width:600px"><h1 style="color:#b91c1c">App failed to start</h1><pre style="background:#fef2f2;padding:12px;overflow:auto">' +
    msg +
    "</pre><p>Check the browser Console (F12) for more.</p></div>";
}

const root = document.getElementById("root");
if (!root) {
  document.body.innerHTML = "<p>Root element #root not found. Check index.html.</p>";
} else {
  try {
    ReactDOM.createRoot(root).render(
      <React.StrictMode>
        <ErrorBoundary>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </ErrorBoundary>
      </React.StrictMode>
    );
  } catch (err) {
    showError(root, err);
  }
}
