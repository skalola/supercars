# Commercial pilot source audit

Base evaluation commit `0a6c800eadbeec6823d066bac6a1faf194c536cd`. Audit date December 8, 2026. No provider credentials, private VINs, paid subscriptions, or live commercial writes were used.

| Source | Use in the first pilot | Qualification boundary |
| --- | --- | --- |
| [NHTSA vPIC API](https://vpic.nhtsa.dot.gov/api/) | Keep the existing cached VIN adapter and reviewed catalog resolver for manufacturer-reported factory identity. Store an absent field as unknown. | A partial decode is a discovery clue. Factory trim, engine, and drivetrain do not identify an installed assembly or approve a part. |
| [vPIC downloads](https://vpic.nhtsa.dot.gov/downloads/) | Retain as an offline VIN-decoding option if observed API quota or latency becomes a pilot issue. | NHTSA limits the standalone database to VIN decoding. No import was necessary for the initial audit. |
| [NHTSA ODI recalls](https://catalog.data.gov/dataset/nhtsas-office-of-defects-investigation-odi-recalls) | Reuse the existing model-year campaign adapter to surface safety notices for review. Link to NHTSA's [VIN recall lookup](https://www.nhtsa.gov/recalls) for vehicle-specific status. | Model-year results do not establish applicability, remedy completion, or open status for one VIN. The current adapter processes metadata internally and withholds client return pending rights and review. |
| [NHTSA manufacturer communications](https://www.nhtsa.gov/nhtsa-datasets-and-apis#manufacturer-communications) | Start from document identifiers and links. Review a specific document's applicability, revision, and permitted use before extracting a structured fact. | A publicly posted bulletin does not establish a confirmed diagnosis, maintenance interval, or complete parts list. Do not bulk-import or republish manufacturer documents in this slice. |
| [eBay Motors compatibility](https://www.developer.ebay.com/api-docs/user-guides/static/trading-user-guide/compatible-parts-api-support.html) | Reuse existing Browse offer discovery where access permits. Keep listing identity, returned qualifiers, and price and availability timestamps separate from reviewed fitment. | A marketplace or seller match is listing-scoped candidate evidence. It cannot establish installed dimensions, modified vehicle compatibility, a shop diagnosis, or complete job requirements. Production Browse access is subject to [eBay's Buy API requirements](https://developer.ebay.com/api-docs/buy/buy-requirements.html). Trading `GetItem` compatibility requires an included seller list and is subject to [marketplace and caller restrictions](https://developer.ebay.com/devzone/XML/docs/reference/ebay/GetItem.html). |

## Verified source examples

- The public vPIC documentation's [partial-VIN example](https://vpic.nhtsa.dot.gov/api/vehicles/decodevinvalues/5UXWX7C5*BA?format=json&modelyear=2011) returned a 2011 BMW X3 and flagged the VIN as incomplete. Transmission style, engine model, and brake-system type were blank. Those fields remain unknown.
- NHTSA's [documented 2012 Acura RDX model-year example](https://api.nhtsa.gov/recalls/recallsByVehicle?make=acura&model=rdx&modelYear=2012) returned two campaigns. The lookup input contains no VIN.
- eBay was reviewed against official API documentation and existing repo code. No authenticated call or account-access claim is made.
- The focused VIN decoder, VIN consensus, configuration, and fitment test suites passed 27/27. These tests establish adapter and policy behavior, not live vehicle or listing coverage.

## Minimum real pilot without a nationwide subscription

Use one owner-consented vehicle, one cooperating shop, and one documented installed assembly. Keep three evidence lanes separate: vPIC factory identity, dated installation or inspection evidence in the private configuration journal, and reviewed job/fitment evidence from a shop or manufacturer source with an explicit permitted scope. A shop-supplied schedule or one confirmed repair also needs quantities, required hardware and consumables, and applicable service prerequisites before a complete basket is possible. Acquire the current price and availability independently from a supplier or permitted listing response. Use the existing blocked internal-draft workflow until the real case passes independent review.

These public sources can support identity, notices, and sourcing. Positive fitment and complete maintenance or repair jobs still depend on adequate evidence for the selected configuration. Accept an appropriate abstention when the evidence is missing. No subscriptions, production changes, or deployments resulted from this audit.
