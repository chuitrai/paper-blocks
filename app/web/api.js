// API client, session manager, and HTTP telemetry emitter for Red-Team Console & Request Visualiser.
// Security trade-off: JWT is kept in sessionStorage (cleared when the tab closes).
// Because in-page scripts can read sessionStorage, any XSS would expose the token.
// Consequently, all user-supplied and API-returned strings are rendered exclusively via textContent,
// and Content-Security-Policy blocks inline and external scripts.

const KEY = "pb_session";

export const session = {
  get() {
    try {
      const s = JSON.parse(sessionStorage.getItem(KEY) || "null");
      if (s && s.token && new Date(s.expires_at) > new Date()) return s;
    } catch {
      /* corrupted session data: ignore and purge */
    }
    sessionStorage.removeItem(KEY);
    return null;
  },
  set(s) {
    sessionStorage.setItem(KEY, JSON.stringify(s));
  },
  clear() {
    sessionStorage.removeItem(KEY);
  },
};

// After GitHub OAuth callback, the server redirects to "/#token=...&expires_at=...&role=...".
// We consume and immediately scrub the fragment from the URL bar so the token is not left in history.
export function consumeLoginFragment() {
  const frag = location.hash.slice(1);
  if (!frag || frag.startsWith("/")) return null;
  const p = new URLSearchParams(frag);
  const out = {};
  if (p.get("token")) {
    session.set({
      token: p.get("token"),
      expires_at: p.get("expires_at") || "",
      role: p.get("role") || "user",
    });
    out.loggedIn = true;
  } else if (p.get("login_error")) {
    out.error = p.get("login_error");
  } else {
    return null;
  }
  history.replaceState(null, "", location.pathname + location.search + "#/");
  return out;
}

export class ApiError extends Error {
  constructor(status, message, reason, retryAfter = null) {
    super(message);
    this.status = status;
    this.reason = reason;
    this.retryAfter = retryAfter;
  }
}

function emitPacketEvent(detail) {
  window.dispatchEvent(new CustomEvent("api-packet", { detail }));
}

// Low-level probe used by both normal UI calls and Red-Team Console attack simulations.
// When omitAuth or tokenOverride is set (simulated attacks), we do not clear the user's real session on 403.
export async function apiProbe(
  path,
  { method = "GET", json, form, omitAuth = false, tokenOverride = null, silentVisualiser = false } = {}
) {
  const headers = {};
  const s = session.get();
  if (tokenOverride !== null) {
    headers.Authorization = "Bearer " + tokenOverride;
  } else if (!omitAuth && s) {
    headers.Authorization = "Bearer " + s.token;
  }

  let body;
  if (json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(json);
  } else if (form) {
    body = form; // browser sets multipart boundary automatically
  }

  const fullPath = "/api/v1" + path;
  const t0 = performance.now();
  if (!silentVisualiser) {
    emitPacketEvent({ phase: "send", method, path: fullPath });
  }

  let res;
  try {
    res = await fetch(fullPath, { method, headers, body });
  } catch (err) {
    const durationMs = Math.round(performance.now() - t0);
    if (!silentVisualiser) {
      emitPacketEvent({
        phase: "done",
        method,
        path: fullPath,
        status: 0,
        reason: "network_error",
        retryAfter: null,
        durationMs,
      });
    }
    throw err;
  }

  const durationMs = Math.round(performance.now() - t0);
  const reason = res.headers.get("X-Auth-Reason");
  const retryAfter = res.headers.get("Retry-After");
  const requestId = res.headers.get("X-Request-Id");

  // Only clear active session when a real authenticated call fails with expired/bad_token
  const isSimulatedAuth = omitAuth || tokenOverride !== null;
  if (!isSimulatedAuth && res.status === 403 && s && (reason === "expired" || reason === "bad_token")) {
    session.clear();
    window.dispatchEvent(new Event("session-changed"));
  }

  let data = null;
  if (res.status !== 204) {
    try {
      data = await res.json();
    } catch {
      /* empty or non-JSON body */
    }
  }

  if (!silentVisualiser) {
    emitPacketEvent({
      phase: "done",
      method,
      path: fullPath,
      status: res.status,
      reason,
      retryAfter,
      requestId,
      durationMs,
    });
  }

  return {
    ok: res.ok,
    status: res.status,
    statusText: res.statusText,
    method,
    path: fullPath,
    reason,
    retryAfter,
    requestId,
    durationMs,
    data,
  };
}

export async function api(path, opts = {}) {
  const result = await apiProbe(path, opts);
  if (!result.ok) {
    throw new ApiError(
      result.status,
      (result.data && result.data.error) || result.statusText,
      result.reason,
      result.retryAfter
    );
  }
  return result.data;
}
