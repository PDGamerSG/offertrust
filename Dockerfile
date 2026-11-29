# Copyright 2020 Google LLC
# Licensed under the Apache License, Version 2.0 (the "License").
# See LICENSE for the full text.

FROM node:24-slim
WORKDIR /usr/src/app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-fund
COPY --chown=node:node index.js ./
COPY --chown=node:node src/ ./src/
COPY --chown=node:node public/ ./public/
RUN mkdir data && chown node:node data
USER node
EXPOSE 8080
CMD ["node", "index.js"]
