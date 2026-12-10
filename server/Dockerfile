FROM node:24-alpine
WORKDIR /app
COPY package*.json ./
# dev deps kept on purpose: tsx runs the seed script inside the container
RUN npm ci
COPY . .
RUN npx prisma generate && npm run build
EXPOSE 4000
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/index.js"]
