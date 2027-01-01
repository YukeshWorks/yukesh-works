import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import ErrorBoundary from "./components/ErrorBoundary";
import "./index.css";
import { movedDownload } from "./lib/downloads";

// An old link to a file that moved lands here: start the download and show the apps.
const moved = movedDownload(window.location.pathname);
if (moved) {
  window.history.replaceState(null, "", `${import.meta.env.BASE_URL}apps`);
  window.location.assign(moved);
}

createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
