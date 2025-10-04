import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchIdeas, voteIdea } from './api';

export default function App() {
  const qc = useQueryClient();
  const { data: ideas = [], isLoading, isError } = useQuery(['ideas'], fetchIdeas, { refetchOnWindowFocus: false });

  const mutation = useMutation((id: number) => voteIdea(id), {
    onMutate: async (ideaId) => {
      await qc.cancelQueries(['ideas']);
      const prev = qc.getQueryData<any[]>(['ideas']);
      qc.setQueryData(['ideas'], (old: any[]) => {
        return old.map(i => i.id === ideaId ? { ...i, votes: i.votes + 1, voted: true } : i);
      });
      return { prev };
    },
    onError: (err: any, variables, context: any) => {
      qc.setQueryData(['ideas'], context?.prev);
      if (err.code === 'LIMIT_EXCEEDED') alert('Вы исчерпали лимит в 10 голосов с вашего IP.');
      else if (err.code === 'ALREADY_VOTED') alert('Вы уже голосовали за эту идею.');
      else alert('Ошибка при голосовании.');
    },
    onSettled: () => {
      qc.invalidateQueries(['ideas']);
    }
  });

  if (isLoading) return <div>Загрузка...</div>;
  if (isError) return <div>Ошибка загрузки идей</div>;

  return (
    <div style={{ padding: 20, maxWidth: 800, margin: '0 auto' }}>
      <h1>Идеи для продукта</h1>
      <div>
        {ideas.map((idea: any) => (
          <div key={idea.id} style={{ border: '1px solid #eee', padding: 12, marginBottom: 8 }}>
            <h3>{idea.title}</h3>
            <p>{idea.description}</p>
            <div>
              <strong>{idea.votes}</strong> голосов
              <button
                style={{ marginLeft: 12 }}
                disabled={idea.voted || mutation.isLoading}
                onClick={() => mutation.mutate(idea.id)}
              >
                {idea.voted ? 'Проголосовано' : 'Проголосовать'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
