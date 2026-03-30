/**
 * BookEase Booking Widget
 * Drop this script on any website to embed a booking calendar.
 *
 * Usage:
 *   <div id="bookease-widget"></div>
 *   <script src="https://yourdomain.com/widget.js"
 *     data-api-key="sk_your_key_here"
 *     data-container="bookease-widget">
 *   </script>
 *
 * Build this file with: vite build --config vite.widget.config.js
 */

(function () {
  const script = document.currentScript;
  const apiKey = script?.getAttribute("data-api-key");
  const containerId =
    script?.getAttribute("data-container") || "bookease-widget";
  const appUrl =
    script?.src?.replace("/widget.js", "") || "https://yourdomain.com";

  if (!apiKey) {
    console.error("[BookEase] Missing data-api-key attribute.");
    return;
  }

  const container = document.getElementById(containerId);
  if (!container) {
    console.error(`[BookEase] Container #${containerId} not found.`);
    return;
  }

  // Inject iframe pointing to the hosted booking page with the API key
  const iframe = document.createElement("iframe");
  iframe.src = `${appUrl}/widget-embed?key=${encodeURIComponent(apiKey)}`;
  iframe.style.cssText = `
    width: 100%;
    min-height: 600px;
    border: none;
    border-radius: 12px;
    background: transparent;
  `;
  iframe.title = "Book a meeting";
  iframe.loading = "lazy";

  // Auto-resize iframe based on content height
  window.addEventListener("message", function (e) {
    if (e.data?.type === "bookease-resize") {
      iframe.style.minHeight = e.data.height + "px";
    }
  });

  container.appendChild(iframe);
})();
