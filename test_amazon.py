import httpx
from scripts.catalog.crawler.parser import parse_product_page
from scripts.catalog.crawler.normalize import evaluate_completeness

# Try Amazon product pages
urls = [
    "https://www.amazon.com/dp/B0DKXLBCCX",  # Dry erase chart
    "https://www.amazon.com/dp/B08N5WRWNW",  # Teacher planner
]

for url in urls:
    try:
        r = httpx.get(url, headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"}, timeout=15, follow_redirects=True)
        print(f"\n{url}: {r.status_code}")
        if r.status_code == 200:
            obs = parse_product_page(url, r.text)
            comp = evaluate_completeness(obs)
            print(f"  Title: {obs.title.value if obs.title else 'None'}")
            print(f"  SKU: {obs.sku.value if obs.sku else 'None'}")
            print(f"  Price: {obs.price.value if obs.price else 'None'}")
            print(f"  Complete: {comp.complete}")
            print(f"  Reasons: {comp.reasons}")
    except Exception as e:
        print(f"  Error: {type(e).__name__}: {e}")
