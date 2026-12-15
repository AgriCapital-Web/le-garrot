import { Navigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";

export default function InscriptionMembre() {
  const { user } = useAuth();
  const params = new URLSearchParams(window.location.search);
  const reference = params.get("reference");
  const telephone = params.get("telephone");
  const query = new URLSearchParams();
  if (reference) query.set("reference", reference);
  if (telephone) query.set("telephone", telephone);
  const suffix = query.toString();
  return <Navigate to={user ? "/me" : "/login" + (suffix ? "?" + suffix : "")} replace />;
}
