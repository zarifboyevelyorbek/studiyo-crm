FROM node:22-alpine

WORKDIR /app

# Backend dependencies
COPY package.json package-lock.json ./
RUN npm ci

# Frontend dependencies & build
COPY frontend/package.json frontend/package-lock.json ./frontend/
RUN npm ci --prefix frontend

# Copy source
COPY prisma.config.ts tsconfig.json ./
COPY prisma ./prisma
COPY src ./src
COPY frontend ./frontend

# Generate Prisma client & build frontend bundle
RUN npx prisma generate && npm run build --prefix frontend

EXPOSE 3000

CMD ["npm", "run", "start:prod"]
