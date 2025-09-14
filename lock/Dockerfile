FROM alpine:latest

RUN apk add --no-cache nodejs npm

WORKDIR /app
COPY ./lock.js /app/lock.js
COPY ./start_locks.sh /app/start_locks.sh

RUN npm install mqtt
RUN chmod +x /app/start_locks.sh

ENTRYPOINT ["sh", "./start_locks.sh"]
