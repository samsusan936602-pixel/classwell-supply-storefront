from dataclasses import replace
from pathlib import Path

import pytest

from scripts.catalog.crawler.models import FieldValue, Provenance
from scripts.catalog.crawler.normalize import evaluate_completeness
from scripts.catalog.crawler.parser import parse_product_page


def test_prefers_richer_product_json_ld_over_earlier_minimal_product() -> None:
    html = """
    <html><head>
      <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "Product",
        "name": "Carson Classroom Label Set",
        "image": "https://cdn.supplier.example/images/labels-preview.jpg",
        "offers": {"@type": "Offer", "price": "9.99", "priceCurrency": "USD"}
      }
      </script>
      <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "Product",
        "name": "Carson Classroom Label Set - 6 Pack",
        "description": "Six durable labels for classroom organization.",
        "brand": {"@type": "Brand", "name": "Carson Dellosa Education"},
        "sku": "CD-120000",
        "gtin13": "9781644720000",
        "image": "https://cdn.supplier.example/images/labels-full.jpg",
        "additionalProperty": {"name": "Dimensions", "value": "12 x 9 in"},
        "offers": {"@type": "Offer", "price": "18.99", "priceCurrency": "USD"}
      }
      </script>
    </head><body></body></html>
    """

    product = parse_product_page("https://supplier.example/products/labels", html)

    assert product.brand.value == "Carson Dellosa Education"
    assert product.sku.value == "CD-120000"
    assert product.gtin.value == "9781644720000"
    assert product.price.value == 18.99
    assert product.currency.value == "USD"
    assert product.specifications["dimensions"].value == "12 x 9 in"
    assert product.image_urls == ("https://cdn.supplier.example/images/labels-full.jpg",)


def test_prefers_price_bearing_offer_from_product_offer_array() -> None:
    html = """
    <html><head><script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@type": "Product",
      "name": "Carson Classroom Label Set",
      "brand": {"@type": "Brand", "name": "Carson Dellosa Education"},
      "sku": "CD-120000",
      "offers": [
        {"@type": "Offer", "availability": "https://schema.org/InStock"},
        {"@type": "Offer", "price": "19.99", "priceCurrency": "USD"}
      ]
    }
    </script></head><body></body></html>
    """

    product = parse_product_page("https://supplier.example/products/labels", html)

    assert product.title.value == "Carson Classroom Label Set"
    assert product.brand.value == "Carson Dellosa Education"
    assert product.sku.value == "CD-120000"
    assert product.price.value == 19.99
    assert product.currency.value == "USD"


def test_extracts_first_party_header_brand_and_title_category_for_static_product_markup() -> None:
    html = """
    <html><body itemscope itemtype="https://schema.org/Product">
      <header><img class="logo" alt="Didax Inc." title="Didax Inc."></header>
      <main class="product-info-main">
        <h1 itemprop="name">Dry Erase Lapboards, Set of 30</h1>
        <div itemprop="sku">211978W</div>
        <span itemprop="offers" itemscope itemtype="https://schema.org/Offer">
          <meta itemprop="price" content="69.99"><meta itemprop="priceCurrency" content="USD">
        </span>
      </main>
    </body></html>
    """

    product = parse_product_page("https://www.didax.com/dry-erase-lapboards.html", html)

    assert product.brand.value == "Didax Inc."
    assert product.category.value == "dry-erase-tools"
    assert product.audience.value == "teachers"


@pytest.mark.parametrize(
    "title",
    [
        "Classroom Paper Baskets - 6 Pack",
        "Plastic Trays - 6 Pack",
    ],
)
def test_maps_organization_container_titles_to_classroom_organization(title: str) -> None:
    html = f"""
    <html><body itemscope itemtype="https://schema.org/Product">
      <h1>{title}</h1>
    </body></html>
    """

    product = parse_product_page("https://supplier.example/products/containers", html)

    assert product.category.value == "classroom-organization"
    assert product.audience.value in {"teachers", "classroom teachers"}


