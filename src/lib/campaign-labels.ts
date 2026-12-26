import { CalendarHeart, Gift, GraduationCap, type LucideIcon } from "lucide-react";
import type { CampaignStatus, CampaignType, PaymentMethod, PaymentStatus, Visibility } from "@/types";

export const campaignTypes: Record<CampaignType, { label: string; plural: string; description: string; icon: LucideIcon; cover: string }> = {
  event: {
    label: "Event",
    plural: "Events",
    description: "Weddings, birthdays, graduations and ceremonies — split the budget so guests can fund what matters.",
    icon: CalendarHeart,
    cover: "/images/impano/scenes/wedding.jpg",
  },
  wishlist: {
    label: "Wishlist",
    plural: "Wishlists",
    description: "List the gifts you'd love. Friends chip in together until each one is fully funded.",
    icon: Gift,
    cover: "/images/impano/scenes/home.jpg",
  },
  personal_goal: {
    label: "Personal goal",
    plural: "Personal goals",
    description: "Education, travel, a new business or a new home — rally support for what's next.",
    icon: GraduationCap,
    cover: "/images/impano/scenes/study.jpg",
  },
};

export const eventCategories: Record<CampaignType, { value: string; label: string }[]> = {
  event: [
    { value: "wedding", label: "Wedding" },
    { value: "birthday", label: "Birthday" },
    { value: "graduation", label: "Graduation" },
    { value: "baby_shower", label: "Baby shower" },
    { value: "anniversary", label: "Anniversary" },
    { value: "traditional_ceremony", label: "Traditional ceremony" },
    { value: "housewarming", label: "Housewarming" },
    { value: "family_event", label: "Family event" },
  ],
  wishlist: [
    { value: "birthday", label: "Birthday" },
    { value: "wedding", label: "Wedding registry" },
    { value: "housewarming", label: "Housewarming" },
    { value: "baby_shower", label: "Baby shower" },
    { value: "graduation", label: "Graduation" },
    { value: "other", label: "Other" },
  ],
  personal_goal: [
    { value: "education", label: "Education" },
    { value: "travel", label: "Travel" },
    { value: "business", label: "Starting a business" },
    { value: "professional_development", label: "Professional development" },
    { value: "new_home", label: "Moving into a new home" },
    { value: "milestone", label: "Personal milestone" },
  ],
};

export function categoryLabel(type: CampaignType, value: string | null | undefined) {
  if (!value) return campaignTypes[type].label;
  return eventCategories[type].find((c) => c.value === value)?.label ?? value.replace(/_/g, " ");
}

export const statusLabels: Record<CampaignStatus, { label: string; tone: "neutral" | "success" | "warning" | "danger" | "info" }> = {
  draft: { label: "Draft", tone: "neutral" },
  active: { label: "Active", tone: "success" },
  paused: { label: "Paused", tone: "warning" },
  completed: { label: "Completed", tone: "info" },
  archived: { label: "Archived", tone: "neutral" },
  suspended: { label: "Suspended", tone: "danger" },
};

export const paymentStatusLabels: Record<PaymentStatus, { label: string; tone: "neutral" | "success" | "warning" | "danger" | "info" }> = {
  pending: { label: "Pending", tone: "warning" },
  successful: { label: "Successful", tone: "success" },
  failed: { label: "Failed", tone: "danger" },
  refunded: { label: "Refunded", tone: "neutral" },
};

export const visibilityLabels: Record<Visibility, { label: string; description: string }> = {
  public: { label: "Public", description: "Listed on Explore and open to anyone with the link." },
  unlisted: { label: "Unlisted", description: "Not listed on Explore. Only people with the link can open it." },
  private: { label: "Private", description: "Only you can see it. It cannot receive contributions." },
};

export const paymentMethodLabels: Record<PaymentMethod, { label: string; short: string; needsPhone: boolean }> = {
  mtn_momo: { label: "MTN Mobile Money", short: "MTN MoMo", needsPhone: true },
  airtel_money: { label: "Airtel Money", short: "Airtel Money", needsPhone: true },
  card: { label: "Visa / Mastercard", short: "Card", needsPhone: false },
};
