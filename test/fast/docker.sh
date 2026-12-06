#!/bin/sh
# Runs test/fast/run.sh [RUNS times, default 1] in the pinned Node 14 image against a fresh private MongoDB 4.0
# on an --internal Docker network (tmpfs data, no egress). node_modules must already be installed in the checkout
# by a separate install step (npm ci in the same Node 14 image). Containers and the network are removed on exit.
# Logs: $WT1_SCRATCH_HOST (default: a new temp dir), mounted at /wt1/scratch.
set -eu

runs="${1:-1}"
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
scratch="${WT1_SCRATCH_HOST:-$(mktemp -d "${TMPDIR:-/tmp}/wt1-docker.XXXXXX")}"
mkdir -p "$scratch"
id="$$"
net="wt1-net-$id"
mongo="wt1-mongo-$id"
runner="wt1-run-$id"
node_image='node@sha256:c0bff0d29a742f40650d5f0305dd581351c10954e6cb6676fc96f47590b9666e'
mongo_image='mongo@sha256:4ca81c89ad08f4cfa9906005126112bffe8fb363800466ef5e50f6238f6f6af1'

cleanup() {
    docker rm --force "$runner" > /dev/null 2>&1 || :
    docker rm --force "$mongo" > /dev/null 2>&1 || :
    docker network rm "$net" > /dev/null 2>&1 || :
}
trap cleanup EXIT
trap 'exit 130' INT TERM

docker network create --internal "$net" > /dev/null
docker run -d --rm --pull never --platform linux/amd64 --name "$mongo" --network "$net" --network-alias mongo \
    --security-opt no-new-privileges --tmpfs /data/db --tmpfs /data/configdb "$mongo_image" > /dev/null
echo "network $net internal=$(docker network inspect --format '{{.Internal}}' "$net") mongo=$mongo scratch=$scratch"

docker run --rm --pull never --platform linux/amd64 --init --name "$runner" --network "$net" --cap-drop ALL \
    --security-opt no-new-privileges \
    --mount "type=bind,source=$root,target=/wt1/app" --mount "type=bind,source=$scratch,target=/wt1/scratch" \
    --workdir /wt1/app -e MONGODB_URI=mongodb://mongo:27017/nodegoat_wt1 -e WT1_SCRATCH_BASE=/wt1/scratch \
    -e WT1_RUNS="$runs" -e WT1_OBSERVE_SIGTERM="${WT1_OBSERVE_SIGTERM:-0}" "$node_image" sh -c '
code=0
i=1
while test "$i" -le "$WT1_RUNS"; do
    echo "=== run $i of $WT1_RUNS"
    sh test/fast/run.sh || code=1
    i=$((i + 1))
done
exit "$code"
'