@pytest.mark.parametrize("title", ["True to You Name Tags", "Classroom Desk Nameplates"])
def test_maps_name_tag_and_nameplate_titles_to_classroom_labels(title: str) -> None:
    html = f"""
    <html><body itemscope itemtype="https://schema.org/Product">
      <h1>{title}</h1>
    </body></html>
    """

    product = parse_product_page("https://supplier.example/products/name-tags", html)

    assert product.category.value == "classroom-labels"
    assert product.audience.value in {"teachers", "classroom teachers"}


def test_maps_teacher_plan_book_title_to_teacher_planners() -> None:
    html = """
    <html><body itemscope itemtype="https://schema.org/Product">
      <h1>Cool for School Teacher Plan Book</h1>
    </body></html>
    """

    product = parse_product_page("https://supplier.example/products/plan-book", html)

    assert product.category.value == "teacher-planners"
    assert product.audience.value == "teachers"


def test_prioritizes_lesson_plan_title_over_board_keyword() -> None:
    html = """
    <html><body itemscope itemtype="https://schema.org/Product">
      <h1>Chalkboard Brights Lesson Plan and Record Book</h1>
    </body></html>
    """

    product = parse_product_page("https://supplier.example/products/lesson-plan", html)

    assert product.category.value == "teacher-planners"


def test_extracts_explicit_product_open_graph_metadata_when_heading_is_empty() -> None:
    html = """
    <html><head>
      <meta property="og:title" content="Double-Sided Magnetic Dry-Erase Boards, Set of 5">
      <meta property="product:brand" content="Teacher Created Resources">
      <meta property="product:retailer_item_id" content="735206">
      <meta property="product:price:amount" content="31.99">
      <meta property="product:price:currency" content="USD">
    </head><body itemscope itemtype="https://schema.org/Product"><h1></h1></body></html>
    """

    product = parse_product_page("https://supplier.example/products/boards", html)

    assert product.title.value == "Double-Sided Magnetic Dry-Erase Boards, Set of 5"
    assert product.brand.value == "Teacher Created Resources"
    assert product.sku.value == "735206"
    assert product.price.value == 31.99
    assert product.currency.value == "USD"
    assert product.specifications["quantity"].value == "5"


def test_extracts_open_graph_price_metadata() -> None:
    html = """
    <html><head>
      <meta property="og:price:amount" content="9.99">
      <meta property="og:price:currency" content="USD">
    </head><body itemscope itemtype="https://schema.org/Product"></body></html>
    """

    product = parse_product_page("https://supplier.example/products/board", html)

    assert product.price.value == 9.99
    assert product.currency.value == "USD"


def test_extracts_explicit_named_div_product_specifications() -> None:
    html = """
    <html><body>
      <h1>Classroom Storage Baskets</h1>
      <div id="specifications">
      <div class="specification">
        <div class="specificationname">Assembly Required</div>
        <div class="specificationvalue">No</div>
      </div>
      </div>
    </body></html>
    """

    product = parse_product_page("https://supplier.example/products/baskets", html)

    assert product.specifications["assembly required"].value == "No"


def test_extracts_page_count_from_explicit_standalone_list_item() -> None:
    html = """
    <html><body itemscope itemtype="https://schema.org/Product">
      <h1>Lesson Planner</h1>
      <ul><li>112 pages</li></ul>
    </body></html>
    """

    product = parse_product_page("https://supplier.example/products/planner", html)

    assert product.specifications["page count"].value == "112 pages"


