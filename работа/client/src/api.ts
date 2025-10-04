export async function fetchIdeas(): Promise<any[]> {
  const res = await fetch('/ideas');
  if (!res.ok) throw new Error('Failed to load ideas');
  const { ideas } = await res.json();
  return ideas;
}
export async function voteIdea(ideaId: number) {
  const res = await fetch(`/ideas/${ideaId}/vote`, { method: 'POST' });
  if (res.ok) return res.json();
  if (res.status === 409) {
    const body = await res.json();
    const code = body.code || 'CONFLICT';
    const message = body.message || 'Conflict';
    const err: any = new Error(message);
    err.code = code;
    throw err;
  }
  throw new Error('Vote failed');
}
