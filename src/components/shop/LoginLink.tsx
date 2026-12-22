"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { rememberReturn } from "@/lib/returnTo";

/** Lien vers la connexion (ou l'inscription) qui ramène ensuite le visiteur sur la page courante. */
export function LoginLink({
  signup = false,
  className,
  role,
  children,
}: {
  signup?: boolean;
  className?: string;
  role?: string;
  children: ReactNode;
}) {
  return (
    <Link href={signup ? "/inscription" : "/login"} className={className} role={role} onClick={() => rememberReturn()}>
      {children}
    </Link>
  );
}
