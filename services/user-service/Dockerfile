FROM node:18-alpine

WORKDIR /app

# Copy shared modules
COPY shared/ /app/shared/

# Copy service files
COPY user-service/package*.json ./
RUN npm install --production

COPY user-service/ .

EXPOSE 3001

CMD ["node", "src/index.js"]