def test_extracts_explicit_json_ld_sku_specs_price_and_variants_first() -> None:
    html = Path("tests/crawler/fixtures/product-page.html").read_text(encoding="utf-8")
    product = parse_product_page("https://supplier.example/products/planner", html)

    assert product.title.value == "Weekly Lesson Planner"
    assert product.brand.value == "Classroom Paper Co."
    assert product.sku.value == "PLAN-001"
    assert product.price.value == 24.99
    assert product.currency.value == "USD"
    assert product.specifications["dimensions"].value == "12 x 9 in"
    assert product.variants[0].sku.value == "PLAN-001-BLUE"
    assert product.category.value == "teacher-planners"
    assert product.audience.value == "teachers"
    assert product.sku.provenance is Provenance.OBSERVED
    assert product.specifications["dimensions"].provenance is Provenance.OBSERVED
    assert product.variants[0].sku.provenance is Provenance.OBSERVED
    assert product.category.provenance is Provenance.OBSERVED
    assert product.audience.provenance is Provenance.OBSERVED
    assert product.candidate_id.provenance is Provenance.GENERATED
    assert evaluate_completeness(product).reasons == ()


def test_static_fallback_ignores_product_looking_footer_without_product_root() -> None:
    html = Path("tests/crawler/fixtures/hostile-footer-product-page.html").read_text(encoding="utf-8")
    product = parse_product_page("https://supplier.example/products/footer", html)

    assert product.title is None
    assert product.sku is None
    assert product.specifications == {}
    assert "missing-identifier" in evaluate_completeness(product).reasons
    assert "missing-specification" in evaluate_completeness(product).reasons


def test_rejects_static_page_without_identifier_or_concrete_specification() -> None:
    html = Path("tests/crawler/fixtures/incomplete-product-page.html").read_text(encoding="utf-8")
    product = parse_product_page("https://supplier.example/products/incomplete", html)

    assert product.title.value == "Reusable Classroom Labels"
    assert product.price.value == 12.50
    assert set(evaluate_completeness(product).reasons) == {
        "missing-identifier",
        "missing-specification",
    }


def test_extracts_package_quantity_from_title_with_descriptors() -> None:
    html = """
    <html><head><script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@type": "Product",
      "name": "Magnetic Demonstration Kit - 1 dry erase board, 50 magnets",
      "sku": "MAG-KIT-001",
      "category": "dry-erase-tools",
      "audience": "teachers",
      "offers": {"@type": "Offer", "price": "24.99", "priceCurrency": "USD"}
    }
    </script></head><body>
      <article itemscope itemtype="https://schema.org/Product">
        <h1>Magnetic Demonstration Kit - 1 dry erase board, 50 magnets</h1>
      </article>
    </body></html>
    """

    product = parse_product_page("https://supplier.example/products/magnetic-kit", html)

    assert product.specifications["quantity"].value == "1"
    assert product.specifications["quantity"].provenance is Provenance.OBSERVED
    assert "missing-specification" not in evaluate_completeness(product).reasons


def test_extracts_title_quantity_without_static_product_root() -> None:
    html = """
    <html><head><script type="application/ld+json">
    {"@context": "https://schema.org", "@type": "Product",
     "name": "Magnetic Kit - 1 dry erase board"}
    </script></head><body>
      <h1>Magnetic Kit - 1 dry erase board</h1>
    </body></html>
    """

    product = parse_product_page("https://supplier.example/products/magnetic-kit", html)

    assert product.specifications["quantity"].value == "1"
    assert product.specifications["quantity"].provenance is Provenance.OBSERVED


def test_extracts_dimensions_with_unicode_inches_from_explicit_description() -> None:
    html = """
    <html><body itemscope itemtype="https://schema.org/Product">
      <h1>Magnetic Dry-Erase Multiplication Grid</h1>
      <div itemprop="description">Durable magnet measures 23\u201d x 24\u201d.</div>
    </body></html>
    """

    product = parse_product_page("https://supplier.example/products/grid", html)

    assert product.specifications["dimensions"].value == '23" x 24"'


def test_extracts_explicit_page_count_from_product_description() -> None:
    html = """
    <html><body itemscope itemtype="https://schema.org/Product">
      <h1>Teacher Lesson Planner</h1>
      <div itemprop="description">Includes a student roster and 112 pages.</div>
    </body></html>
    """

    product = parse_product_page("https://supplier.example/products/planner", html)

    assert product.specifications["page count"].value == "112 pages"


