import sys
sys.path.insert(0, '.')

from playwright.sync_api import sync_playwright

url = "https://www.staples.com/carson-dellosa-education-we-stick-together-teacher-planner-multicolored-105050/product_24608466"
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()
        response = page.goto(url, wait_until="domcontentloaded", timeout=15000)
        print(f"Status: {response.status}")
        print(f"URL: {page.url}")
        content = page.content()
        print(f"Length: {len(content)}")
        print(f"Has product: {'product' in content.lower()}")
        print(f"Has captcha: {'captcha' in content.lower()}")
        print(f"Has bot: {'bot' in content.lower()}")
        browser.close()
except Exception as e:
    print(f"Error: {type(e).__name__}: {e}")
