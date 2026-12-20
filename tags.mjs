export const labels = {
  "coding-agents": "Coding agents",
  "self-hosted": "Self-hosted runners",
  "github-actions": "GitHub Actions",
  "macos": "macOS",
  "blacksmith": "Blacksmith",
  "spending-limits": "Spending limits",
  "browser-tests": "Browser tests",
  "free-minutes": "Free minutes",
};

export function tagPaths(stories) {
  return ["/tags/", ...[...new Set(stories.flatMap(s => s.tags))].sort().map(tag => `/tags/${tag}/`)];
}
