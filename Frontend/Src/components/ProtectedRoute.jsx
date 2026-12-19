import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

export default function ProtectedRoute({ children, needAdmin = false }) {
  const [loading, setLoading] = useState(true);
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    const check = async () => {
      
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        setLoading(false);
        return;
      }

      
      if (!needAdmin) {
        setAllowed(true);
        setLoading(false);
        return;
      }

      
      const { data: profile } = await supabase
        .from("Profiles")
        .select("role, status")
        .eq("id", user.id)
        .single();

      if (profile?.role === "ADMIN" && profile?.status !== "SUSPENDED") {
        setAllowed(true);
      }

      setLoading(false);
    };

    check();
  }, [needAdmin]);

  if (loading) return <p className="text-center mt-15">Chargement...</p>;

  if (!allowed) return <Navigate to="/login" replace />;

  return children;
}
