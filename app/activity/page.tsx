import type { Metadata } from "next";

import { ActivityConsole } from "@/components/activity/ActivityConsole";

export const metadata: Metadata = {
  title: "Audit Trail",
  description: "Live HMAC-verified Vibed webhook feed: transactions, vetoes and 3-D Secure codes.",
};

export default function ActivityPage() {
  return <ActivityConsole />;
}
