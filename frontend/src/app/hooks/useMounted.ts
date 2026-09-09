"use client";

import { useState, useEffect } from "react";

/**
 * TextScan — Client Mount Hook
 * Resolves hydration mismatches by ensuring client-only components/DOM trees
 * render only after initial SSR hydration has completed.
 */
export function useMounted(): boolean {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return mounted;
}