def test_extracts_pack_quantity_from_bare_json_ld_title() -> None:
    html = """
    <html><head><script type="application/ld+json">
    {"@context": "https://schema.org", "@type": "Product",
     "name": "Classroom Book Holders - 6 Pack"}
    </script></head><body>
      <h1>Classroom Book Holders - 6 Pack</h1>
    </body></html>
    """

    product = parse_product_page("https://supplier.example/products/book-holders", html)

    assert product.specifications["quantity"].value == "6"
    assert "missing-specification" not in evaluate_completeness(product).reasons


@pytest.mark.parametrize(
    ("title", "quantity"),
    [
        ("Classroom Stacking Bins - 12 bins", "12"),
        ("Library On Wheels Cart With Small Tubs - 18 small tubs", "18"),
    ],
)
def test_extracts_organization_quantity_from_bare_json_ld_title(title: str, quantity: str) -> None:
    html = f"""
    <html><head><script type="application/ld+json">
    {{"@context": "https://schema.org", "@type": "Product", "name": "{title}"}}
    </script></head><body>
      <h1>{title}</h1>
    </body></html>
    """

    product = parse_product_page("https://supplier.example/products/organization", html)

    assert product.specifications["quantity"].value == quantity
    assert product.specifications["quantity"].provenance is Provenance.OBSERVED


@pytest.mark.parametrize(
    ("title", "quantity"),
    [
        ("Classroom Bin - 1 bin", "1"),
        ("Classroom Tub - 1 tub", "1"),
        ("Classroom Basket - 1 basket", "1"),
        ("Classroom Baskets - 2 baskets", "2"),
        ("Classroom Holder - 3 holder", "3"),
        ("Classroom Holders - 4 holders", "4"),
        ("Classroom Tray - 5 tray", "5"),
        ("Classroom Trays - 6 trays", "6"),
        ("Classroom Cart - 7 cart", "7"),
        ("Classroom Carts - 8 carts", "8"),
    ],
)
def test_extracts_organization_quantity_for_singular_and_plural_nouns(title: str, quantity: str) -> None:
    html = f"""
    <html><body>
      <article data-product-detail>
        <h1>{title}</h1>
      </article>
    </body></html>
    """

    product = parse_product_page("https://supplier.example/products/organization", html)

    assert product.specifications["quantity"].value == quantity


def test_extracts_package_quantity_without_title_delimiter() -> None:
    html = """
    <html><body>
      <article data-product-detail>
        <h1>Magnetic Kit 1 dry erase board</h1>
      </article>
    </body></html>
    """

    product = parse_product_page("https://supplier.example/products/magnetic-kit", html)

    assert product.specifications["quantity"].value == "1"


def test_does_not_extract_quantity_from_reset_of_title() -> None:
    html = """
    <html><body>
      <article data-product-detail>
        <h1>Magnetic Kit reset of 3 magnets</h1>
      </article>
    </body></html>
    """

    product = parse_product_page("https://supplier.example/products/magnetic-kit", html)

    assert "quantity" not in product.specifications


@pytest.mark.parametrize(
    "title",
    [
        "Magnetic Kit reset of 12 magnets",
        "Magnetic Kit reset of 123 magnets",
        "Magnetic Kit reset of - 12 magnets",
        "Magnetic Kit reset-of 12 magnets",
        "Magnetic Kit reset - of 12 magnets",
        "Model X12 magnets",
        "Item 2x3 magnets",
        "Classroom Book Holders - 6 Package",
        "Classroom Book Holders - X6 Pack",
        "Classroom X_6 Pack",
        "Classroom X_6 bins",
        "ModelX-6 bins",
        "SKU,6 trays",
        "Classroom é6 baskets",
        "Classroom \u0915\u093c6 tubs",
        "Classroom é6 Pack",
        "Classroom e\u03016 Pack",
        "Classroom \u0915\u093c6 Pack",
    ],
)
def test_does_not_extract_quantity_from_embedded_count_token(title: str) -> None:
    html = f"""
    <html><body>
      <article data-product-detail>
        <h1>{title}</h1>
      </article>
    </body></html>
    """

    product = parse_product_page("https://supplier.example/products/magnetic-kit", html)

    assert "quantity" not in product.specifications


