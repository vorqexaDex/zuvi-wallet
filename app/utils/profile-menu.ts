import { FileText, Gift, Headphones, Settings2, ShieldCheck } from "lucide-react";

// Shared by the Profile page and the side panel.
export const PROFILE_MENU = [
  { to: "manage", label: "Manage account", Icon: Settings2 },
  { to: "referral", label: "Invite friends", Icon: Gift },
  { to: "security", label: "Security and privacy", Icon: ShieldCheck },
  { to: "terms", label: "Terms of Use", Icon: FileText },
  { to: "support", label: "Support", Icon: Headphones }
];
