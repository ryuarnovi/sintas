/**
 * @file Application Domain Types - Core entities, enums, and pricing contracts aligned with Supabase PostgreSQL schema and SINTAS MVP PRD.
 */

import type { BuyerSegmentId, CommodityId, Grade } from "./landing";

export type { BuyerSegmentId, CommodityId, Grade };

export type UserRole = "farmer" | "buyer" | "admin";

export type VerificationStatus = "pending" | "verified" | "rejected";

export type LotStatus =
  | "draft"
  | "graded"
  | "published"
  | "ordered"
  | "completed"
  | "rejected"
  | "expired";

export type OrderStatus =
  | "pending_farmer"
  | "awaiting_buyer_photo_confirm"
  | "pending_payment"
  | "paid"
  | "accepted"
  | "rejected"
  | "cancelled";

export type PaymentStatus = "pending" | "paid" | "expired" | "failed" | "refunded";

export type DeliveryMethod = "pickup" | "farmer_delivery";

export type InspectionDecision = "accepted" | "rejected";

export type HarvestRecommendation = "PANEN_SEKARANG" | "TUNDA_PANEN";

export type StorageCondition = "cold_storage" | "shaded_room" | "open_heat";

export type GradePriceSchedule = Readonly<Record<Grade, number>>;

export interface GradePriceLadderStep {
  readonly grade: Grade;
  readonly pricePerKg: number;
  readonly multiplier: number;
  readonly relation: "higher" | "current" | "downcase";
}

export interface PriceBreakdown {
  readonly referencePricePerKg: number;
  readonly gradeMultiplier: number;
  readonly freshnessDiscount: number;
  readonly supplyFactor: number;
  readonly buyerPricePerKg: number;
  readonly deliveryEstimatePerKg: number;
  readonly platformFeePerKg: number;
  readonly riskReservePerKg: number;
  readonly netFarmerPricePerKg: number;
  readonly floorPricePerKg: number;
  readonly recommendedPricePerKg: number;
  readonly recommendation: HarvestRecommendation;
  readonly marginAboveFloorPerKg: number;
}

export interface UserProfile {
  readonly id: string;
  readonly role: UserRole;
  readonly fullName: string;
  readonly farmerGroup: string | null;
  readonly buyerSegment: BuyerSegmentId | null;
  readonly verificationStatus: VerificationStatus;
  readonly aiQuotaMonthly: number;
  readonly aiQuotaUsed: number;
  readonly avatarPath: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ProfileContact {
  readonly profileId: string;
  readonly phone: string | null;
  readonly whatsappNumber: string | null;
  readonly notes: string | null;
  readonly bankName: string | null;
  readonly bankAccountNumber: string | null;
  readonly bankAccountHolder: string | null;
  readonly qrisImagePath: string | null;
  readonly updatedAt: string;
}

export interface SellerLocation {
  readonly id: string;
  readonly ownerId: string;
  readonly label: string;
  readonly lng: number;
  readonly lat: number;
  readonly regency: string;
  readonly district: string | null;
  readonly addressNote: string | null;
  readonly isPrimary: boolean;
  readonly createdAt: string;
}

export interface CommodityRubric {
  readonly version: string;
  readonly criteriaByGrade: Readonly<Record<Grade, string>>;
  readonly rejectionHints: readonly string[];
}

export interface Commodity {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly defaultFloorCostPerKg: number;
  readonly defaultDeliveryPerKg: number;
  readonly shelfLifeHours: Readonly<Record<Grade, number>>;
  readonly gradingRubric: CommodityRubric;
  readonly isActive: boolean;
}

export interface HarvestLotRecord {
  readonly id: string;
  readonly code: string;
  readonly farmerId: string;
  readonly commodityId: string;
  readonly locationId: string;
  readonly variety: string | null;
  readonly initialWeightKg: number;
  readonly availableWeightKg: number;
  readonly harvestedAt: string;
  readonly storageCondition: StorageCondition;
  readonly currentGrade: Grade | null;
  readonly remainingFreshHours: number | null;
  readonly recommendedPricePerKg: number | null;
  readonly floorPricePerKg: number | null;
  readonly finalPricePerKg: number | null;
  readonly priceBreakdown: PriceBreakdown | null;
  readonly gradePriceSchedule: GradePriceSchedule | null;
  readonly nextGradeAt: string | null;
  readonly autoPriceAgreedAt: string | null;
  readonly lastGradeUpdatedAt: string | null;
  readonly status: LotStatus;
  readonly publishedAt: string | null;
  readonly expiresAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface OrderRecord {
  readonly id: string;
  readonly orderCode: string;
  readonly lotId: string;
  readonly buyerId: string;
  readonly farmerId: string;
  readonly quantityKg: number;
  readonly unitPricePerKg: number;
  readonly totalAmount: number;
  readonly buyerNote: string | null;
  readonly status: OrderStatus;
  readonly paymentDueAt: string | null;
  readonly confirmedAt: string | null;
  readonly paidAt: string | null;
  readonly completedAt: string | null;
  readonly createdAt: string;
}

export interface InspectionRecord {
  readonly id: string;
  readonly orderId: string;
  readonly inspectorId: string;
  readonly decision: InspectionDecision;
  readonly reasonCode: string | null;
  readonly notes: string | null;
  readonly photoPaths: readonly string[];
  readonly createdAt: string;
}
