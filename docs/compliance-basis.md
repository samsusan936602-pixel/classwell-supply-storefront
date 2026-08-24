# Compliance basis and launch boundaries

Verified against primary government sources on 2026-07-14. This engineering record is not legal advice and does not replace review by qualified counsel for the final entity, catalog, advertising, fulfillment, or data practices.

## Colorado privacy

- The [Colorado Attorney General CPA resource](https://coag.gov/resources/colorado-privacy-act/) lists access, correction, deletion, portability, sale and targeted-advertising opt-out rights. It states that covered controllers must accept recognized universal opt-out mechanisms and generally respond to consumer requests within 45 days, with a permitted extension and notice.
- The storefront therefore exposes a persistent Your Privacy Choices entry, detects GPC, keeps advertising off, offers the rights and appeal request types, and uses plain mobile-readable disclosures.
- Production still needs verified request intake, identity verification, fulfillment, appeal, processor-contract, retention, and data-protection-assessment workflows.

## Price transparency and Colorado delivery fee

- [Colorado HB25-1090](https://leg.colorado.gov/bills/hb25-1090), effective 2026-01-01, requires clear and conspicuous disclosure of the maximum total of amounts a customer may pay, excluding government and shipping charges unless voluntarily included, plus clear disclosure of pricing information not included in that total.
- The [Colorado Department of Revenue](https://tax.colorado.gov/retail-delivery-fee-collection-and-retailer-election) states that a non-exempt retailer must either collect and separately identify the Retail Delivery Fee or elect to pay it for the customer without separately collecting it.
- The demonstration checkout labels its amount as total before tax, does not hard-code the Retail Delivery Fee, and reserves tax and fee computation for a live address-aware backend.

## Shipping promises

- The [FTC Mail, Internet, or Telephone Order Merchandise Rule](https://www.ftc.gov/legal-library/browse/rules/mail-internet-or-telephone-order-merchandise-rule) requires a reasonable basis for the advertised shipping time, or shipment within 30 days when no time is given. If shipment cannot occur on time, the seller must obtain consent to delay or refund payment for unshipped merchandise.
- Production requires inventory-backed estimates plus delay, consent, cancellation, and refund states before accepting orders.

## Commercial email

- The [FTC CAN-SPAM guide](https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business) requires accurate sender information and subject lines, ad identification where applicable, a valid postal address, a clear opt-out route, and honoring opt-outs within 10 business days.
- No email service is connected in the demo. Production launch requires the verified entity and address, sender authentication, suppression lists, and unsubscribe processing.

## Product audience and CPSC

- The [CPSC CPC guidance](https://www.cpsc.gov/Business--Manufacturing/Testing-Certification/Childrens-Product-Certificate) defines children’s products as primarily intended for children 12 or younger and explains third-party testing and CPC requirements for covered products. It also notes new certificate eFiling requirements beginning 2026-07-08 for most regulated imports.
- The launch catalog is classified and marketed for adult educators. Any product that is or may be a children’s product is blocked for separate regulatory, testing, certificate, labeling, tracking, and import review.

## Accessibility

- [DOJ web accessibility guidance](https://www.ada.gov/resources/web-guidance/) states that businesses must make online goods and services accessible and identifies WCAG as useful technical guidance.
- WCAG 2.2 AA is the engineering target. Current automated coverage includes keyboard flow, reduced motion, GPC behavior, responsive overflow at four widths, and axe scans for serious or critical findings. Manual assistive-technology and 200% zoom review remains a production gate.
