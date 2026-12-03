import Studio from '@/components/agents/Studio.client';
import { normalizeAgent } from '@/lib/prompts';
import { TEMPLATE_BY_ID } from '@/lib/constants';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'New agent — Agent Fleet' };

export default function NewAgentPage({ searchParams }) {
  const t = TEMPLATE_BY_ID[searchParams?.template];
  const draft = normalizeAgent(
    t
      ? { template: t.id }
      : {
          name: 'Untitled agent',
          description: '',
          model: 'gpt-4o',
          corePrompt: '',
          specialists: [],
          skills: [],
          tools: [],
          project: 'Internal R&D',
          tags: [],
          guardrails: {}
        }
  );
  return <Studio agent={draft} versions={[]} isNew />;
}
