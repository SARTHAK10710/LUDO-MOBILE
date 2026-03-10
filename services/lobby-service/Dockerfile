FROM node:18-alpine

WORKDIR /app

# Copy shared modules
COPY shared/ /app/shared/

# Copy service files
COPY lobby-service/package*.json ./
RUN npm install --production

COPY lobby-service/ .

EXPOSE 3002

CMD ["node", "src/index.js"]
