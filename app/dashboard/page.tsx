import type { Metadata } from "next";

import { Dashboard } from "@/components/dashboard/Dashboard";

export const metadata: Metadata = {
  title: "Firewall Console",
  description: "Your virtual cards, firewall sandbox and live Vibed webhook activity.",
};

export default function DashboardPage() {
  return <Dashboard />;
}
