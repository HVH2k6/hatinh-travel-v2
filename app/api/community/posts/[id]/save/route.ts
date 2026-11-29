import { toggleSave } from '@/lib/community/reactions';

interface Context {
  params: Promise<{ id: string }>;
}

// POST: lưu bài viết · DELETE: bỏ lưu
export async function POST(_request: Request, context: Context) {
  return toggleSave((await context.params).id, true);
}

export async function DELETE(_request: Request, context: Context) {
  return toggleSave((await context.params).id, false);
}
