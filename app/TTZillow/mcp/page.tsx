import type { Metadata } from 'next';
import { McpGuidePage } from '../../../src/components/marketing/mcpGuide/McpGuidePage';
import { MCP_GUIDE } from '../../../src/components/marketing/shared/sitePaths';

export const metadata: Metadata = {
  title: 'Make listing videos in Claude | Next5 MCP guide',
  description: 'Connect Next5 to Claude or ChatGPT in 4 steps. Then send a Zillow link in the chat and get a video of the home.',
  alternates: { canonical: MCP_GUIDE },
};

export default function McpGuideRoute() {
  return <McpGuidePage />;
}