@pytest.mark.parametrize(
    ("title", "quantity"),
    [
        ("Pack of 12 magnets", "12"),
        ("Bundle of 1 dry erase board", "1"),
    ],
)
def test_extracts_quantity_from_valid_of_title(title: str, quantity: str) -> None:
    html = f"""
    <html><body>
      <article data-product-detail>
        <h1>{title}</h1>
      </article>
    </body></html>
    """

    product = parse_product_page("https://supplier.example/products/magnetic-kit", html)

    assert product.specifications["quantity"].value == quantity


def test_extracts_quantity_from_set_of_title() -> None:
    html = """
    <html><body>
      <article data-product-detail>
        <h1>Magnetic Kit - Set of 3 magnets</h1>
      </article>
    </body></html>
    """

    product = parse_product_page("https://supplier.example/products/magnetic-kit", html)

    assert product.specifications["quantity"].value == "3"


def test_does_not_extract_quantity_from_noun_prefix_in_title() -> None:
    html = """
    <html><body>
      <article data-product-detail>
        <h1>Magnetic Kit - 1 boardwalk</h1>
      </article>
    </body></html>
    """

    product = parse_product_page("https://supplier.example/products/magnetic-kit", html)

    assert "quantity" not in product.specifications


def test_does_not_extract_quantity_with_nonalphabetic_descriptor() -> None:
    html = """
    <html><body>
      <article data-product-detail>
        <h1>Magnetic Kit - 1 dry_erase board</h1>
      </article>
    </body></html>
    """

    product = parse_product_page("https://supplier.example/products/magnetic-kit", html)

    assert "quantity" not in product.specifications


def test_completeness_uses_stable_reasons_for_missing_or_unrecognized_facts() -> None:
    product = parse_product_page(
        "https://supplier.example/products/unknown",
        "<html><body><p>Unspecified product</p></body></html>",
    )

    assert evaluate_completeness(product).reasons == (
        "missing-title",
        "missing-brand",
        "missing-identifier",
        "missing-specification",
        "missing-price",
        "missing-currency",
        "unknown-category",
        "unknown-audience",
    )


@pytest.mark.parametrize("audience", ["students", "classrooms"])
def test_rejects_non_adult_educator_audience(audience: str) -> None:
    html = Path("tests/crawler/fixtures/product-page.html").read_text(encoding="utf-8")
    product = parse_product_page("https://supplier.example/products/planner", html)
    non_adult_product = replace(
        product,
        audience=FieldValue(audience, Provenance.OBSERVED, product.source_url),
    )

    assert "unknown-audience" in evaluate_completeness(non_adult_product).reasons


def test_generated_supplier_fact_is_not_a_complete_candidate() -> None:
    html = Path("tests/crawler/fixtures/product-page.html").read_text(encoding="utf-8")
    product = parse_product_page("https://supplier.example/products/planner", html)
    generated_category = replace(
        product,
        category=FieldValue("teacher-planners", Provenance.GENERATED, product.source_url),
    )

    assert "generated-supplier-fact" in evaluate_completeness(generated_category).reasons


def test_explicit_json_ld_zero_price_wins_over_scoped_static_price() -> None:
    fixture = Path("tests/crawler/fixtures/product-page.html").read_text(encoding="utf-8")
    html = fixture.replace('"price": "24.99"', '"price": 0')
    product = parse_product_page("https://supplier.example/products/zero-price", html)

    assert product.price.value == 0.0
    assert "invalid-price" in evaluate_completeness(product).reasons


