import { useEffect } from "react";
import { useLocation } from "react-router-dom";
export default function ScrollToTop() {
 const { pathname, hash } = useLocation();
 useEffect(() => {
  document.documentElement.style.scrollPaddingTop = "5rem";
  if (hash) { const target = document.getElementById(decodeURIComponent(hash.slice(1))); if (target) { target.scrollIntoView({ block: "start", behavior: "instant" }); return; } }
  window.scrollTo({ top: 0, left: 0, behavior: "instant" });
 }, [pathname, hash]);
 return null;
}
