#!/usr/bin/env bash
# 在用户自己的 Debian/Ubuntu 服务器安装独立的《荒脊》静态网页服务。
set -euo pipefail

VERSION='95f84da1a3c946af'
COMMIT='f8167d8b9ced448d7e3968de1d2b40a4577a6b7d'
PORT=8796
BASE='/opt/wildvale-web'
RELEASE="$BASE/releases/$VERSION"
UNIT='wildvale-web.service'
UNIT_FILE="/etc/systemd/system/$UNIT"
MARKER='# Managed static service for Wildvale'

if [[ $(id -u) != 0 ]]; then echo '请在已登录的 root 终端执行部署命令。'; exit 1; fi
for cmd in curl tar python3 systemctl; do
  command -v "$cmd" >/dev/null || { echo "缺少服务器工具：$cmd"; exit 1; }
done

# 避免覆盖恰好同名的其他服务或抢占现有监听端口。
if systemctl cat "$UNIT" >/dev/null 2>&1; then
  if [[ ! -f "$UNIT_FILE" ]] || ! grep -Fxq "$MARKER" "$UNIT_FILE"; then
    echo "服务器上已存在其他 $UNIT，请先确认。"; exit 1
  fi
fi
if ! systemctl is-active --quiet "$UNIT"; then
  python3 - "$PORT" <<'PY'
import socket, sys
with socket.socket() as sock:
    try:
        sock.bind(('0.0.0.0', int(sys.argv[1])))
    except OSError as exc:
        raise SystemExit('端口 {} 已被占用：{}'.format(sys.argv[1], exc))
PY
fi

install -d -m 755 "$BASE/releases"
work=$(mktemp -d "$BASE/.incoming.XXXXXX")
trap 'rm -rf -- "$work"' EXIT
check_release() {
  local folder="$1" file
  for file in index.html style.css visual-textures.js visuals.js world.js weather.js fauna.js factory.js game.js service-worker.js vendor/three.min.js vendor/LICENSE.txt hd-pack.js hd-textures/{pine,oak,aspen}_color.png hd-audio/{cave,forest,rain,waves,thunder,roar_01,roar_02,roar_03,howl,footstep_grass_000,footstep_grass_001,footstep_concrete_000,footstep_concrete_001,footstep_snow_000,impactMining_000,impactMining_001,impactMetal_heavy_000,impactPunch_medium_000,impactSoft_heavy_000}.ogg; do
    [[ -s "$folder/$file" ]] || { echo "发布文件缺失：$file"; return 1; }
  done
  grep -Fq "const CACHE_VERSION='$VERSION'" "$folder/service-worker.js"
}

if [[ ! -d "$RELEASE" ]]; then
  echo '从已验收的 GitHub 提交下载网页资源……'
  curl -fL --retry 2 --connect-timeout 15 --max-time 180 \
    "https://codeload.github.com/Nolan214343/wildvale-hunt-20261220/tar.gz/$COMMIT" -o "$work/wildvale.tar.gz"
  install -d -m 755 "$work/site"
  tar -xzf "$work/wildvale.tar.gz" --strip-components=1 --no-same-owner -C "$work/site"
  check_release "$work/site"
  chmod -R a+rX "$work/site"
  mv -- "$work/site" "$RELEASE"
else
  check_release "$RELEASE"
fi

PYTHON=$(command -v python3)
cat > "$work/$UNIT" <<EOF
$MARKER
[Unit]
Description=Wildvale static web game
After=network.target
[Service]
Type=simple
DynamicUser=yes
WorkingDirectory=$RELEASE
ExecStart=$PYTHON -m http.server $PORT --bind 0.0.0.0 --directory $RELEASE
Restart=on-failure
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
[Install]
WantedBy=multi-user.target
EOF
install -m 644 "$work/$UNIT" "$UNIT_FILE"
systemctl daemon-reload
systemctl enable "$UNIT"
systemctl restart "$UNIT"
sleep 2
systemctl is-active --quiet "$UNIT"
curl --fail --silent --show-error --max-time 10 "http://127.0.0.1:$PORT/" -o "$work/verify.html"
grep -Fq "visuals.js?v=$VERSION" "$work/verify.html"
echo "荒脊服务器部署完成，网页版本 $VERSION，服务监听 TCP $PORT。"
echo '若公网访问被机房安全组限制，请在服务器控制台开放对应 TCP 端口。'
echo '浏览器离线缓存需要 HTTPS，正式 HTTPS 公网地址：https://nolan214343.github.io/wildvale-hunt-20261220/'
