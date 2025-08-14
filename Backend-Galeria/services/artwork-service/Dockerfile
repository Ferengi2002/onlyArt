FROM node:18-alpine

WORKDIR /app

# Install sharp dependencies
RUN apk add --no-cache \
    vips-dev \
    build-base \
    python3 \
    make \
    g++

# Copy package files first for better Docker layer caching
COPY package*.json ./

# Install all dependencies (including dev for building)
RUN npm ci

RUN npm install -g @nestjs/cli

# Copy source code
COPY . .

# Build the application
RUN npm run build

# Create upload directories
RUN mkdir -p uploads/temp processed/artworks

# Expose port
EXPOSE 3004

# Start the application in development mode
CMD ["npm", "run", "start:dev"]
