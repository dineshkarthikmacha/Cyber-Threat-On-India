from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session
from typing import Optional

from app.database.dependencies import get_db
from app.models.attack import Attack
from app.models.user import User

router = APIRouter(prefix="/ioc", tags=["Indicator Enrichment"])

@router.get("/lookup")
def lookup_ioc(
    indicator: str = Query(..., description="IP, domain, URL, CVE or hash to lookup"),
    db: Session = Depends(get_db)
):
    """Enrich a threat indicator using normalized intelligence database."""
    indicator_stripped = indicator.strip()
    if not indicator_stripped:
        raise HTTPException(status_code=400, detail="Indicator query parameter cannot be empty")

    # Search database for this indicator
    db_matches = db.query(Attack).filter(Attack.indicator == indicator_stripped).all()

    if db_matches:
        # Indicator found in database
        sources = list(set(m.source for m in db_matches))
        severities = [m.severity for m in db_matches]
        confidence = max(m.confidence for m in db_matches)
        
        # Determine highest severity
        highest_severity = "Medium"
        if "Critical" in severities:
            highest_severity = "Critical"
        elif "High" in severities:
            highest_severity = "High"
            
        mitre = db_matches[0].mitre_tactic or "T1071"
        attack_type = db_matches[0].attack_type
        desc = db_matches[0].description
        
        # Format recommended action
        rec_action = get_recommendation(highest_severity, db_matches[0].indicator_type)
        
        return {
            "found": True,
            "indicator": indicator_stripped,
            "type": db_matches[0].indicator_type,
            "risk_score": calculate_risk_score(highest_severity, confidence),
            "severity": highest_severity,
            "confidence": confidence,
            "mitre_tactic": mitre,
            "attack_type": attack_type,
            "sources": sources,
            "description": desc,
            "recommendation": rec_action,
            "last_seen": max(m.timestamp for m in db_matches).isoformat() + "Z"
        }
    else:
        # Unknown is not malicious: report absence of evidence, never a generated score
        return {
            "found": False,
            "indicator": indicator_stripped,
            "type": detect_indicator_type(indicator_stripped),
            "risk_score": None,
            "severity": "Unknown",
            "confidence": None,
            "mitre_tactic": None,
            "attack_type": "No matching intelligence",
            "sources": [],
            "description": "No record of this indicator in the ICTIP database. This does not show that it is safe.",
            "recommendation": "Check external reputation sources and your own logs before acting.",
            "last_seen": None
        }

def detect_indicator_type(val: str) -> str:
    val_lower = val.lower()
    if val_lower.startswith("http://") or val_lower.startswith("https://"):
        return "url"
    elif "cve-" in val_lower:
        return "cve"
    elif len(val) in [32, 40, 64] and all(c in "0123456789abcdefABCDEF" for c in val):
        return "hash"
    # Basic check for IP
    parts = val.split(".")
    if len(parts) == 4 and all(p.isdigit() and 0 <= int(p) <= 255 for p in parts):
        return "ip"
    return "domain"

def calculate_risk_score(severity: str, confidence: int) -> int:
    base = {"Critical": 90, "High": 75, "Medium": 50, "Low": 25}[severity]
    # Weight confidence
    score = int(base * 0.7 + confidence * 0.3)
    return min(100, max(10, score))

def get_recommendation(severity: str, ind_type: str) -> str:
    if severity in ["Critical", "High"]:
        if ind_type == "ip":
            return "Block IP at edge firewall and perimeter load balancers. Inspect authentication logs for matching credentials."
        elif ind_type in ["domain", "url"]:
            return "Sinkhole domain on DNS resolvers. Block URL at secure web gateway (SWG) proxies."
        elif ind_type == "hash":
            return "Isolate matched endpoints. Deploy file block rules on EDR controls."
        elif ind_type == "cve":
            return "Prioritize patching immediately. Apply virtual patch signatures via IPS."
    return "Monitor traffic for matching indicators. Normal operations permitted."
