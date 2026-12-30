export type Offering = {
  name: string;
  price: string;
  period?: string;
  features: string[];
};

export const OFFERINGS: Record<"domains" | "ips" | "storage", Offering[]> = {
  domains: [
    { name: ".com", price: "$12.99", period: "yr", features: ["Domain registration & renewals", "Free DNS management", "WHOIS privacy included", "Auto-renew protection"] },
    { name: ".net", price: "$14.99", period: "yr", features: ["Domain registration & renewals", "Free DNS management", "WHOIS privacy included", "Email forwarding"] },
    { name: ".io", price: "$34.99", period: "yr", features: ["Popular for tech projects", "Free DNS management", "WHOIS privacy included", "Registry lock option"] },
    { name: ".dev / .app", price: "$14.99", period: "yr", features: ["Free SSL included", "HSTS preloaded", "Free DNS management", "WHOIS privacy included"] },
    { name: ".xyz", price: "$9.99", period: "yr", features: ["Budget-friendly TLD", "Free DNS management", "WHOIS privacy included", "Email forwarding"] },
    { name: "Custom TLD", price: "Contact", features: [".yourname or .yourbrand", "Full DNS control", "WHOIS privacy included", "Migration assistance"] },
  ],
  ips: [
    { name: "Extra IPv4", price: "$3.00", period: "mo", features: ["Routed to your VPS or dedicated server", "PTR/rDNS records included", "No setup fee", "Cancel anytime"] },
    { name: "IPv6 /64 subnet", price: "$2.00", period: "mo", features: ["Full /64 allocation (~18 quintillion addresses)", "Routed to your server", "rDNS support", "Cancel anytime"] },
    { name: "IPv6 /48 allocation", price: "$10.00", period: "mo", features: ["ISP-style /48 block", "Sub-allocate to customers", "Full routing control", "Cancel anytime"] },
    { name: "DDoS-protected IP", price: "$8.00", period: "mo", features: ["Always-on mitigation", "Anycast scrubbing", "Works with any plan", "Cancel anytime"] },
  ],
  storage: [
    { name: "Object Storage — 250 GB", price: "$5.00", period: "mo", features: ["S3-compatible API", "99.9% durability", "Free egress within network", "Versioning & lifecycle rules"] },
    { name: "Object Storage — 1 TB", price: "$15.00", period: "mo", features: ["S3-compatible API", "99.9% durability", "Free egress within network", "CDN-ready"] },
    { name: "Object Storage — 5 TB", price: "$60.00", period: "mo", features: ["S3-compatible API", "99.9% durability", "Volume discounts", "Dedicated support"] },
    { name: "Object Storage — 10 TB+", price: "$110.00", period: "mo", features: ["S3-compatible API", "99.9% durability", "Custom SLAs", "Migration help included"] },
  ],
};
