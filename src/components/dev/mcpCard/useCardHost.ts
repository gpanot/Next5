'use client';

import { AppBridge, PostMessageTransport } from '@modelcontextprotocol/ext-apps/app-bridge';
import { useEffect, useRef, useState, type RefObject } from 'react';
import type { CardData, CardQuestion } from '../../../lib/videoCard';
import { createSampleServer, type Case } from './sampleServer';

export type Theme = 'light' | 'dark';
const toResult = (data: CardData | { status: 'saved' }) => ({ content: [{ type: 'text' as const, text: JSON.stringify(data) }], structuredContent: { ...data } });

/** Stands in for the chat app: loads the card in the frame, gives it its data and answers its calls. */
export function useCardHost(frame: RefObject<HTMLIFrameElement | null>, html: string, sample: Case, questions: CardQuestion[], theme: Theme) {
  const [height, setHeight] = useState(0);
  const [log, setLog] = useState<string[]>([]);
  const bridgeRef = useRef<AppBridge | null>(null);
  const themeRef = useRef(theme);

  useEffect(() => {
    themeRef.current = theme;
    bridgeRef.current?.setHostContext({ theme });
  }, [theme]);

  useEffect(() => {
    const target = frame.current?.contentWindow;
    if (!frame.current || !target) return;
    const say = (line: string) => setLog((lines) => [...lines, line]);
    const server = createSampleServer(sample, questions);
    const bridge = new AppBridge(null, { name: 'Next5 card preview', version: '1.0.0' }, { openLinks: {}, serverTools: {}, updateModelContext: { text: {} } }, { hostContext: { theme: themeRef.current } });
    bridge.oninitialized = () => void bridge.sendToolResult(toResult(server.first));
    bridge.onsizechange = ({ height: next }) => { if (next) setHeight(next); };
    bridge.oncalltool = async ({ name, arguments: args = {} }) => {
      if (name === 'make_home_video') say(`Sent to Next5: ${JSON.stringify(args)}`);
      try {
        return toResult(await server.call(name, args));
      } catch (err) {
        return { content: [{ type: 'text', text: (err as Error).message }], isError: true };
      }
    };
    bridge.onopenlink = async ({ url }) => {
      server.opened();
      say(`Opens: ${url}`);
      return {};
    };
    bridge.onupdatemodelcontext = async ({ content }) => {
      const block = content?.[0];
      if (block?.type === 'text') say(`Told the chat: ${block.text}`);
      return {};
    };
    bridgeRef.current = bridge;
    // Checks on the video every 3 seconds here, instead of 30.
    const page = html.replace('<html lang="en">', '<html lang="en" data-poll-ms="3000">');
    void bridge.connect(new PostMessageTransport(target, target)).then(() => { if (frame.current) frame.current.srcdoc = page; });
    return () => {
      bridgeRef.current = null;
      void bridge.close();
    };
  }, [frame, html, sample, questions]);

  return { height, log };
}
