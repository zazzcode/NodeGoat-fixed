#!/bin/sh
# Fast dependency-boundary checks (WT1). Run from anywhere; operates on the checkout that contains this file.
# Requires MONGODB_URI naming a disposable database (never the developer default `nodegoat`).
# Prints one `name exit` line per check and exits non-zero if any check fails.
# Logs go to a fresh directory under ${WT1_SCRATCH_BASE:-${TMPDIR:-/tmp}}.
set -u

here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
cd "$root" || exit 2
test -f server.js && test -f artifacts/db-reset.js || { echo "run.sh: not a NodeGoat checkout: $root" >&2; exit 2; }

if test -z "${MONGODB_URI:-}"; then
    echo "run.sh: MONGODB_URI must name a disposable database" >&2
    exit 2
fi
db_name="${MONGODB_URI#*://}"
db_name="${db_name#*/}"
test "$db_name" = "${MONGODB_URI#*://}" && db_name=""
db_name="${db_name%%\?*}"
if test -z "$db_name" || test "$db_name" = "nodegoat"; then
    echo "run.sh: refusing database '${db_name:-<none>}' (developer default or unnamed)" >&2
    exit 2
fi
test -d node_modules || { echo "run.sh: node_modules missing; install first" >&2; exit 2; }

scratch="$(mktemp -d "${WT1_SCRATCH_BASE:-${TMPDIR:-/tmp}}/wt1-fast.XXXXXX")" || exit 2
mkdir -p "$scratch/logs"
WT1_SCRATCH="$scratch"
WT1_DISPOSABLE_URI="$MONGODB_URI"
NODE_ENV=test
export WT1_SCRATCH WT1_DISPOSABLE_URI NODE_ENV MONGODB_URI
echo "wt1-fast scratch=$scratch database=$db_name NODE_ENV=$NODE_ENV node=$(node --version) $(uname -sm)"

now_ms() {
    t="$(date +%s%N 2>/dev/null)"
    case "$t" in
        *N|"") echo "$(( $(date +%s) * 1000 ))" ;;
        *) echo "$(( t / 1000000 ))" ;;
    esac
}

failed=0
total_start="$(now_ms)"
run_check() {
    name="$1"
    shift
    start="$(now_ms)"
    "$@" > "$scratch/logs/$name.log" 2>&1
    code="$?"
    elapsed="$(( $(now_ms) - start ))"
    printf '%s\n' "$code" > "$scratch/logs/$name.exit"
    printf '%s %s\n' "$name" "$code"
    printf 'time %s %d.%03ds\n' "$name" "$(( elapsed / 1000 ))" "$(( elapsed % 1000 ))" >> "$scratch/logs/times.txt"
    test "$code" -eq 0 || failed=1
}

run_check readiness node test/fast/readiness.js
run_check seed node test/fast/seed.js
run_check fixture node test/fast/fixture.js
run_check app-http node test/fast/app-http.js
run_check render node test/fast/render.js
run_check proxy-addr node test/fast/proxy-addr.js
run_check procfile-forever node test/fast/procfile-forever.js

total="$(( $(now_ms) - total_start ))"
printf 'time total %d.%03ds\n' "$(( total / 1000 ))" "$(( total % 1000 ))" >> "$scratch/logs/times.txt"
cat "$scratch/logs/times.txt"
if test "$failed" -ne 0; then
    for f in "$scratch"/logs/*.exit; do
        test "$(cat "$f")" = 0 && continue
        n="$(basename "$f" .exit)"
        echo "--- $n.log (tail)"
        tail -n 20 "$scratch/logs/$n.log"
    done
fi
echo "wt1-fast result $failed (logs: $scratch/logs)"
exit "$failed"
