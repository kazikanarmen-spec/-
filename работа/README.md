# Product Ideas Voting

Минимальный рабочий проект: публичная страница с идеями и голосованием.
Ограничение: с одного IP можно проголосовать не более чем за 10 разных идей.

Стек:
- Backend: Fastify + TypeScript
- Database: PostgreSQL
- Frontend: React + Vite + TypeScript
- Dev: Docker Compose

Запуск (локально):
1. Сборка и запуск БД + сервера:
   docker compose up --build -d
2. Фронтенд:
   cd client
   npm install
   npm run dev

Backend слушает на порту 3000.
