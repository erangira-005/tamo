/**
 * App-level types. Table row types come from ./database (generated from the
 * migrations); these describe the JSON returned by our database functions.
 */
import type { Database } from "./database";

export type Tables<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Row"];

export type CampaignType = "event" | "wishlist" | "personal_goal";
export type CampaignStatus = "draft" | "active" | "paused" | "completed" | "archived" | "suspended";
export type Visibility = "public" | "unlisted" | "private";
export type PaymentStatus = "pending" | "successful" | "failed" | "refunded";
export type PaymentMethod = "mtn_momo" | "airtel_money" | "card";
export type ItemType = "expense_category" | "wishlist_item";

export type Campaign = Tables<"campaigns">;
export type CampaignItem = Tables<"campaign_items">;
export type Contribution = Tables<"contributions">;
export type Transaction = Tables<"transactions">;
export type Profile = Tables<"profiles">;
export type Notification = Tables<"notifications">;

/** Returned by get_public_campaign(slug) */
export interface PublicCampaign {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  campaign_type: CampaignType;
  event_category: string | null;
  target_amount: number;
  currency: string;
  cover_image_url: string | null;
  visibility: Visibility;
  status: CampaignStatus;
  event_date: string | null;
  location: string | null;
  deadline: string | null;
  is_demo: boolean;
  verification_status: string;
  show_contributor_names: boolean;
  show_contribution_amounts: boolean;
  is_owner: boolean;
  accepts_contributions: boolean;
  organizer: { name: string | null; avatar_url: string | null } | null;
  raised_amount: number;
  contributor_count: number;
  items: PublicCampaignItem[];
  supporters: PublicSupporter[];
}

export interface PublicCampaignItem {
  id: string;
  title: string;
  description: string | null;
  item_type: ItemType;
  target_amount: number;
  image_url: string | null;
  external_product_url: string | null;
  status: "active" | "funded" | "archived";
  raised_amount: number;
  contributor_count: number;
}

export interface PublicSupporter {
  name: string;
  amount: number | null;
  message: string | null;
  item_title: string | null;
  confirmed_at: string;
}

/** Returned by list_public_campaigns() */
export interface CampaignSummary {
  slug: string;
  title: string;
  campaign_type: CampaignType;
  event_category: string | null;
  cover_image_url: string | null;
  target_amount: number;
  currency: string;
  status: CampaignStatus;
  is_demo: boolean;
  event_date: string | null;
  raised_amount: number;
  contributor_count: number;
}

/** Returned by get_receipt(reference) — only for confirmed payments */
export interface Receipt {
  reference: string;
  amount: number;
  currency: string;
  payment_method: PaymentMethod;
  is_demo: boolean;
  confirmed_at: string;
  contributor_name: string;
  is_anonymous: boolean;
  message: string | null;
  item_title: string | null;
  campaign_title: string;
  campaign_slug: string;
  thank_you_message: string | null;
  organizer_name: string | null;
}

/** Returned by get_payment_status(reference) */
export interface PaymentStatusInfo {
  reference: string;
  status: PaymentStatus;
  is_demo: boolean;
  campaign_slug: string;
  campaign_title: string;
  failure_reason: string | null;
  provider_name: string;
  created_at: string;
}
