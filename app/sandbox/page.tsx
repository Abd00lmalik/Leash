import type { Metadata } from "next";

import { SandboxLab } from "@/components/sandbox/SandboxLab";

export const metadata: Metadata = {
  title: "Adversarial Lab",
  description: "Try to trick the agent: fire attacks at the deterministic spending firewall in the sandbox arena.",
};

export default function SandboxPage() {
  return <SandboxLab />;
}
