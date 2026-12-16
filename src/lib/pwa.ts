export function canRegisterServiceWorker(): boolean {
  return (
    typeof window !== "undefined" &&
    window.isSecureContext &&
    "serviceWorker" in window.navigator
  );
}

// No permission prompt, network subscription or private cache is created here.
export async function registerOfflineShell(): Promise<boolean> {
  if (!canRegisterServiceWorker()) return false;
  try {
    await window.navigator.serviceWorker.register("/sw.js", { scope: "/" });
    return true;
  } catch {
    return false;
  }
}
