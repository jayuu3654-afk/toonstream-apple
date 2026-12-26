const LS_SAVER = "ts_apple_data_saver_v1";

interface NetConnection {
  effectiveType?: string;
  downlink?: number;
  rtt?: number;
  saveData?: boolean;
}

export function getNetworkInfo(): { label: string; isSlow: boolean; supported: boolean } {
  if (typeof navigator === "undefined") {
    return { label: "Online", isSlow: false, supported: false };
  }
  const conn = (navigator as Navigator & { connection?: NetConnection }).connection;
  if (!conn) {
    return { label: navigator.onLine ? "Online" : "Offline", isSlow: false, supported: false };
  }
  const type = (conn.effectiveType || "4g").toUpperCase();
  const speed = typeof conn.downlink === "number" && conn.downlink > 0 ? ` · ${conn.downlink.toFixed(1)} Mbps` : "";
  const isSlow = Boolean(conn.saveData) || ["slow-2g", "2g", "3g"].includes((conn.effectiveType || "").toLowerCase());
  return { label: `${type}${speed}`, isSlow, supported: true };
}

export function isDataSaverOn(): boolean {
  try {
    const saved = localStorage.getItem(LS_SAVER);
    if (saved === "1") return true;
    if (saved === "0") return false;
  } catch {
    // ignore
  }
  return getNetworkInfo().isSlow;
}

export function setDataSaver(enabled: boolean): void {
  try {
    localStorage.setItem(LS_SAVER, enabled ? "1" : "0");
  } catch {
    // ignore
  }
}

export function preconnectUrl(rawUrl: string): void {
  if (typeof document === "undefined") return;
  try {
    const origin = new URL(rawUrl).origin;
    if (document.head.querySelector(`link[rel="preconnect"][href="${origin}"]`)) return;
    const link = document.createElement("link");
    link.rel = "preconnect";
    link.href = origin;
    link.crossOrigin = "anonymous";
    document.head.appendChild(link);
  } catch {
    // ignore invalid urls
  }
}
