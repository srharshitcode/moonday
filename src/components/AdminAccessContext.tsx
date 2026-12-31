"use client";

import React, { createContext, useContext } from "react";

const AdminAccessContext = createContext<boolean>(false);

export function AdminAccessProvider({
  isAdmin,
  children,
}: {
  isAdmin: boolean;
  children: React.ReactNode;
}) {
  return (
    <AdminAccessContext.Provider value={isAdmin}>
      {children}
    </AdminAccessContext.Provider>
  );
}

export function useIsAdmin(): boolean {
  return useContext(AdminAccessContext);
}
