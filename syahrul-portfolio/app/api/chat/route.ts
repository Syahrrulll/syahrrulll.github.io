import { createAgentUIStreamResponse } from 'ai';
import { portfolioAgent } from '@/lib/agent';
import type { UIMessage } from 'ai';

// Allow streaming responses up to 30 seconds
export const maxDuration = 30;

export async function POST(request: Request) {
  const { messages }: { messages: UIMessage[] } = await request.json();

  return createAgentUIStreamResponse({
    agent: portfolioAgent,
    uiMessages: messages,
  });
}

