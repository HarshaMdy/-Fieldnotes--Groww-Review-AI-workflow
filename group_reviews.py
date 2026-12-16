"""Group Groww reviews into five topics and rank them by mentions."""

import csv
import json
import re
from pathlib import Path


PROJECT_DIR = Path(__file__).resolve().parent
INPUT = PROJECT_DIR / "groww_reviews.csv"
OUTPUT = PROJECT_DIR / "review_themes.json"

# These patterns look for topic words and common variations in the reviews.
# A review can mention more than one topic, but counts only once per topic.
THEME_PATTERNS = {
    "Trading and app performance": (
        r"orders?|stop[ -]loss|charts?|exec(?:ute|uted|ution)|intraday|option chain|"
        r"buy(?:ing)?|sell(?:ing)?|positions?|sip|crash\w*|freez\w*|froze|"
        r"hang\w*|glitch\w*|bugs?|slow|lag(?:gy|s|ging)?|not (?:working|loading)|server"
    ),
    "Fees and deductions": (
        r"charges?|charging|brokerage|fees?|tax(?:es)?|gst|stt|amc|"
        r"deduct(?:ed|ing|ion|ions)?|stamp duty|transaction cost|exit load"
    ),
    "Customer support": (
        r"customer (?:care|service|support)|support (?:team|agent|ticket)|"
        r"contact support|helpdesk|tickets?|complaints?|helpline|chatbot|no (?:reply|response)"
    ),
    "Deposits and withdrawals": (
        r"withdraw\w*|deposit\w*|upi|payments?|refund\w*|"
        r"add(?:ed|ing)? (?:money|funds)|bank transfer|payout\w*"
    ),
    "Account access and setup": (
        r"log[ -]?in|otp|kyc|pan card|aadhaar|verification|sign[ -]?in|"
        r"onboard\w*|account (?:open\w*|clos\w*|verif\w*|activat\w*|block\w*)|"
        r"(?:open\w*|clos\w*) (?:an? |my |the )?account|password"
    ),
}


def main():
    if not INPUT.is_file():
        raise SystemExit(f"Could not find {INPUT.name}. Run collect_reviews.py first.")

    with INPUT.open(encoding="utf-8-sig", newline="") as file:
        reviews = list(csv.DictReader(file))
    if not reviews:
        raise SystemExit("The reviews CSV has no review rows.")

    patterns = {
        name: re.compile(rf"\b(?:{pattern})\b", re.IGNORECASE)
        for name, pattern in THEME_PATTERNS.items()
    }
    matches = {name: [] for name in patterns}
    matched_reviews = 0

    for review in reviews:
        matching_themes = [
            name for name, pattern in patterns.items()
            if pattern.search(review["review_text"])
        ]
        matched_reviews += bool(matching_themes)
        for name in matching_themes:
            matches[name].append(review["review_id"])

    themes = [
        {"name": name, "mentions": len(ids), "review_ids": ids}
        for name, ids in matches.items() if ids
    ]
    themes.sort(key=lambda theme: (-theme["mentions"], theme["name"]))
    top_themes = [
        {"name": theme["name"], "mentions": theme["mentions"]}
        for theme in themes[:3]
    ]
    dates = [review["review_date"] for review in reviews]
    result = {
        "source_file": INPUT.name,
        "review_dates": {"first": min(dates), "last": max(dates)},
        "review_count": len(reviews),
        "matched_review_count": matched_reviews,
        "unmatched_review_count": len(reviews) - matched_reviews,
        "method": "Keyword-based topic matches. A review may count in multiple topics.",
        "themes": themes,
        "top_themes": top_themes,
    }
    OUTPUT.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")

    print(f"Read {len(reviews):,} reviews. Matched at least one topic in {matched_reviews:,}.")
    print("Top topics by number of reviews that mention them:")
    for theme in top_themes:
        print(f"- {theme['name']}: {theme['mentions']:,}")
    print(f"Saved counts and matching review IDs to {OUTPUT.name}.")


if __name__ == "__main__":
    main()
