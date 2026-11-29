import { invalidReaction, readReaction, setReaction } from '@/lib/community/reactions';

interface Context {
  params: Promise<{ id: string }>;
}

// POST { reaction?: 'like' | 'love' | 'haha' | 'wow' | 'sad' | 'angry' } — thả / đổi cảm xúc (mặc định "like")
export async function POST(request: Request, context: Context) {
  const reaction = await readReaction(request);
  if (reaction === 'invalid') return invalidReaction();
  return setReaction((await context.params).id, reaction);
}

// DELETE — gỡ cảm xúc
export async function DELETE(_request: Request, context: Context) {
  return setReaction((await context.params).id, null);
}
