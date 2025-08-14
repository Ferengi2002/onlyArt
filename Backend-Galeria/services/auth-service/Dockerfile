FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

RUN npm install -g @nestjs/cli

COPY . .
RUN npm run build

EXPOSE 3001

CMD ["npm", "run", "start:prod"]

