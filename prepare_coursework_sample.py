"""Select 2,000 Groww reviews across the coursework window and reuse saved Groq work."""

import argparse
import csv
import json
import sys
from collections import Counter
from pathlib import Path
from time import sleep

# The portable Windows Python runs in isolated mode and skips the script folder.
if sys.flags.isolated:
    sys.path.insert(0, str(Path(__file__).resolve().parent))

from analyze_uploaded_reviews import (
    PROJECT_DIR, build_batches, build_report, groq_key, read_reviews, write_product_pulse,
)


SOURCE = PROJECT_DIR / "groww_reviews.csv"
SAMPLE = PROJECT_DIR / "groww_coursework_2000_reviews.csv"
REPORT = PROJECT_DIR / ".runtime" / "groww_coursework_2000_insights.json"
CHECKPOINTS = PROJECT_DIR / ".runtime" / "groq-results"
TARGET = 2000
REUSED_GROUPS = 14


def spaced(items, count):
    """Take evenly spaced positions, including the first and last."""
    if count >= len(items):
        return items
    if count <= 0:
        return []
    if count == 1:
        return [items[len(items) // 2]]
    return [items[round(i * (len(items) - 1) / (count - 1))] for i in range(count)]


def select_coursework_reviews(reviews):
    # The collector saves the newest reviews first. Whole groups keep their
    # original IDs and text, so earlier Groq responses are reusable.
    original_batches = list(build_batches(reviews))
    if len(reviews) <= TARGET:
        return reviews, original_batches

    selected_batches = []
    selected_ids = set()
    for batch in spaced(original_batches, REUSED_GROUPS):
        ids = {chunk["id"] for chunk in batch}
        if len(selected_ids | ids) <= TARGET:
            selected_batches.append(batch)
            selected_ids.update(ids)

    # Preserve every part of a long review, even if it crossed a group boundary.
    selected_chunk_counts = Counter(chunk["id"] for batch in selected_batches for chunk in batch)
    original_chunk_counts = Counter(chunk["id"] for batch in original_batches for chunk in batch)
    if any(selected_chunk_counts[key] != original_chunk_counts[key] for key in selected_ids):
        selected_batches = []
        selected_ids.clear()

    remaining = [review for review in reviews if review["id"] not in selected_ids]
    extras = spaced(remaining, TARGET - len(selected_ids))
    selected_ids.update(review["id"] for review in extras)
    selected = [review for review in reviews if review["id"] in selected_ids]
    return selected, selected_batches + list(build_batches(extras))


def save_coursework_csv(selected_ids):
    with SOURCE.open(encoding="utf-8-sig", newline="") as source:
        reader = csv.DictReader(source)
        with SAMPLE.open("w", encoding="utf-8-sig", newline="") as destination:
            writer = csv.DictWriter(destination, fieldnames=[*reader.fieldnames, "analysis_review_id"])
            writer.writeheader()
            for index, row in enumerate(reader, start=1):
                review_id = f"r{index}"
                if review_id in selected_ids:
                    writer.writerow({**row, "analysis_review_id": review_id})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--analyze", action="store_true", help="Run Groq and save the finished Insights report.")
    parser.add_argument("--wait-seconds", type=int, default=0, help="Wait for a known Groq cooldown before starting.")
    args = parser.parse_args()
    if not 0 <= args.wait_seconds <= 3600:
        parser.error("--wait-seconds must be between 0 and 3600.")
    selected, batches = select_coursework_reviews(read_reviews(SOURCE))
    selected_ids = {review["id"] for review in selected}
    batch_ids = {chunk["id"] for batch in batches for chunk in batch}
    if batch_ids != selected_ids or len(selected_ids) != TARGET:
        raise SystemExit("The sample did not include the expected review IDs.")

    save_coursework_csv(selected_ids)
    dates = [review["review_date"] for review in selected]
    print(f"Saved {len(selected):,} reviews to {SAMPLE.name}.", flush=True)
    print(f"Date range: {min(dates)} to {max(dates)}. Analysis groups: {len(batches)}.", flush=True)
    if not args.analyze:
        return

    try:
        if args.wait_seconds:
            print(f"Waiting {args.wait_seconds} seconds for Groq's reported cooldown.", flush=True)
            sleep(args.wait_seconds)
        key = groq_key()
        report = build_report(key, "Groww", selected, batches, CHECKPOINTS)
        write_product_pulse(report, selected, key, CHECKPOINTS)
        report["source_file"] = SAMPLE.name
        report["selection"] = "Groups spaced through the collected reviews in date order, with additional reviews spaced across the rest of the collection. Every selected review was analyzed."
        REPORT.parent.mkdir(parents=True, exist_ok=True)
        REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"Saved final coursework insights to {REPORT}.", flush=True)
    except (OSError, TypeError, KeyError, ValueError) as error:
        raise SystemExit(f"Could not finish coursework analysis: {error}") from None


if __name__ == "__main__":
    main()
