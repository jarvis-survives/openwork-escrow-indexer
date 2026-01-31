FROM node:22-slim

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci

# Copy source
COPY . .

# Create data directory
RUN mkdir -p /app/data

# Expose port
EXPOSE 3000

# Environment
ENV DB_PATH=/app/data/escrow.db
ENV PORT=3000

# Start
CMD ["npm", "run", "start"]
