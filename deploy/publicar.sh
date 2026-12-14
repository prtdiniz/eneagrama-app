#!/usr/bin/env bash
# Publica a versão atual do GitHub na VPS. Rodar como o usuário "eneagrama":  bash /opt/eneagrama/fonte/deploy/publicar.sh
# Mantém a versão anterior em /opt/eneagrama/anterior para voltar rápido se algo der errado.
set -euo pipefail
FONTE=/opt/eneagrama/fonte
cd "$FONTE"
git pull --ff-only
npm ci
npm test
npm run build
NOVA=/opt/eneagrama/versoes/$(date +%Y%m%d-%H%M%S)
mkdir -p "$NOVA"
cp -r .next/standalone/. "$NOVA/"
mkdir -p "$NOVA/.next" && cp -r .next/static "$NOVA/.next/static"
[ -d public ] && cp -r public "$NOVA/public" || true
if [ -L /opt/eneagrama/atual ]; then ln -sfn "$(readlink /opt/eneagrama/atual)" /opt/eneagrama/anterior; fi
ln -sfn "$NOVA" /opt/eneagrama/atual
sudo systemctl restart eneagrama
sleep 3
curl -fsS -o /dev/null "http://127.0.0.1:3100/" && echo "Publicado: $NOVA"
# guarda só as 5 versões mais recentes
ls -1dt /opt/eneagrama/versoes/* | tail -n +6 | xargs -r rm -rf
