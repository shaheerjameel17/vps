// Design system styles first, then the app's own.
import "@vps/ui/styles.css";
import "./app.css";

import { ApiProvider, createApi } from "@vps/api-client/react";
import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { signInAddress, startOver } from "./navigation";
import { createAppRouter } from "./router";
import { startTheme } from "./theme";

startTheme();

const api = createApi({
  onSignedOut: () => startOver(signInAddress(window.location)),
  onAccessEnded: () => startOver("/organizations?ended=true"),
});

const container = document.getElementById("root");
if (!container) throw new Error('index.html has no element with the id "root".');

createRoot(container).render(
  <StrictMode>
    <ApiProvider api={api}>
      <RouterProvider router={createAppRouter(api)} />
    </ApiProvider>
  </StrictMode>,
);
