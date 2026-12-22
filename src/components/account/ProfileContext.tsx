"use client";

import { createContext, useContext } from "react";
import type { ClientProfile } from "@/lib/types";

export const ProfileContext = createContext<{
  profile: ClientProfile | null;
  setProfile: (p: ClientProfile) => void;
}>({ profile: null, setProfile: () => {} });

export const useProfile = () => useContext(ProfileContext);
