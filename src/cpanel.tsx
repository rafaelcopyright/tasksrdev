import { createRoot } from "react-dom/client";
import { App } from "./routes/index";
import { AccountGate } from "./components/account-gate";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <AccountGate>
    <App />
  </AccountGate>,
);
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("/sw.js");
  });
}
