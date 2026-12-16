"""Save recent public Groww reviews from Google Play to a CSV file."""

import csv
from datetime import date, timedelta
from pathlib import Path
from time import sleep

from google_play_scraper import Sort, reviews


APP_ID = "com.nextbillion.groww"
SOURCE_URL = f"https://play.google.com/store/apps/details?id={APP_ID}&hl=en&gl=IN"
OUTPUT = Path(__file__).resolve().with_name("groww_reviews.csv")
WEEKS = 10


def main():
    end_date = date.today()
    start_date = end_date - timedelta(weeks=WEEKS) + timedelta(days=1)
    print(f"Collecting Groww reviews dated {start_date} through {end_date}.", flush=True)

    cursor = None
    rows = {}
    reached_start = False

    while True:
        batch, cursor = reviews(
            APP_ID,
            lang="en",
            country="in",
            sort=Sort.NEWEST,
            count=200,
            continuation_token=cursor,
        )

        for review in batch:
            review_date = review["at"].date()
            if review_date < start_date:
                reached_start = True
            review_id = review["reviewId"]
            review_text = review["content"]
            if start_date <= review_date <= end_date and review_id and (review_text or "").strip():
                rows.setdefault(review_id, {
                    "review_id": review_id,
                    "review_date": review_date,
                    "rating": review["score"],
                    "review_text": review_text,
                    "source_url": SOURCE_URL,
                })

        print(f"Collected {len(rows)} written reviews so far.", flush=True)
        if reached_start or not batch or cursor is None or cursor.token is None:
            break
        sleep(0.5)

    if not rows:
        raise SystemExit("Google Play returned no written reviews in this date range. No CSV was written.")

    sorted_rows = sorted(rows.values(), key=lambda row: row["review_date"], reverse=True)
    with OUTPUT.open("w", newline="", encoding="utf-8-sig") as file:
        writer = csv.DictWriter(file, fieldnames=list(sorted_rows[0]))
        writer.writeheader()
        writer.writerows(sorted_rows)

    print(f"Saved {len(sorted_rows)} reviews to {OUTPUT}")
    print(f"Dates in CSV: {sorted_rows[-1]['review_date']} through {sorted_rows[0]['review_date']}")
    if not reached_start and sorted_rows[-1]["review_date"] > start_date:
        print("Google Play ran out of results before the requested start date. Check the dates above.")


if __name__ == "__main__":
    main()
