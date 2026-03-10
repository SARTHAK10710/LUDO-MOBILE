FROM node:18-alpine

WORKDIR /app

# Copy shared modules
COPY shared/ /app/shared/

# Copy service files
COPY wallet-service/package*.json ./
RUN npm install --production

COPY wallet-service/ .

EXPOSE 3004

CMD ["node", "src/index.js"]
