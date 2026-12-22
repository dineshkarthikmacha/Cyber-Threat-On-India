// Vercel Routing Middleware: reports common probe requests to the ICTIP attack map.
// The request itself continues unchanged.
export const config = {
  matcher: [
    "/.env/:path*", "/.git/:path*", "/.aws/:path*", "/wp-admin/:path*", "/wp-login.php",
    "/xmlrpc.php", "/phpmyadmin/:path*", "/phpinfo.php", "/config.php", "/vendor/:path*",
    "/cgi-bin/:path*", "/actuator/:path*", "/server-status",
  ],
};

const SENSOR_URL = "https://cyber-threat-backend-rlex.onrender.com/api/v1/sensors/events";

export default function middleware(request: Request, context: { waitUntil(p: Promise<unknown>): void }) {
  const token = process.env.ICTIP_SENSOR_TOKEN;
  const ip = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0].trim();
  if (!token || !ip) return;

  context.waitUntil(
    fetch(SENSOR_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Sensor-Token": token },
      body: JSON.stringify({
        source_ip: ip,
        destination_port: 443,
        event_type: "web_probe",
        raw_payload: `${request.method} ${new URL(request.url).pathname}`.slice(0, 400),
      }),
    }).catch(() => undefined),
  );
}
