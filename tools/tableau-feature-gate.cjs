// Custom feature-gate provider for @tableau/mcp-server (FEATURE_GATE_PROVIDER=custom in .mcp.json).
// Turns on the flags the harness needs: publish-datasource and get-embed-token are hidden by default.
const ENABLED = new Set(['datasource-authoring', 'mcp-apps', 'interactive-viz']);

class HarnessFeatureGate {
  async isFeatureEnabled(name) {
    return ENABLED.has(name);
  }
}

module.exports = HarnessFeatureGate;
module.exports.default = HarnessFeatureGate;
