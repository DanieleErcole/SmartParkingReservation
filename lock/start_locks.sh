#!/bin/bash

for i in $(seq 1 $NUM_COPIES); do
  node "lock.js" "$i" &
done

wait