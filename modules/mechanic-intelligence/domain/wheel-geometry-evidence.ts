import { reference } from "./mechanical-measurement-evidence";

export const wheelGeometryEvidence = {
  travel: {
    id: "rolling-distance-and-wheel-revolutions", competencyIds: ["wheel-tire-uniformity", "multi-axle-torque"],
    relationship: "For a wheel rolling without slip, turn count equals travel distance divided by effective rolling circumference. Over equal distances the smaller circumference gives more turns.",
    assumptions: ["Compare the actual rolling distances per turn under the stated conditions", "A turn-count comparison alone cannot establish driveline damage or tire compatibility"],
    source: reference("continental-rolling-circumference", "Continental", "Technical Data Book, tire measurement definitions",
      "https://www.continental-tires.com/content/dam/conti-tires-cms/continental/b2b/material-handling/brochures/Continental_Technical_Data_Book_Material_Handling_Tires.pdf.coredownload.pdf#page=15"),
  },
  rim: {
    id: "rim-runout-indicator-direction", competencyIds: ["wheel-tire-uniformity"],
    relationship: "During rotation, a change in rim radius is radial runout. Side-to-side displacement along the rotation axis is lateral runout.",
    assumptions: ["Observe the rim relative to a fixed reference during rotation", "Balance does not establish rim geometry", "Assess magnitude against the specified setup and vehicle limit"],
    source: reference("hunter-rim-runout-directions", "Hunter Engineering", "Road Force Elite GSP9700 operations manual, glossary",
      "https://www.hunter.com/globalassets/hunter/products/wheel-balancers/road-force-elite/documents/bal-rfe-ops-7118-t.pdf#page=114"),
  },
} as const;
