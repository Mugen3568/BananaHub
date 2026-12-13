// Brand artwork is bundled locally; match only exact domains and true subdomains.
const domains: Record<string, string> = {
  "youtube.com": "youtube",
  "youtu.be": "youtube",
  "spotify.com": "spotify",
  "discord.com": "discord",
  "discord.gg": "discord",
  "whatsapp.com": "whatsapp",
  "github.com": "github",
  "gmail.com": "gmail",
  "mail.google.com": "gmail",
  "drive.google.com": "googledrive",
  "google.com": "google",
  "notion.so": "notion",
  "notion.site": "notion",
  "reddit.com": "reddit",
  "netflix.com": "netflix",
  "twitch.tv": "twitch",
  "instagram.com": "instagram",
  "figma.com": "figma",
  "telegram.org": "telegram",
  "t.me": "telegram",
  "x.com": "x",
  "twitter.com": "x",
  "facebook.com": "facebook",
};
export function brandIcon(raw?: string): string | undefined {
  try {
    const u = new URL(raw ?? "");
    if (!["http:", "https:"].includes(u.protocol)) return;
    const host = u.hostname.toLowerCase();
    const domain = Object.keys(domains)
      .sort((a, b) => b.length - a.length)
      .find((d) => host === d || host.endsWith("." + d));
    return domain ? domains[domain] : undefined;
  } catch {
    return undefined;
  }
}

const labels: Record<string, string> = {
  gmail: "Gmail",
  googledrive: "Google Drive",
  whatsapp: "WhatsApp",
  youtube: "YouTube",
  github: "GitHub",
  facebook: "Facebook",
  instagram: "Instagram",
  x: "X",
};
export function tabLabel(url: string) {
  const brand = brandIcon(url);
  if (brand) return labels[brand] ?? brand[0]!.toUpperCase() + brand.slice(1);
  try {
    return new URL(url).hostname.replace(/^www\./, "") || "Tab";
  } catch {
    return "Tab";
  }
}
