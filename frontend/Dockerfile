FROM node:22-alpine

WORKDIR /app
COPY package.json ./
RUN npm install

COPY . .

EXPOSE 5173
# Dev server for the live, hot-reloading command center.
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
