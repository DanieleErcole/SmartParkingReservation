FROM nodered/node-red:latest

COPY flows.json /data/flows.json

USER root
RUN chown -R node-red:node-red /data

USER node-red
