// Custom feature-gate provider for @tableau/mcp-server (FEATURE_GATE_PROVIDER=custom in .mcp.json).
// publish-datasource is hidden unless this flag is on. Keep delete-content out of INCLUDE_TOOLS: without the
// mcp-apps flag it would lose its confirmation step.
const ENABLED = new Set(['datasource-authoring']);

class HarnessFeatureGate {
  async isFeatureEnabled(name) {
    return ENABLED.has(name);
  }
}

module.exports = HarnessFeatureGate;
module.exports.default = HarnessFeatureGate;
