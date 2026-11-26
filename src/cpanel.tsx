import { createRoot } from "react-dom/client";
import { App } from "./routes/index";
import { AccountGate } from "./components/account-gate";
import { InstallApp } from "./components/install-app";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <>
    <InstallApp />
    <AccountGate>
      <App />
    </AccountGate>
  </>,
);
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  const register = () => {
    void navigator.serviceWorker
      .register("/sw.js", { updateViaCache: "none" })
      .catch(() => console.error("Não foi possível registrar o service worker."));
  };
  if (document.readyState === "complete") register();
  else window.addEventListener("load", register, { once: true });
}
