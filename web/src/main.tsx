import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import "./shell.css";
import ClockPage from "./components/ClockPage";
import RecordPage from "./components/RecordPage";
import VerifyPage from "./components/VerifyPage";

// Hash rotalar: #/clock (varsayılan), #/record, #/verify. ?mock=1 (sayfa öncesi
// sorguda veya hash içinde) replay modunu açar; sayfalara prop olarak geçer.
function currentRoute(): string {
  const path = window.location.hash.replace(/^#/, "").split("?")[0];
  return path === "/record" || path === "/verify" ? path : "/clock";
}

function isMock(): boolean {
  return (
    new URLSearchParams(window.location.search).get("mock") === "1" ||
    window.location.hash.split("?")[1] !== undefined &&
      new URLSearchParams(window.location.hash.split("?")[1]).get("mock") === "1"
  );
}

function App() {
  const [route, setRoute] = useState(currentRoute);
  const [mock, setMock] = useState(isMock);

  useEffect(() => {
    const onChange = () => {
      setRoute(currentRoute());
      setMock(isMock());
    };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  if (route === "/record") return <RecordPage mock={mock} />;
  if (route === "/verify") return <VerifyPage mock={mock} />;
  return <ClockPage mock={mock} />;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
