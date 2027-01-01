import type { ComponentType } from "react";
import {
  AiIcon,
  AlertsIcon,
  ConfigIcon,
  EventsIcon,
  FunnelIcon,
  IssuesIcon,
  OverviewIcon,
  PlayersIcon,
  ReportsIcon,
  RetentionIcon,
  SettingsIcon,
  SignupsIcon,
  UpdatesIcon,
} from "../components/icons/nav-icons.tsx";

export type NavItem = {
  to: string;
  label: string;
  icon: ComponentType;
  /** Unbuilt sections aren't in the sidebar; their address opens a placeholder. */
  soon?: boolean;
  /** One line for the placeholder page until the feature ships. */
  blurb: string;
  /** Which sidebar count to show next to it. */
  badge?: "issues" | "reports";
};

/** What to look at first: how the game is doing, and what broke. */
export const MAIN_NAV: NavItem[] = [
  { to: "/", label: "Overview", icon: OverviewIcon, blurb: "" },
  { to: "/issues", label: "Issues", icon: IssuesIcon, blurb: "", badge: "issues" },
  { to: "/reports", label: "Player reports", icon: ReportsIcon, blurb: "", badge: "reports" },
];

export const PLAYERS_NAV: NavItem[] = [
  { to: "/events", label: "Events", icon: EventsIcon, blurb: "" },
  { to: "/retention", label: "Retention", icon: RetentionIcon, blurb: "" },
  { to: "/players", label: "Look up a player", icon: PlayersIcon, blurb: "" },
  { to: "/signups", label: "Sign-ups", icon: SignupsIcon, blurb: "" },
];

export const RUN_NAV: NavItem[] = [
  { to: "/config", label: "Config and flags", icon: ConfigIcon, blurb: "" },
  { to: "/ai", label: "AI", icon: AiIcon, blurb: "" },
  { to: "/alerts", label: "Alerts", icon: AlertsIcon, blurb: "" },
];

const SOON_NAV: NavItem[] = [
  { to: "/funnels", label: "Funnels", icon: FunnelIcon, soon: true, blurb: "See where players drop off between any events." },
  { to: "/updates", label: "OTA updates", icon: UpdatesIcon, soon: true, blurb: "Ship Expo updates to players, with rollouts and rollback." },
];

export const SETTINGS_ITEM: NavItem = { to: "/settings", label: "Settings", icon: SettingsIcon, blurb: "" };

export const ALL_NAV = [...MAIN_NAV, ...PLAYERS_NAV, ...RUN_NAV, ...SOON_NAV, SETTINGS_ITEM];
