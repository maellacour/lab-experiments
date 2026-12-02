"use client";

import { useEffect, useState } from "react";

/** null while checking, then whether this browser can create a WebGL2 context. */
export function useWebGL2() {
  const [supported, setSupported] = useState<boolean | null>(null);
  useEffect(() => {
    let ok = false;
    try {
      const gl = document.createElement("canvas").getContext("webgl2");
      ok = !!gl;
      // Free the test context right away; browsers cap how many can exist.
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      ok = false;
    }
    setSupported(ok);
  }, []);
  return supported;
}
