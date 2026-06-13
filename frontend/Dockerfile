FROM node:20-alpine

WORKDIR /app

# Copy package dependencies first
COPY package*.json ./

# Install with legacy-peer-deps to ignore react-leaflet peer dependencies warning
RUN npm install --legacy-peer-deps

# Copy rest of the files
COPY . .

# Expose port
EXPOSE 3000

# Start Vite dev server on host 0.0.0.0 and port 3000
CMD ["npm", "run", "dev"]
