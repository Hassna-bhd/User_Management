import { useEffect, useState, type ReactNode } from "react";
import { Link, Navigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import type { Profile } from "../types/profile";

interface ProtectedRouteProps {
  children: ReactNode;
  needAdmin?: boolean;
}

export default function ProtectedRoute({ children, needAdmin = false }: ProtectedRouteProps) {
  const [loading, setLoading] = useState<boolean>(true);
  const [allowed, setAllowed] = useState<boolean>(false);
  const [suspended, setSuspended] = useState<boolean>(false);
  useEffect(() => {
    const check = async (): Promise<void> => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }
      const { data: profile } = await supabase
        .from("Profiles")
        .select("role, status")
        .eq("id", user.id)
        .maybeSingle<Pick<Profile, "role" | "status">>();

      if (profile?.status === "SUSPENDED") {
        await supabase.auth.signOut();
        setSuspended(true);
        setLoading(false);
        return;
      }

      if (!needAdmin) {
        setAllowed(true);
        setLoading(false);
        return;
      }
      if (profile?.role === "ADMIN") {
        setAllowed(true);
      }
      setLoading(false);
    };
    check();
  }, [needAdmin]);
  if (loading) return <p className="text-center mt-15">Chargement...</p>;
  if (suspended) {
    return (
      <div className="page-center">
        <div className="card">
          <h1>Compte suspendu</h1>
          <p className="card-subtitle">
            Votre compte est SUSPENDED. Veuillez contacter l'administrateur.
          </p>
          <Link className="link" to="/login">Retour à la connexion</Link>
        </div>
      </div>
    );
  }
  if (!allowed) return <Navigate to="/login" replace />;
  return <>{children}</>;
}
