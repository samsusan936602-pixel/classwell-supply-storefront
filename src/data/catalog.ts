import type { Category, CategoryHandle, Product, ProductMedia } from "@/commerce/types";

const imageSets: Record<CategoryHandle, string[]> = {
  "teacher-planners": [
    "photo-1456324504439-367cee3b3c32",
    "photo-1484480974693-6ca0a78fb36b",
    "photo-1506784983877-45594efa4cbe",
  ],
  "classroom-labels": [
    "photo-1499951360447-b19be8fe80f5",
    "photo-1455390582262-044cdead277a",
    "photo-1517842645767-c639042777db",
  ],
  "dry-erase-tools": [
    "photo-1517245386807-bb43f82c33c4",
    "photo-1523240795612-9a054b0db644",
    "photo-1552664730-d307ca884978",
  ],
  "classroom-organization": [
    "photo-1497366811353-6870744d04b2",
    "photo-1497215842964-222b430dc094",
    "photo-1524758631624-e2822e304c36",
  ],
  "bulletin-board-kits": [
    "photo-1503676260728-1c00da094a0b",
    "photo-1519452575417-564c1401ecc0",
    "photo-1523050854058-8df90110c9f1",
  ],
};

export const categories: Category[] = [
  { handle: "teacher-planners", name: "Teacher Planners", shortName: "Plan", description: "Weekly systems for lessons, grades, meetings, and the work only teachers see.", accent: "mint", image: imageSets["teacher-planners"][0] },
  { handle: "classroom-labels", name: "Classroom Labels", shortName: "Label", description: "Calm, legible labels that make every shelf and handoff easier to navigate.", accent: "gold", image: imageSets["classroom-labels"][0] },
  { handle: "dry-erase-tools", name: "Dry Erase Tools", shortName: "Repeat", description: "Reusable sleeves, boards, and routines for less paper and faster resets.", accent: "coral", image: imageSets["dry-erase-tools"][0] },
  { handle: "classroom-organization", name: "Classroom Organization", shortName: "Sort", description: "Teacher-controlled storage for papers, supplies, stations, and student work.", accent: "forest", image: imageSets["classroom-organization"][0] },
  { handle: "bulletin-board-kits", name: "Bulletin Board Kits", shortName: "Display", description: "Editorial display systems for calendars, learning goals, and classroom rhythms.", accent: "blue", image: imageSets["bulletin-board-kits"][0] },
];

const productNames: Record<CategoryHandle, string[]> = {
  "teacher-planners": [
    "Undated Weekly Command Planner", "The Semester Map", "Daily Desk Reset Planner", "Academic Year Lesson Planner", "Small-Group Rotation Planner", "Gradebook & Attendance Ledger", "Intervention Notes Planner", "Substitute Day Playbook", "Parent Conference Notebook", "Teacher Meeting Notes Book", "Specialist Schedule Planner", "Co-Teaching Weekly Planner", "Project-Based Learning Planner", "The Friday Review Journal", "Classroom Budget Workbook", "90-Day Teaching Focus", "Curriculum Pacing Notebook", "Field Trip Planning Folio", "Reading Conference Record", "Teacher Wellness Workday Journal",
  ],
  "classroom-labels": [
    "Calm Cabinet Label Set", "Teacher File Tab Library", "Editable Supply Bin Labels", "Magnetic Schedule Labels", "Classroom Library Genre Labels", "Turn-In Tray Label Set", "Small Group Table Tags", "Daily Drawer Date Labels", "Teacher Toolbox Labels", "Folder Subject Label Pack", "Conference Clipboard Labels", "Device Cart Number Labels", "Classroom Job Role Cards", "Prep Station Label Roll", "Reusable Nameplate Set", "Assessment File Labels", "Material Care Labels", "Substitute Binder Tabs", "Rolling Cart Label Kit", "Archive Box Label Set",
  ],
  "dry-erase-tools": [
    "Reusable Work Sleeve Set", "Magnetic Weekly Focus Board", "Teacher Checklist Clipboard", "Tabletop Directions Board", "Dry Erase Lesson Grid", "Small Group Prompt Sleeves", "Reusable Exit Ticket Board", "Magnetic Agenda Strip Set", "Desktop Conference Board", "Classroom Routine Cards", "Assessment Tracking Sleeve", "Folder-Size Practice Sleeve", "Pocket Chart Write-On Cards", "Teacher Door Message Board", "Weekly Meal & Duty Board", "Reusable Seating Map", "Magnetic Date Tile Set", "Coaching Notes Board", "Dry Erase Divider Tabs", "Planning Dashboard Folio",
  ],
  "classroom-organization": [
    "Five-Day Turn-In Sorter", "Teacher Desk Paper Station", "Modular File Crate System", "Small Group Supply Caddy", "Assessment Archive Box", "Rolling Cart Drawer Set", "Classroom Library Dividers", "Wall-Mount Folder Rack", "Teacher Mail Slot Organizer", "Absent Student Work Folder", "Project Supply Case", "Conference Clipboard Station", "Vertical Curriculum File", "Device Accessory Organizer", "Substitute Command Binder", "Flexible Station Baskets", "Lesson Materials Portfolio", "Table Team Supply Bin", "Classroom Forms Cabinet", "End-of-Term Archive Kit",
  ],
  "bulletin-board-kits": [
    "Calm Classroom Calendar Kit", "Learning Goals Display Set", "Weekly Rhythm Board Kit", "Teacher Command Center Kit", "Classroom Library Display Kit", "Small Group Rotation Display", "Attendance & Lunch Count Kit", "Family Updates Board Set", "Reading Progress Display", "Classroom Procedures Kit", "Project Timeline Display", "Seasonal Neutral Border Set", "Editable Subject Header Kit", "Mindful Work Habits Display", "Classroom Welcome Studio Kit", "Assessment Cycle Board", "Staff Collaboration Display", "Student Work Gallery System", "Daily Agenda Display Kit", "End-of-Day Reset Board",
  ],
};

