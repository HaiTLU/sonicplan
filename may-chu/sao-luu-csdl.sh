#!/bin/bash
# Sao lưu cơ sở dữ liệu trước khi cập nhật, kiểm bản sao, giữ SO_BAN bản mới nhất. Lỗi ở bước nào cũng thoát khác 0.
# Dùng: bash may-chu/sao-luu-csdl.sh <tệp sqlite>   Bản sao nằm ở sao-luu-trien-khai/ cạnh tệp gốc.
# Dùng lệnh .backup của sqlite3 nên máy chủ vẫn chạy được trong lúc chép. Máy không có sqlite3 thì gọi backup() của Node (cùng cơ chế).
set -euo pipefail
SO_BAN=7
CLI="${SQLITE3_CLI:-sqlite3}"
CSDL="${1:?Thiếu đường dẫn tệp sqlite}"

if [ ! -s "$CSDL" ]; then
  echo "Sao lưu lỗi: không thấy cơ sở dữ liệu hoặc tệp rỗng: $CSDL" >&2
  exit 1
fi
CSDL="$(cd "$(dirname "$CSDL")" && pwd)/$(basename "$CSDL")"

umask 077
mkdir -p "$(dirname "$CSDL")/sao-luu-trien-khai"
cd "$(dirname "$CSDL")/sao-luu-trien-khai"
BAN="sonicplan-$(date +%Y%m%d-%H%M%S)-$$.sqlite"
TAM="dang-chep-$$.tmp"
# Tệp tạm của lượt bị tắt đột ngột (kill -9, mất điện) thì lượt sau dọn.
find . -maxdepth 1 -name 'dang-chep-*.tmp*' -mmin +60 -exec rm -f {} +
trap 'rm -f "$TAM" "$TAM-wal" "$TAM-shm" "$TAM-journal"' EXIT

if command -v "$CLI" >/dev/null 2>&1; then
  "$CLI" -bail -cmd '.timeout 10000' "$CSDL" ".backup $TAM"
  KIEM="$("$CLI" "$TAM" 'PRAGMA integrity_check;')"
else
  KIEM="$(node --no-warnings --input-type=module -e '
    import { DatabaseSync, backup } from "node:sqlite";
    const [goc, tam] = process.argv.slice(1);
    const nguon = new DatabaseSync(goc);
    nguon.exec("PRAGMA busy_timeout = 10000");
    await backup(nguon, tam);
    nguon.close();
    const sao = new DatabaseSync(tam);
    console.log(sao.prepare("PRAGMA integrity_check").all().map((d) => d.integrity_check).join("\n"));
    sao.close();
  ' "$CSDL" "$TAM")"
fi
if [ "$KIEM" != "ok" ]; then
  echo "Sao lưu lỗi: bản sao không qua integrity_check: ${KIEM:0:300}" >&2
  exit 1
fi
mv "$TAM" "$BAN"
echo "Đã sao lưu: $PWD/$BAN ($(wc -c < "$BAN" | tr -d ' ') byte, integrity_check ok)"

# Chỉ dọn đúng các tệp do script này đặt tên, không bao giờ xóa bản vừa tạo (kể cả khi đồng hồ máy từng chạy sai).
# Tên có ngày giờ nên sắp theo tên là sắp theo thời gian. Bản vừa tạo tính là một trong SO_BAN bản.
ls -1 | { grep -E '^sonicplan-[0-9]{8}-[0-9]{6}-[0-9]+\.sqlite$' || true; } | { grep -vxF "$BAN" || true; } | sort -r | tail -n "+$SO_BAN" | while IFS= read -r cu; do
  rm -f -- "$cu"
  echo "Đã bỏ bản cũ: $cu"
done