@pytest.mark.parametrize(
    ("price", "reason"),
    [
        (0.0, "invalid-price"),
        (float("nan"), "invalid-price"),
        (9.98, "price-outside-launch-range"),
        (80.0, "price-outside-launch-range"),
    ],
)
def test_rejects_nonpositive_nonfinite_and_out_of_launch_range_prices(price: float, reason: str) -> None:
    html = Path("tests/crawler/fixtures/product-page.html").read_text(encoding="utf-8")
    product = parse_product_page("https://supplier.example/products/planner", html)
    price_product = replace(
        product,
        price=FieldValue(price, Provenance.OBSERVED, product.source_url),
    )

    assert reason in evaluate_completeness(price_product).reasons


def test_extracts_only_explicit_image_urls() -> None:
    html = """
    <html><head><script type=\"application/ld+json\">
    {\"@context\": \"https://schema.org\", \"@type\": \"Product\", \"name\": \"Planner\",
     \"image\": [\"https://cdn.supplier.example/planner-1.jpg\",
                {\"@type\": \"ImageObject\", \"contentUrl\": \"https://cdn.supplier.example/planner-2.jpg\"}]}
    </script></head><body>
    <article itemscope itemtype=\"https://schema.org/Product\">
      <img itemprop=\"image\" src=\"https://cdn.supplier.example/planner-3.jpg\" alt=\"Planner\">
    </article></body></html>
    """
    product = parse_product_page("https://supplier.example/products/planner", html)

    assert product.image_urls == (
        "https://cdn.supplier.example/planner-1.jpg",
        "https://cdn.supplier.example/planner-2.jpg",
        "https://cdn.supplier.example/planner-3.jpg",
    )


def test_extracts_focused_image_gallery_urls() -> None:
    html = """
    <html><head><script type="application/ld+json">
    {"@context": "https://schema.org", "@type": "Product", "name": "Planner",
     "image": "https://cdn.reallygoodstuff.com/images/planner-thumbnail-100x100.jpg"}
    </script></head><body>
      <img class="focused-image" src="https://cdn.reallygoodstuff.com/images/planner-1-thumbnail-100x100.jpg"
           data-zoom-image="https://cdn.reallygoodstuff.com/images/planner-1-645Wx645H.jpg">
      <img class="focused-image" src="https://cdn.reallygoodstuff.com/images/planner-2-645Wx645H.jpg">
      <img class="focused-image" src="https://cdn.reallygoodstuff.com/images/planner-3-645Wx645H.jpg">
    </body></html>
    """
    product = parse_product_page("https://www.reallygoodstuff.com/products/planner", html)

    assert "https://cdn.reallygoodstuff.com/images/planner-1-645Wx645H.jpg" in product.image_urls
    assert "https://cdn.reallygoodstuff.com/images/planner-2-645Wx645H.jpg" in product.image_urls
    assert "https://cdn.reallygoodstuff.com/images/planner-3-645Wx645H.jpg" in product.image_urls


def test_extracts_scoped_definition_list_specs_and_thumbnail_links() -> None:
    html = """
    <html><head><script type="application/ld+json">
    {"@context": "https://schema.org", "@type": "Product",
     "name": "Fairy Tale Forest Teacher Planner", "sku": "105059",
     "brand": {"name": "Carson Dellosa Education"},
     "offers": {"price": "17.99", "priceCurrency": "USD"}}
    </script></head><body>
      <section class="productView">
        <h1>Fairy Tale Forest Teacher Planner</h1>
        <dl>
          <dt class="productView-info-name productView-info-name--page"></dt>
          <dd class="productView-info-value productView-info-value--page">128 pages, 116 stickers</dd>
        </dl>
        <div class="productView-thumbnails">
          <a data-image-gallery-item href="https://cdn.supplier.example/products/105059/1.jpg">One</a>
          <a data-image-gallery-item href="https://cdn.supplier.example/products/105059/2.jpg">Two</a>
          <a data-image-gallery-item href="https://cdn.supplier.example/products/105059/3.jpg">Three</a>
        </div>
      </section>
    </body></html>
    """

    product = parse_product_page("https://supplier.example/products/105059", html)

    assert product.specifications["page count"].value == "128 pages, 116 stickers"
    assert product.image_urls == (
        "https://cdn.supplier.example/products/105059/1.jpg",
        "https://cdn.supplier.example/products/105059/2.jpg",
        "https://cdn.supplier.example/products/105059/3.jpg",
    )


