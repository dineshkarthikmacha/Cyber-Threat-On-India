import asyncio
import httpx
import dns.resolver
import socket
import ssl
from datetime import datetime
import ipaddress
import requests
from urllib.parse import urlparse

# Avoid hitting private network spaces (SSRF protection)
def is_safe_ip(ip_str: str) -> bool:
    try:
        ip = ipaddress.ip_address(ip_str)
        return ip.is_global and not ip.is_multicast
    except ValueError:
        return False

async def fetch_dns_records(domain: str) -> dict:
    records = {"A": [], "AAAA": [], "MX": [], "TXT": []}
    
    # We use sync dns.resolver in an executor or just run it since it's fast
    try:
        answers = dns.resolver.resolve(domain, 'A')
        records["A"] = [rdata.to_text() for rdata in answers]
    except Exception:
        pass
        
    try:
        answers = dns.resolver.resolve(domain, 'AAAA')
        records["AAAA"] = [rdata.to_text() for rdata in answers]
    except Exception:
        pass
        
    try:
        answers = dns.resolver.resolve(domain, 'MX')
        records["MX"] = [rdata.to_text() for rdata in answers]
    except Exception:
        pass
        
    try:
        answers = dns.resolver.resolve(domain, 'TXT')
        records["TXT"] = [rdata.to_text() for rdata in answers]
    except Exception:
        pass
        
    return records

async def fetch_ssl_info(domain: str) -> dict:
    info = {"valid": False, "issuer": "", "expires": "", "error": ""}
    try:
        context = ssl.create_default_context()
        with socket.create_connection((domain, 443), timeout=5) as sock:
            with context.wrap_socket(sock, server_hostname=domain) as ssock:
                cert = ssock.getpeercert()
                
                issuer_dict = dict(x[0] for x in cert.get('issuer', []))
                info["issuer"] = issuer_dict.get('organizationName', issuer_dict.get('commonName', 'Unknown'))
                
                not_after = cert.get('notAfter')
                if not_after:
                    info["expires"] = not_after
                    
                info["valid"] = True
    except Exception as e:
        info["error"] = str(e)
    return info

def resolves_publicly(host: str) -> bool:
    try:
        addresses = {info[4][0] for info in socket.getaddrinfo(host, None)}
    except OSError:
        return False
    return bool(addresses) and all(is_safe_ip(a) for a in addresses)

async def safe_get(client, url: str):
    """GET that follows redirects only to public hosts."""
    for _ in range(5):
        parsed = urlparse(url)
        if parsed.scheme not in ("http", "https") or parsed.port not in (None, 80, 443) or not resolves_publicly(parsed.hostname or ""):
            raise ValueError("Blocked: address is not a public web server")
        resp = await client.get(url)
        if not resp.is_redirect:
            return resp
        url = str(resp.url.join(resp.headers["location"]))
    raise ValueError("Too many redirects")

async def fetch_web(domain: str) -> dict:
    out = {"headers": {}, "cookies": [], "http_redirects": None, "security_txt": False}
    async with httpx.AsyncClient(timeout=6.0, verify=False) as client:
        try:
            resp = await safe_get(client, f"https://{domain}")
            out["headers"] = dict(resp.headers)
            out["cookies"] = resp.headers.get_list("set-cookie")
        except Exception as e:
            out["headers"] = {"error": str(e)}
        try:
            plain = await client.get(f"http://{domain}") if resolves_publicly(domain) else None
            if plain is not None:
                out["http_redirects"] = plain.headers.get("location", "").startswith("https://")
        except Exception:
            pass
        try:
            txt = await safe_get(client, f"https://{domain}/.well-known/security.txt")
            out["security_txt"] = txt.status_code == 200 and "contact:" in txt.text.lower()
        except Exception:
            pass
    return out

PORTS = {21: "FTP", 22: "SSH", 23: "Telnet", 25: "SMTP", 80: "HTTP", 443: "HTTPS",
         3306: "MySQL", 3389: "Remote Desktop", 5432: "PostgreSQL", 6379: "Redis", 27017: "MongoDB"}

async def check_ports(ip: str) -> list:
    async def probe(port, name):
        try:
            _, writer = await asyncio.wait_for(asyncio.open_connection(ip, port), 2)
            writer.close()
            return {"port": port, "service": name, "open": True}
        except (OSError, asyncio.TimeoutError):
            return {"port": port, "service": name, "open": False}
    return await asyncio.gather(*(probe(p, n) for p, n in PORTS.items()))

