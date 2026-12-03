import { notFound } from 'next/navigation';
import Studio from '@/components/agents/Studio.client';
import { getAgent, listVersions } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }) {
  const agent = getAgent(params.id);
  return { title: (agent ? agent.name : 'Agent') + ' — Agent Fleet Studio' };
}

export default function AgentStudioPage({ params }) {
  const agent = getAgent(params.id);
  if (!agent) notFound();
  const versions = listVersions(agent.id);
  return <Studio agent={agent} versions={versions} isNew={false} />;
}
