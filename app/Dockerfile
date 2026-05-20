FROM node:22-alpine

RUN apk add --no-cache \
    chromium \
    nss \
    freetype \
    harfbuzz \
    ca-certificates \
    ttf-freefont \
    font-noto \
    font-noto-cjk \
    font-noto-emoji \
    libc6-compat

ENV PUPPETEER_SKIP_DOWNLOAD=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser \
    TZ=Europe/Kyiv

# Create and set the working directory in the container
WORKDIR /usr/src/app

# Copy package.json and package-lock.json to the working directory
COPY package*.json yarn.lock ./

# Set NODE_ENV to production
ENV BACKEND_ENV=production

# Install app dependencies
RUN yarn install --frozen-lockfile --network-timeout 1000000000

# Copy the rest of the application code to the working directory
COPY . .

# Build the application
RUN yarn build
RUN ls -la

# Expose the port the app runs on
EXPOSE 80

# Start the application
CMD ["npm", "run", "prod"]
