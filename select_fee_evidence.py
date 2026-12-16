"""Save reviewed evidence for the recurring brokerage question."""

import csv
import json
from pathlib import Path


PROJECT_DIR = Path(__file__).resolve().parent
INPUT = PROJECT_DIR / "groww_reviews.csv"
THEMES = PROJECT_DIR / "review_themes.json"
OUTPUT = PROJECT_DIR / "review_insights.json"

# These examples were selected by reading the fee reviews. Review IDs keep
# each observation tied to its original text, rating, and date.
FEE_EVIDENCE = {
    "4c18cfbb-261d-422a-abe5-21ee14590581": "Wants one charge to cover both the buy and sell.",
    "2c7dcabf-fbb6-4e3e-9213-d64d2ef670a4": "Says the per-order charge and other deductions are unclear when selling.",
    "beccc5b7-c672-49a5-bdb4-43935798f9f7": "Asks for brokerage and tax charges to be shown more clearly after each transaction.",
    "a950b24d-0760-4ca4-9899-b36e327a6e57": "Describes surprise at the combined cost of brokerage and government charges.",
    "ae22b1cf-3e99-4836-bc74-aa7f00884678": "Asks for brokerage and other charges to appear on orders before and after buying or selling.",
}

# Keep the excerpts short. The script checks each against the original review.
QUOTE_EXCERPTS = {
    "4c18cfbb-261d-422a-abe5-21ee14590581": "charge only once for both buy and sell",
    "2c7dcabf-fbb6-4e3e-9213-d64d2ef670a4": "the per-order charges and other deductions are not clearly displayed",
    "beccc5b7-c672-49a5-bdb4-43935798f9f7": "should mention brokerage and tax charges after each transaction a little clearly",
}


def main():
    with INPUT.open(encoding="utf-8-sig", newline="") as file:
        reviews = {row["review_id"]: row for row in csv.DictReader(file)}
    themes = json.loads(THEMES.read_text(encoding="utf-8"))

    evidence = []
    quotes = []
    for review_id, observation in FEE_EVIDENCE.items():
        review = reviews.get(review_id)
        if review is None:
            raise SystemExit(f"Review {review_id} is missing. Use the CSV for this review period.")

        reference = {
            "review_id": review_id,
            "review_date": review["review_date"],
            "rating": int(review["rating"]),
            "source_url": review["source_url"],
        }
        evidence.append({**reference, "observation": observation})
        quote = QUOTE_EXCERPTS.get(review_id)
        if quote:
            if quote not in review["review_text"]:
                raise SystemExit(f"Selected excerpt does not match the original review {review_id}.")
            quotes.append({**reference, "text": quote})

    result = {
        "review_dates": themes["review_dates"],
        "review_count": themes["review_count"],
        "top_themes": themes["top_themes"],
        "identified_fee_issue": {
            "fee": "Brokerage on stock orders",
            "question": "When I buy and later sell a stock, am I charged brokerage on each order, and how can I tell brokerage apart from the other charges?",
            "observation": "Reviewers describe difficulty predicting the cost of buying and selling and identifying which part of a deduction is brokerage.",
            "evidence": evidence,
            "method": "Examples selected by reading reviews. The evidence count is not an estimate of prevalence, and the reviews do not verify Groww's pricing rules.",
        },
        "quotes": quotes,
    }
    OUTPUT.write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Saved {len(evidence)} evidence reviews and {len(quotes)} verified excerpts to {OUTPUT.name}.")


if __name__ == "__main__":
    main()
