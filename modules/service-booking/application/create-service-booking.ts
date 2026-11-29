import { createFulfillmentRequest } from "@/lib/fulfillment/service";
import { resolvePartnerContact } from "@/lib/fulfillment/partner-registry";
import { generateServiceBookingPackagePayload } from "@/lib/fulfillment/service-booking-package";
import { isValidVin } from "@/lib/market-crawlers/vin-extractor";
import { getServiceBookingFeeCents } from "@/lib/payments/payment-service";
import { isSupportedMake } from "@/lib/supported-makes";
import { serviceBookingInputSchema } from "@/lib/validation/owner-transaction-inputs";
import {
  countOwnerVehicleDocuments,
  findServiceBookingCustomer,
  findServiceBookingVehicle,
} from "../infrastructure/service-booking-repository";

export interface CreateServiceBookingInput {
  vin: string;
  serviceName: string;
  shopName: string;
  preferredDate: string;
  preferredTime: string;
  notes?: string;
  customerPhone?: string;
  depositAmount?: number;
  acceptedTerms: boolean;
}

export async function createVehicleServiceBooking(userId: string, input: CreateServiceBookingInput) {
  const bookingInput = serviceBookingInputSchema.parse(input);
  const user = await findServiceBookingCustomer(userId);
  const vehicle = await findServiceBookingVehicle(bookingInput.vin);

  if (!vehicle) throw new Error("Vehicle passport not found.");
  if (vehicle.ownerId !== userId || vehicle.status !== "CLAIMED") {
    throw new Error("Unauthorized: You do not own this claimed vehicle.");
  }
  if (!isValidVin(vehicle.vin)) {
    throw new Error("Service booking packages require a valid VIN-backed supported supercar vehicle.");
  }

  const makeName = vehicle.model.make.name;
  if (!isSupportedMake(makeName)) {
    throw new Error("Service booking packages are only supported for supported supercar makes.");
  }

  const resolvedShop = await resolvePartnerContact({ name: bookingInput.shopName, type: "SERVICE_SHOP" });
  const customerName = user?.name || user?.username || "Vehicle Owner";
  const customerEmail = user?.email;
  if (!customerEmail) throw new Error("Customer email is required to create a service booking package.");

  const shopName = resolvedShop?.name || bookingInput.shopName;
  const depositAmount = getServiceBookingFeeCents() / 100;
  const attachedDocumentCount = await countOwnerVehicleDocuments(vehicle.id, userId);
  const bookingPayload = generateServiceBookingPackagePayload({
    vin: vehicle.vin,
    year: vehicle.year,
    make: makeName,
    model: vehicle.model.name,
    currentMileage: vehicle.profile?.currentMileage || null,
    passportHealthScore: 100,
    serviceRequested: bookingInput.serviceName,
    preferredDate: bookingInput.preferredDate,
    preferredTime: bookingInput.preferredTime,
    customerName,
    customerEmail,
    customerPhone: bookingInput.customerPhone,
    shopName,
    shopEmail: resolvedShop?.email || null,
    notes: bookingInput.notes,
    attachedDocumentCount,
    depositAmount,
    termsAcceptedAt: new Date().toISOString(),
  });

  const fulfillmentRequest = await createFulfillmentRequest({
    requestType: "SERVICE_BOOKING",
    vehicleId: vehicle.id,
    buyerId: userId,
    packageTitle: `Service Appointment — ${bookingInput.serviceName}`,
    packageDescription: `Certified service appointment booking for ${vehicle.year} ${makeName} ${vehicle.model.name} at ${shopName}`,
    scopedPackageData: bookingPayload,
    partnerName: shopName,
    partnerEmail: resolvedShop?.email || null,
    partnerType: "SERVICE_SHOP",
    status: "READY_TO_SEND",
    paymentStatus: "PAYMENT_REQUIRED",
    suppressBuyerConfirmation: true,
    parties: [
      {
        partyType: "BUYER",
        userId,
        name: customerName,
        email: customerEmail,
        roleDescription: "Vehicle Passport Owner",
      },
      {
        partyType: "SERVICE_CENTER",
        name: shopName,
        email: resolvedShop?.email || undefined,
        roleDescription: "Certified Service Center",
      },
    ],
    fees: [
      {
        feeType: "SERVICE_FEE",
        amount: depositAmount,
        status: "ESTIMATED",
        description: "SUPERCAR DASH service-booking platform fee, authorized before dispatch and captured after acceptance",
      },
    ],
  });

  return {
    vin: bookingInput.vin,
    fulfillmentRequestId: fulfillmentRequest.id,
    publicTransactionToken: fulfillmentRequest.publicTransactionToken,
    status: fulfillmentRequest.status,
  };
}
