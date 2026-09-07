"use client";

import React, { createContext, useContext, useState, useCallback, ReactNode } from "react";

interface QuotaContextType {
  quotaVersion: number;
  refreshQuota: () => void;
}

const QuotaContext = createContext<QuotaContextType>({
  quotaVersion: 0,
  refreshQuota: () => {},
});

export function QuotaProvider({ children }: { children: ReactNode }) {
  const [quotaVersion, setQuotaVersion] = useState<number>(0);

  const refreshQuota = useCallback(() => {
    setQuotaVersion((v) => v + 1);
  }, []);

  return (
    <QuotaContext.Provider value={{ quotaVersion, refreshQuota }}>
      {children}
    </QuotaContext.Provider>
  );
}

export function useQuota(): QuotaContextType {
  return useContext(QuotaContext);
}
