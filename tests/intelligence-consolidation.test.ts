import assert from "node:assert/strict";
import test from "node:test";
import { vehicleResolutionRequestSchema as vehicle } from "../modules/vehicle-resolution/domain/request-schema";
import { inquiryWindow } from "../modules/mechanic-intelligence/domain/inquiry-window";
import { convertWorkshopLength, fahrenheitToCelsius } from "../modules/mechanic-intelligence/domain/workshop-units";

test("resolution normalizes input and leaves imperfect VINs available for explanation", () => {
  assert.deepEqual(vehicle.parse({mode:"VIN",vin:"  ABC  "}), {mode:"VIN",vin:"ABC"});
  assert.deepEqual(vehicle.parse({mode:"MODEL",make:" Honda ",model:" Civic ",year:1886}), {mode:"MODEL",make:"Honda",model:"Civic",year:1886});
  for (const value of [{mode:"VIN",vin:" "},{mode:"VIN",vin:"A".repeat(33)},{mode:"VIN",vin:"ABC",year:2024},{mode:"MODEL",make:"A",model:"B",year:2201}])
    assert.equal(vehicle.safeParse(value).success,false);
});

test("both audiences keep the origin and latest two reports of the selected investigation", () => {
  const history = ["original", "older follow-up", "current measurement", "latest observation"];
  assert.deepEqual(inquiryWindow(history), [history[0],history[2],history[3]]);
  assert.deepEqual(inquiryWindow(["independent issue"]), ["independent issue"]);
  assert.deepEqual(inquiryWindow([]), []);
});

test("workshop conversions preserve direction, scale and signed temperatures", () => {
  assert.equal(convertWorkshopLength(1,"in"),25.4);
  assert.equal(convertWorkshopLength(25.4,"mm","in"),1);
  assert.equal(convertWorkshopLength(0.001,"m","cm"),0.1);
  assert.equal(fahrenheitToCelsius(-40),-40);
  assert.equal(fahrenheitToCelsius(32),0);
});
