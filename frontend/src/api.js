export const API = import.meta.env.VITE_API_URL || "/api";

export function notify(type, text) {
  if (!text) return;
  window.dispatchEvent(
    new CustomEvent("calibo:toast", {
      detail: { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, type, text }
    })
  );
}

export function api(path, options = {}) {
  const token = localStorage.getItem("token");
  const headers = { ...(options.headers || {}) };
  if (!(options.body instanceof FormData)) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(`${API}${path}`, { ...options, headers }).then(async (response) => {
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (
        !path.startsWith("/auth/login") &&
        (response.status === 401 ||
          (response.status === 403 && /inactive/i.test(data.message || "")))
      ) {
        window.dispatchEvent(
          new CustomEvent("calibo:unauthorized", {
            detail: data.message || "Your session expired. Please sign in again."
          })
        );
      }
      const err = new Error(data.message || "Request failed");
      err.data = data;
      throw err;
    }
    return data;
  });
}

export async function downloadAuthorizedFile(path, fallbackFilename) {
  const token = localStorage.getItem("token");
  const response = await fetch(`${API}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || "Could not download file");
  }
  const blob = await response.blob();
  const disposition = response.headers.get("Content-Disposition") || "";
  const fileNameMatch = disposition.match(/filename="?([^";]+)"?/i);
  const url = URL.createObjectURL(blob);
  const link = window.document.createElement("a");
  link.href = url;
  link.download = fileNameMatch ? fileNameMatch[1] : fallbackFilename;
  link.click();
  URL.revokeObjectURL(url);
}

export function formatDate(value) {
  if (!value) return "-";
  return typeof value === "string" ? value.slice(0, 10) : String(value).slice(0, 10);
}

export function formatDateTime(value) {
  if (!value) return "-";
  return String(value).slice(0, 19).replace("T", " ");
}
