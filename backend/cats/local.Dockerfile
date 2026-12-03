FROM node:22-alpine

WORKDIR /app

RUN apk add --no-cache postgresql-client

EXPOSE 4005

# Source is bind-mounted by docker-compose. local_start.sh installs, migrates, seeds, and starts.
ENTRYPOINT ["sh", "local_start.sh"]
