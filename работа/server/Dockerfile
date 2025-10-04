FROM node:20-alpine

WORKDIR /app
COPY package.json package-lock.json tsconfig.json ./
COPY src ./src
COPY schema.sql ./schema.sql
COPY seed.sql ./seed.sql

RUN npm ci
RUN npm run build

EXPOSE 3000
CMD ["node", "dist/index.js"]
