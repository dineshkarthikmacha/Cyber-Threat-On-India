import api from "./api";
import { normalizeThreat } from "./threatApi";
import type { Threat } from "../types/threat";
import type { DomainScanResult } from "../types/scanner";

export async function analyzeDomain(domain: string, authorized: boolean = false): Promise<DomainScanResult> {
  const response = await api.post<DomainScanResult>("/analyze/domain", {
    url: domain, authorized
  });
  return response.data;
}

export async function getDomainAttacks(domain: string): Promise<Threat[]> {
  const response = await api.get<unknown[]>(`/analyze/domain/${encodeURIComponent(domain)}/attacks`);
  return response.data.map(normalizeThreat);
}

export async function connectDomain(domain: string, state: string): Promise<string> {
  const response = await api.post<{ api_token: string }>("/sensors/register", {
    name: domain, location_state: state, sensor_type: "firewall",
  });
  return response.data.api_token;
}
