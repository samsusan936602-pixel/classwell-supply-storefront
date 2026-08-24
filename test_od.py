import sys
sys.path.insert(0, '.')

from playwright.sync_api import sync_playwright

url = "https://www.officedepot.com/b/teacher-planners/N-1186211"
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
            viewport={"width": 1920, "height": 1080},
        )
        page = context.new_page()
        response = page.goto(url, wait_until="domcontentloaded", timeout=15000)
        page.wait_for_timeout(3000)
        content = page.content()
        
        print(f"Status: {response.status}")
        print(f"Content length: {len(content)}")
        
        # Find product elements
        products = page.query_selector_all('[data-product-id], [data-sku], .product-card, .product-item')
        print(f"Found {len(products)} product elements")
        
        # Extract product links
        for i, prod in enumerate(products[:5]):
            links = prod.query_selector_all('a')
            for link in links:
                href = link.get_attribute('href')
                if href and '/product/' in href.lower():
                    print(f"  Product {i+1}: {href}")
                    break
        
        context.close()
        browser.close()
except Exception as e:
    print(f"Error: {type(e).__name__}: {e}")
