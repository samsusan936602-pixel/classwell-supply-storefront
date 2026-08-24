export const policies = {
  privacy: {
    title: "Privacy Policy",
    intro: "ADRON LAVENO respects your privacy and is committed to being clear about how information is handled across our store and customer services.",
    sections: [
      ["Information we collect", "We may collect contact, delivery, account, order, device, and customer-service information when you use ADRON LAVENO services or choose to provide it."],
      ["Sources and use", "Information may come from you, your device, your transactions, or service providers that support ADRON LAVENO. We use it to provide products and customer service, fulfill orders, protect the store, understand performance, and meet legal obligations."],
      ["Sharing and advertising", "ADRON LAVENO does not sell personal information. Where we use service providers, they may process information only to provide services on our behalf. We provide clear choices before optional analytics or advertising technologies are enabled."],
      ["Your privacy choices", "Depending on where you live, you may have rights to request access, correction, deletion, or a portable copy of your personal information, and to opt out of certain processing. Use the Privacy Choices page to manage available browser preferences."],
      ["Global Privacy Control", "When a supported browser sends a Global Privacy Control signal, ADRON LAVENO treats it as an opt-out request for applicable sale and targeted-advertising processing."],
      ["Retention and security", "We retain information only for as long as needed for the purposes described in this policy and use appropriate safeguards to protect it. No method of transmission or storage is completely secure."],
    ],
  },
  cookies: {
    title: "Cookie Notice",
    intro: "ADRON LAVENO uses essential browser storage to keep the store working and gives you control over optional measurement.",
    sections: [
      ["Essential storage", "Essential storage supports features such as the shopping cart and your privacy preferences. It is not used for cross-site advertising."],
      ["Analytics", "Optional analytics helps us understand how visitors use the store. It is enabled only when you choose to allow it."],
      ["Advertising", "Targeted advertising is off unless a future service makes it available with the choices and disclosures required by applicable law."],
      ["Change your choice", "Use Your Privacy Choices at any time to update optional browser preferences. Clearing browser storage may reset saved choices."],
    ],
  },
  terms: {
    title: "Terms of Use",
    intro: "These terms govern your use of the ADRON LAVENO website, catalog, and customer services.",
    sections: [
      ["Using the site", "Please use the site lawfully and do not interfere with its security, availability, or the experience of other visitors."],
      ["Product information and pricing", "We aim to present product descriptions, images, and prices clearly. Availability, product details, delivery options, and the final order total are confirmed during checkout."],
      ["Orders", "A purchase is accepted only after ADRON LAVENO confirms the order. We may correct errors in product information, availability, or pricing before confirmation and will communicate the available next steps."],
      ["Intellectual property", "The ADRON LAVENO name, site design, and original content are protected by applicable intellectual-property laws. Third-party marks and content remain the property of their respective owners."],
      ["Updates", "We may update these terms when the site or applicable requirements change. Continued use after an update means you accept the revised terms."],
    ],
  },
  shipping: {
    title: "Shipping Policy",
    intro: "ADRON LAVENO is designed to make delivery options, timing, and costs easy to understand before you place an order.",
    sections: [
      ["Processing and delivery", "Standard delivery estimates are shown with the order experience. Delivery timing may vary by destination, item availability, carrier conditions, and order volume."],
      ["Shipping cost", "Available shipping options and charges are shown before you complete your order. Free-shipping offers, when available, are shown in the cart and at checkout."],
      ["Delays", "If an order cannot be shipped within the stated timeframe, we will provide an update, a revised shipment date where available, and clear options to continue or cancel the order."],
      ["Tracking and delivery", "When tracking is available, it is shared after an order ships. Please review delivery details promptly and contact us with any concerns."],
    ],
  },
  returns: {
    title: "Returns & Refunds",
    intro: "We want classroom supplies to feel considered and useful from the first day of setup.",
    sections: [
      ["Return window", "Eligible items may be requested for return within 7 calendar days after delivery. Items should be unused, complete, and in their original packaging unless they are defective or incorrectly supplied."],
      ["Starting a return", "Have your order number and a brief description of the issue ready. Return instructions and any required label are provided before an item is sent back."],
      ["Refund timing", "Approved refunds are issued to the original payment method after the return is received and inspected. Processing times may vary by payment provider."],
      ["Damaged or incorrect items", "Please report transit damage or an incorrect item promptly. Photos can help us review and resolve the issue quickly."],
      ["Non-returnable items", "Any item-specific exclusions are disclosed on the relevant product page before purchase. Nothing in this policy limits rights provided by applicable law."],
    ],
  },
  accessibility: {
    title: "Accessibility Statement",
    intro: "ADRON LAVENO is designed to support clear, inclusive classroom shopping experiences.",
    sections: [
      ["Our approach", "We work toward WCAG 2.2 Level AA and build with semantic structure, keyboard access, visible focus, responsive reflow, text alternatives, and reduced-motion support."],
      ["Ongoing improvement", "Accessibility is an ongoing practice. We review the experience across browsers, devices, assistive technologies, zoom levels, and input methods as the store evolves."],
      ["Feedback", "If you encounter a barrier while using ADRON LAVENO, please use the available support channel so we can review the experience."],
    ],
  },
  "product-care": {
    title: "Warranty & Product Care",
    intro: "A little care helps classroom supplies stay useful through busy routines and changing spaces.",
    sections: [
      ["General care", "Keep paper goods dry, clean dry-erase surfaces with a soft cloth and compatible cleaner, and avoid overloading storage products. Follow the care information provided with each item."],
      ["Mounting", "Mounting hardware is included only when a product page says so. Choose a method suited to the wall surface, local facilities guidance, and expected load."],
      ["Warranty", "Where a product includes a warranty, its coverage, exclusions, and claim steps are provided with the relevant product information."],
      ["Adult educator use", "ADRON LAVENO supplies are selected for adult educators and classroom staff. Keep small parts and packaging under adult supervision."],
    ],
  },
  "ip-takedown": {
    title: "IP & Takedown Policy",
    intro: "ADRON LAVENO respects intellectual property and reviews reports of potentially infringing material promptly.",
    sections: [
      ["Submit a notice", "A notice should identify the protected work, the material at issue, its location on the site, the claimant's contact information, a good-faith statement, and the claimant's authority to act."],
      ["Review process", "We review reports promptly, preserve relevant information where appropriate, and restrict, remove, or restore material based on the available rights record and applicable law."],
      ["Counter-notices", "If you believe material was removed in error, provide the information needed for us to review your request and respond appropriately."],
      ["Respecting rights", "We do not remove watermarks, evade access controls, or use third-party content outside the rights available for that use."],
    ],
  },
} as const;

export type PolicyHandle = keyof typeof policies;
