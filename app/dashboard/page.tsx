import type { Metadata } from "next";

import { CommandCenter } from "@/components/dashboard/CommandCenter";

export const metadata: Metadata = {
  title: "Command Center",
  description: "Your virtual cards, KPIs and firewall controls in one calm executive view.",
};

export default function DashboardPage() {
  return <CommandCenter />;
}
