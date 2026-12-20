import { useCallback, useEffect, useState } from "react";
import { Calculator } from "@/pages/Calculator";
import { Home } from "@/pages/Home";
import { PublicReport } from "@/pages/PublicReport";
import { Results } from "@/pages/Results";

type AppRoute =
  | { page: "home" }
  | { page: "calculator" }
  | { page: "results" }
  | { page: "public-report"; slug: string };

function parseRoute(pathname: string): AppRoute {
  if (pathname === "/calculator") return { page: "calculator" };
  if (pathname === "/results") return { page: "results" };
  const reportMatch = pathname.match(/^\/reports\/([A-Za-z0-9_-]{6,32})\/?$/);
  if (reportMatch?.[1]) {
    return { page: "public-report", slug: reportMatch[1] };
  }
  return { page: "home" };
}

function routeToPath(route: AppRoute): string {
  switch (route.page) {
    case "calculator":
      return "/calculator";
    case "results":
      return "/results";
    case "public-report":
      return `/reports/${route.slug}`;
    case "home":
      return "/";
  }
}

function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    parseRoute(window.location.pathname)
  );

  useEffect(() => {
    const handlePopState = () => {
      setRoute(parseRoute(window.location.pathname));
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const navigate = useCallback((path: string, sectionId?: string) => {
    const nextRoute = parseRoute(path);
    const basePath = routeToPath(nextRoute);
    const targetUrl = sectionId ? `${basePath}#${sectionId}` : basePath;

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

  if (route.page === "calculator") {
    return <Calculator onNavigate={navigate} />;
  }

  if (route.page === "results") {
    return <Results onNavigate={navigate} />;
  }

  if (route.page === "public-report") {
    return <PublicReport slug={route.slug} onNavigate={navigate} />;
  }

  return <Home onNavigate={navigate} />;
}

export default App;
