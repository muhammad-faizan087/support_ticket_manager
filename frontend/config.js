(() => {
  const PRODUCTION_API_URL = "https://ticketdesk-backend-dusky.vercel.app";

  const normalizeBaseUrl = (url) => {
    return String(url || "").trim().replace(/\/+$/, "");
  };

  const resolveApiBaseUrl = () => {
    if (
      typeof window.__TICKETDESK_API_URL__ === "string" &&
      window.__TICKETDESK_API_URL__.trim()
    ) {
      return normalizeBaseUrl(window.__TICKETDESK_API_URL__);
    }

    const { hostname, port } = window.location;
    const isLocalhost = hostname === "localhost" || hostname === "127.0.0.1";

    if (isLocalhost) {
      if (port === "3000") {
        return "";
      }
      return `http://${hostname}:3000`;
    }

    return normalizeBaseUrl(PRODUCTION_API_URL);
  };

  window.TICKETDESK_CONFIG = Object.freeze({
    API_BASE_URL: resolveApiBaseUrl(),
  });
})();
