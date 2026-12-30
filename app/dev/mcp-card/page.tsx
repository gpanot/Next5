import { notFound } from 'next/navigation';
import { CardPreview } from '../../../src/components/dev/mcpCard/CardPreview';
import { VIDEO_CARD_HTML } from '../../../src/server/mcp/videoCardHtml.generated';
import { questionsFor } from '../../../src/server/mcp/videoQuestions';

/** Try the home video card without a chat app. Sample answers: nothing is made and no credit is used. */
export default function McpCardPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <CardPreview html={VIDEO_CARD_HTML} questions={questionsFor(true, { duration: 20, aspect: '9:16' })} />;
}