const categoryMeta: Record<CategoryHandle, { prefix: string; eyebrow: string; base: number; specs: Record<string, string>; tags: string[] }> = {
  "teacher-planners": { prefix: "PLN", eyebrow: "Plan with less friction", base: 18.99, specs: { Format: "8.5 × 11 in", Binding: "Lay-flat wire", Pages: "176", Range: "Undated" }, tags: ["paper", "undated", "planning"] },
  "classroom-labels": { prefix: "LBL", eyebrow: "Give every item a home", base: 12.99, specs: { Material: "Matte write-on stock", Pack: "48 labels", Adhesive: "Repositionable", Size: "3 × 1 in" }, tags: ["labels", "write-on", "organization"] },
  "dry-erase-tools": { prefix: "DRY", eyebrow: "Reuse the routine", base: 16.99, specs: { Material: "PET dry erase surface", Pack: "6 pieces", Finish: "Low-glare", Care: "Wipe with soft cloth" }, tags: ["reusable", "dry-erase", "low-waste"] },
  "classroom-organization": { prefix: "ORG", eyebrow: "Clear the working surface", base: 24.99, specs: { Material: "Recycled polypropylene", Capacity: "Letter-size documents", Assembly: "No tools required", Care: "Wipe clean" }, tags: ["storage", "paperwork", "modular"] },
  "bulletin-board-kits": { prefix: "BRD", eyebrow: "Make the room legible", base: 22.99, specs: { Pieces: "54", Coverage: "Up to 12 linear ft", Finish: "Matte", Mounting: "Hardware not included" }, tags: ["display", "bulletin-board", "editable"] },
};

function slugify(value: string) {
  return value.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function buildMedia(category: CategoryHandle, productTitle: string, productIndex: number): ProductMedia[] {
  return imageSets[category].map((photoId, mediaIndex) => ({
    id: `${category}-${productIndex + 1}-media-${mediaIndex + 1}`,
    url: `https://images.unsplash.com/${photoId}?auto=format&fit=crop&w=1400&q=86`,
    altText: `${productTitle} shown in a calm teacher workspace, editorial reference image ${mediaIndex + 1}`,
    rightsStatus: "open-license",
    sourceUrl: `https://unsplash.com/photos/${photoId.replace("photo-", "")}`,
    photographer: "Unsplash contributor",
  }));
}

export const products: Product[] = categories.flatMap((category, categoryIndex) =>
  productNames[category.handle].map((title, productIndex) => {
    const meta = categoryMeta[category.handle];
    const price = Math.min(79.99, Number((meta.base + (productIndex % 6) * 4 + categoryIndex * 1.5).toFixed(2)));
    const handle = slugify(title);
    const skuNumber = String(productIndex + 1).padStart(3, "0");
    const colors = ["Forest", "Paper", "Soft Mint"];
    return {
      id: `${category.handle}-${productIndex + 1}`,
      handle,
      title,
      eyebrow: meta.eyebrow,
      description: `${title} is designed for adult educators who want a calmer, faster classroom setup. Its practical format keeps decisions visible without adding visual noise.`,
      category: category.handle,
      tags: [...meta.tags, colors[productIndex % colors.length].toLowerCase().replace(" ", "-")],
      options: [{ name: "Color", values: colors }],
      variants: colors.map((color, variantIndex) => ({
        id: `${handle}-${slugify(color)}`,
        sku: `CW-${meta.prefix}-${skuNumber}-${variantIndex + 1}`,
        title: color,
        price: Number((price + variantIndex * 2).toFixed(2)),
        currency: "USD" as const,
        inventoryStatus: variantIndex === 2 && productIndex % 7 === 0 ? "low-stock" as const : "in-stock" as const,
        optionValues: { Color: color },
      })),
      media: buildMedia(category.handle, title, productIndex),
      specs: meta.specs,
      productAudience: "adult-educator" as const,
      complianceClassification: "general-use-adult-educator-supply",
      certificateType: "not-required" as const,
      certificateReference: null,
      sourceMetadata: { sourceType: "editorial-demo" as const, sourceUrl: "https://unsplash.com/license", lastVerifiedAt: "2026-07-14" },
    };
  }),
);
