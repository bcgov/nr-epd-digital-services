# syntax=docker/dockerfile:1
# "build-stage", based on Node.js, to build and compile the frontend
# pull official base image
FROM node:22-alpine AS build

# set working directory
WORKDIR /app

# add `/app/node_modules/.bin` to $PATH
ENV PATH=/app/node_modules/.bin:$PATH

# install app dependencies
# .npmrc routes @bcgov to GitHub Packages; it holds only the ${NODE_AUTH_TOKEN} placeholder.
COPY package.json package-lock.json .npmrc ./

# Switching to `npm ci` from `npm install` for consistent builds
# The GitHub Packages token is a BuildKit secret: it exists only during this step and is not
# stored in any layer (ADR 0001 in bcgov/nr-unified-platform, "Token in image builds").
RUN --mount=type=secret,id=node_auth_token \
    NODE_AUTH_TOKEN="$(cat /run/secrets/node_auth_token)" npm ci --silent

# add app files
COPY . ./

RUN npm run build
# Stage 1, based on Nginx, to have only the compiled app, ready for production with Nginx
FROM nginx:alpine AS deploy
RUN mkdir /app
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/nginx.conf
CMD ["nginx", "-g", "daemon off;"]
