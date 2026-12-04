import type { Metadata } from 'next';
import AiChat from '@/components/AiChat';

export const metadata: Metadata = {
  title: 'AI Assistant · Syahrul Portfolio',
  description: 'Chat with an AI that knows everything about Syahrul\'s portfolio, skills, and projects. Powered by Gemini + Vercel AI SDK.',
};

export default function ChatPage() {
  return <AiChat />;
}

