// src/hooks/useAuth.ts
import { useContext } from "react";
// useAuth.ts
import { AuthContext } from "../context/AuthContext"; // must match export name
export const useAuth = () => useContext(AuthContext);
