export interface DocSection {
  h: string;
  body: string[];
}

export interface DocArticle {
  slug: string;
  title: string;
  description: string;
  sections: DocSection[];
}

export const DOCS: DocArticle[] = [
  {
    slug: "connecting",
    title: "Connecting to your server",
    description: "Java and Bedrock addresses, ports, and whitelists.",
    sections: [
      {
        h: "Java Edition",
        body: [
          "Open Minecraft Java Edition → Multiplayer → Add Server. Enter your server's address — it looks like `play.outbackservers.xyz` or an IP with a port like `1.2.3.4:25565`. The exact address is shown on your server's dashboard page in the panel.",
          "If the server has a custom port assigned, include it after a colon, e.g. `node1.outbackservers.xyz:41234`.",
        ],
      },
      {
        h: "Bedrock Edition",
        body: [
          "On console, mobile or Windows Bedrock, use the Servers tab → Add Server. Enter the same address shown in your panel. Some networks require enabling 'Non-Premium Players' or adding your account to the server's allowlist.",
        ],
      },
      {
        h: "Can't connect?",
        body: [
          "Check the server is powered on in the panel. If it just restarted, give it 1–2 minutes to finish booting — watch the Console tab for 'Done'. If you still can't connect, open a support ticket with the exact error message you see.",
        ],
      },
    ],
  },
  {
    slug: "port-forwarding",
    title: "Port forwarding",
    description: "Why you usually don't need it, and how our IP extras work.",
    sections: [
      {
        h: "Do I need to port forward?",
        body: [
          "No — OutbackServers nodes have public IPs and the ports are already open. Your friends connect to the address shown in your panel, not your home network.",
        ],
      },
      {
        h: "Dedicated IP / extra ports",
        body: [
          "If you purchased extra IPs or ports as an add-on, they appear in your server's networking section in the panel. Each extra IP gets its own address you can use for a second server or service.",
        ],
      },
      {
        h: "Running your own stuff alongside Minecraft",
        body: [
          "You can run additional services on the same server via the File manager and custom startup commands — for example a Discord bot or web panel. Keep ports unique and document what you changed so support can help faster.",
        ],
      },
    ],
  },
  {
    slug: "plugins-mods",
    title: "Installing plugins & mods",
    description: "Use the built-in browser — no FTP needed.",
    sections: [
      {
        h: "Paper/Spigot plugins",
        body: [
          "Open your server in the panel → Plugins tab. Search Hangar or Modrinth, pick a plugin and hit Install. The file is downloaded straight into your plugins folder and the server restarts automatically.",
        ],
      },
      {
        h: "Fabric/Forge/NeoForge mods",
        body: [
          "For modded servers, use the Mods tab instead — it filters results by your server's loader and Minecraft version so you only see compatible files.",
        ],
      },
      {
        h: "Manual installs",
        body: [
          "You can also upload .jar files yourself in the Files tab — drop them into plugins/ (Paper) or mods/ (modded loaders), then restart the server.",
        ],
      },
    ],
  },
  {
    slug: "backups",
    title: "Backups & snapshots",
    description: "Protect your world before big changes.",
    sections: [
      {
        h: "Manual snapshots",
        body: [
          "On your server page, open the Snapshots section. Name a snapshot (e.g. 'before modpack update') and create it — restoring takes seconds and rolls the server back to that exact state.",
        ],
      },
      {
        h: "Best practice",
        body: [
          "Take a snapshot before installing modpacks, updating Minecraft versions, or making big world edits. Snapshots are stored on the node, so they survive panel issues but not node failures — for critical worlds keep a local copy too (the Files tab can download files).",
        ],
      },
    ],
  },
  {
    slug: "billing",
    title: "Billing, renewals & refunds",
    description: "How payments, renewals and refunds work.",
    sections: [
      {
        h: "Payments",
        body: [
          "We bill in AUD. At checkout you can pay in AUD, USD, EUR, CAD, CNY or JPY — the amount converts at checkout so you always pay the same value. Stripe and PayPal are both supported.",
        ],
      },
      {
        h: "Renewals",
        body: [
          "Subscriptions renew automatically on their billing date. Keep a valid payment method on file — failed renewals give a grace period before the server is suspended. You can cancel anytime; service continues until the end of the paid period.",
        ],
      },
      {
        h: "Refunds",
        body: [
          "Refunds are handled through support tickets — open one and pick the Refund Request category. See the Refund Policy for the full terms (48-hour window on new orders).",
        ],
      },
    ],
  },
  {
    slug: "troubleshooting",
    title: "Troubleshooting",
    description: "Quick fixes for the most common problems.",
    sections: [
      {
        h: "Server won't start",
        body: [
          "Check the Console tab for errors. Common causes: a plugin/mod requires a different Minecraft version, EULA not accepted (set eula.txt to true), or not enough RAM for your modpack. The Console shows the exact error — search it or send it to support.",
        ],
      },
      {
        h: "Lag or crashes",
        body: [
          "Heavy modpacks need more RAM — upgrade your plan in Billing rather than pushing the current one. View your resource usage on the server dashboard to confirm RAM/CPU limits are being hit.",
        ],
      },
      {
        h: "Lost progress / world issues",
        body: [
          "Restore a snapshot from before the problem. If the world folder was deleted or corrupted, snapshots are your best friend — take them regularly.",
        ],
      },
    ],
  },
];

export function getDoc(slug: string) {
  return DOCS.find((d) => d.slug === slug);
}