def test_extracts_explicit_magento_gallery_image_urls() -> None:
    html = """
    <html><body itemscope itemtype="https://schema.org/Product">
      <script type="text/x-magento-init">
      {"[data-gallery-role=gallery-placeholder]": {"mage/gallery/gallery": {
        "data": [
          {"img": "https:\\/\\/cdn.supplier.example\\/products\\/planner-1.jpg"},
          {"img": "https:\\/\\/cdn.supplier.example\\/products\\/planner-2.jpg"},
          {"img": "https:\\/\\/cdn.supplier.example\\/products\\/planner-3.jpg"}
        ]
      }}}
      </script>
    </body></html>
    """

    product = parse_product_page("https://supplier.example/products/planner", html)

    assert product.image_urls == (
        "https://cdn.supplier.example/products/planner-1.jpg",
        "https://cdn.supplier.example/products/planner-2.jpg",
        "https://cdn.supplier.example/products/planner-3.jpg",
    )


def test_image_gallery_attributes_ignore_missing_values_and_keep_explicit_urls() -> None:
    html = """
    <html><body>
      <img data-src>
      <img data-image>
      <img data-zoom>
      <img data-src="https://cdn.supplier.example/images/planner-detail.jpg">
    </body></html>
    """

    product = parse_product_page("https://supplier.example/products/planner", html)

    assert product.image_urls == ("https://cdn.supplier.example/images/planner-detail.jpg",)


def test_prioritizes_explicit_larger_gallery_renditions_for_image_audit() -> None:
    html = """
    <html><body>
      <img data-src="https://cdn.supplier.example/images/products/515x515/board.jpg">
      <img data-src="https://cdn.supplier.example/images/products/515x515/board_1.jpg">
      <img data-src="https://cdn.supplier.example/images/products/1000x1000/board.jpg">
      <img data-src="https://cdn.supplier.example/images/products/1000x1000/board_1.jpg">
    </body></html>
    """

    product = parse_product_page("https://supplier.example/products/board", html)

    assert product.image_urls[:2] == (
        "https://cdn.supplier.example/images/products/1000x1000/board.jpg",
        "https://cdn.supplier.example/images/products/1000x1000/board_1.jpg",
    )


def test_image_urls_stay_empty_when_no_explicit_media_exists() -> None:
    html = "<html><body><article data-product-detail><h1>Planner</h1></article></body></html>"
    product = parse_product_page("https://supplier.example/products/planner", html)

    assert product.image_urls == ()


def test_extract_product_links_returns_only_same_domain_product_pages() -> None:
    from scripts.catalog.crawler.parser import extract_product_links

    html = """
    <html><body>
      <a href="/products/weekly-planner">Planner</a>
      <a href="/products/label-pack-blue">Labels</a>
      <a href="https://other.example/steal">External</a>
      <a href="/cart">Cart</a>
      <a href="/search?q=planner">Search</a>
      <a href="/about">About</a>
      <a href="/products/dry-erase-marker-set">Dry Erase</a>
    </body></html>
    """
    links = extract_product_links("https://supplier.example/category", html)

    assert links == (
        "https://supplier.example/products/weekly-planner",
        "https://supplier.example/products/label-pack-blue",
        "https://supplier.example/products/dry-erase-marker-set",
    )


def test_extract_product_links_respects_max_limit() -> None:
    from scripts.catalog.crawler.parser import extract_product_links

    links_html = "".join(f'<a href="/products/item-{i}">Item {i}</a>' for i in range(10))
    links = extract_product_links("https://supplier.example/catalog", links_html, max_links=3)

    assert len(links) == 3
