/** Always the live address: Claude and ChatGPT cannot reach a local one. */
export const MCP_URL = 'https://next5.giinger.com/api/mcp';

/**
 * Opens Claude's "Add custom connector" window with the name and address filled in. The user still confirms.
 * Format: https://claude.com/docs/connectors/building/directory-vs-custom
 */
export const CLAUDE_INSTALL_URL = `https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=Next5&connectorUrl=${encodeURIComponent(MCP_URL)}`;
