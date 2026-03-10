FROM node:18-alpine

WORKDIR /app

# Copy shared modules
COPY shared/ /app/shared/

# Copy service files
COPY game-service/package*.json ./
RUN npm install --production

COPY game-service/ .

EXPOSE 3003

CMD ["node", "src/index.js"]
