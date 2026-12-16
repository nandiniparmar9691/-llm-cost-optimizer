import { useCallback, useEffect, useState } from "react";
import { Calculator } from "@/pages/Calculator";
import { Home } from "@/pages/Home";

type AppRoute = "/" | "/calculator";

function normalizeRoute(pathname: string): AppRoute {
  return pathname === "/calculator" ? "/calculator" : "/";
}

function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    normalizeRoute(window.location.pathname)
  );

  useEffect(() => {
    const handlePopState = () => {
      setRoute(normalizeRoute(window.location.pathname));
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const navigate = useCallback((path: string, sectionId?: string) => {
    const nextRoute = normalizeRoute(path);
    const targetUrl = sectionId ? `${nextRoute}#${sectionId}` : nextRoute;

    if (window.location.pathname + window.location.hash !== targetUrl) {
      window.history.pushState({}, "", targetUrl);
    }

    setRoute(nextRoute);

    if (sectionId) {
      window.setTimeout(() => {
        const element = document.getElementById(sectionId);
        element?.scrollIntoView({ behavior: "smooth" });
      }, 0);
    } else {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }, []);

  if (route === "/calculator") {
    return <Calculator onNavigate={navigate} />;
  }

  return <Home onNavigate={navigate} />;
}

export default App;