def build_findings(dns_rec, ssl_info, web, otx_pulses, ports) -> list:
    findings = []
    def add(severity, title, fix):
        findings.append({"severity": severity, "title": title, "fix": fix})
    if otx_pulses:
        add("Critical" if otx_pulses > 10 else "High", f"Listed in {otx_pulses} threat intelligence report(s)", "Review the OTX reports and check the server for compromise.")
    if not ssl_info.get("valid"):
        add("High", "TLS certificate is missing or invalid", "Install a valid certificate and enable automatic renewal.")
    headers = {k.lower(): v for k, v in web["headers"].items()}
    if "error" in headers:
        add("Medium", "The website could not be read, so web checks are incomplete", "Confirm the site is online and scan again.")
    else:
        for name, severity, label in [
            ("strict-transport-security", "Medium", "HSTS"),
            ("content-security-policy", "Medium", "Content Security Policy"),
            ("x-frame-options", "Low", "Clickjacking protection (X-Frame-Options)"),
            ("x-content-type-options", "Low", "MIME sniffing protection (X-Content-Type-Options)"),
            ("referrer-policy", "Low", "Referrer Policy")]:
            if name not in headers and not (name == "x-frame-options" and "frame-ancestors" in headers.get("content-security-policy", "")):
                add(severity, f"Missing {label}", f"Send the {name} response header.")
        if any(c.isdigit() for c in headers.get("server", "")) or "x-powered-by" in headers:
            add("Low", "Server software details are disclosed", "Hide version numbers and remove X-Powered-By.")
        for cookie in web["cookies"]:
            flags = cookie.lower()
            missing = [f for f in ("secure", "httponly", "samesite") if f not in flags]
            if missing:
                add("Low", f"Cookie {cookie.split('=')[0]} lacks {', '.join(missing)}", "Set these cookie attributes.")
        if not web["security_txt"]:
            add("Info", "No security.txt contact file", "Publish /.well-known/security.txt so researchers can report issues.")
    if web["http_redirects"] is False:
        add("Medium", "Plain HTTP does not redirect to HTTPS", "Redirect all HTTP requests to HTTPS.")
    if dns_rec.get("MX") and not any("v=spf1" in t for t in dns_rec.get("TXT", [])):
        add("Medium", "No SPF record for a mail domain", "Publish an SPF TXT record.")
    for p in ports or []:
        if p["open"] and p["port"] not in (25, 80, 443):
            add("High", f"{p['service']} port {p['port']} is open to the internet", "Close it or restrict it to trusted addresses.")
    return findings

def check_otx_reputation(domain: str, api_key: str = None) -> int:
    """Returns number of pulses for this domain"""
    url = f"https://otx.alienvault.com/api/v1/indicators/domain/{domain}/general"
    headers = {}
    if api_key:
        headers["X-OTX-API-KEY"] = api_key
        
    try:
        r = requests.get(url, headers=headers, timeout=5)
        if r.status_code == 200:
            data = r.json()
            return data.get("pulse_info", {}).get("count", 0)
    except Exception:
        pass
    return 0

PENALTY = {"Critical": 45, "High": 20, "Medium": 10, "Low": 4, "Info": 0}

async def analyze_domain(domain: str, otx_key: str = None, scan_ports: bool = False) -> dict:
    domain = domain.lower().replace("http://", "").replace("https://", "").split("/")[0]
    dns_rec = await fetch_dns_records(domain)
    all_ips = dns_rec.get("A", []) + dns_rec.get("AAAA", [])
    safe_ips = [ip for ip in all_ips if is_safe_ip(ip)]
    if not safe_ips or len(safe_ips) != len(all_ips) or not resolves_publicly(domain):
        raise ValueError("Domain does not resolve to a public address")

    ssl_info, web, otx_pulses = await asyncio.gather(
        fetch_ssl_info(domain), fetch_web(domain),
        asyncio.to_thread(check_otx_reputation, domain, otx_key))
    ports = await check_ports(safe_ips[0]) if scan_ports else None

    findings = build_findings(dns_rec, ssl_info, web, otx_pulses, ports)
    risk_score = min(100, sum(PENALTY[f["severity"]] for f in findings))
    risk_level = "Critical" if risk_score >= 70 else "High" if risk_score >= 45 else "Medium" if risk_score >= 20 else "Low"

    return {
        "domain": domain,
        "risk_score": risk_score,
        "risk_level": risk_level,
        "security_score": 100 - risk_score,
        "findings": findings,
        "ports": ports,
        "ip_addresses": safe_ips,
        "dns_records": dns_rec,
        "ssl_info": ssl_info,
        "security_headers": web["headers"],
        "otx_pulses": otx_pulses,
        "has_malicious_reputation": otx_pulses > 0
    }
