#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")/.."

if [[ $(uname -s) != Linux || $(uname -m) != x86_64 ]]; then
  echo "Run this on the x64 Linux build host." >&2
  exit 1
fi

if [[ -e mongodb/bin/mongod ]]; then
  echo "mongodb/bin/mongod already exists."
  exit 0
fi

version=$(sed -n 's/^set MONGODB_VERSION=\([0-9.]*\).*/\1/p' src/download-mongodb.bat)
: "${version:?MongoDB build version is missing}"
archive="mongodb-linux-x86_64-ubuntu2204-${version}"
mkdir -p mongodb/bin
stage=$(mktemp -d mongodb/bin/.download.XXXXXXXX)
trap 'rm -f -- "$stage/mongo.tgz" "$stage/mongod"; rmdir -- "$stage"' EXIT

curl -fLSs --retry 2 "https://fastdl.mongodb.org/linux/${archive}.tgz" -o "$stage/mongo.tgz"
tar -xzf "$stage/mongo.tgz" --strip-components=2 -C "$stage" "$archive/bin/mongod"
chmod 755 "$stage/mongod"
mv -n -- "$stage/mongod" mongodb/bin/mongod
echo "MongoDB is ready at mongodb/bin/mongod."
