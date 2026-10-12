#!/usr/bin/env bash
# Read-only external precheck for the PCI ASV scan target.
set -Eeuo pipefail

TARGET="${1:-scan.adronlaveno.com}"
STAMP="$(date -u '+%Y-%m-%dT%H:%M:%SZ')"

need() {
  command -v "$1" >/dev/null 2>&1 || {
    printf 'ERROR: required command is missing: %s\n' "$1" >&2
    exit 2
  }
}

need curl
need dig
need openssl

printf 'PCI ASV external precheck\n'
printf 'Target: %s\nUTC: %s\n' "$TARGET" "$STAMP"
printf 'Source public IP: %s\n\n' "$(curl -fsS --connect-timeout 10 https://api.ipify.org || printf 'unavailable')"

printf '[DNS]\n'
printf 'A: '; dig +short A "$TARGET" | paste -sd ',' - || true
printf 'AAAA: '; dig +short AAAA "$TARGET" | paste -sd ',' - || true
printf '\n'

printf '[HTTP]\n'
curl -sS -o /dev/null -w 'HTTP 80: %{http_code} -> %{redirect_url}\n' --connect-timeout 15 "http://${TARGET}/"
curl -sS -o /dev/null -w 'HTTPS 443 health: %{http_code}; TLS verify: %{ssl_verify_result}\n' --connect-timeout 15 "https://${TARGET}/api/health"
curl -sSI --connect-timeout 15 "https://${TARGET}/" | awk 'BEGIN{IGNORECASE=1} /^server:/{print "Server header:", $0}'
printf '\n'

printf '[Legacy PHP/MyBB probes]\n'
for scheme in http https; do
  for path in member.php newreply.php editpost.php; do
    curl -sk -o /dev/null -w "${scheme}://${TARGET}/${path}: %{http_code}\n" --connect-timeout 15 "${scheme}://${TARGET}/${path}"
  done
done
printf '\n'

printf '[TLS]\n'
for version in tls1 tls1_1 tls1_2 tls1_3; do
  if printf '' | openssl s_client -connect "${TARGET}:443" -servername "$TARGET" "-${version}" 2>/dev/null | grep -q 'Protocol *:'; then
    printf '%s: accepted\n' "$version"
  else
    printf '%s: rejected\n' "$version"
  fi
done
printf '\n'

printf '[Public ports]\n'
if command -v nmap >/dev/null 2>&1; then
  nmap -Pn -sV -p 22,80,443,3000,3389 "$TARGET"
else
  printf 'nmap is not installed; install it on an external test machine to verify 22/80/443/3000/3389.\n'
fi
printf '\n'

printf '[Legacy Stripe indicators]\n'
checkout_html="$(curl -fsSL --connect-timeout 15 "https://${TARGET}/checkout" || true)"
if grep -qi 'js\.stripe\.com\|stripe secure payment' <<<"$checkout_html"; then
  printf 'WARNING: Stripe indicator found in server-rendered checkout HTML.\n'
else
  printf 'No Stripe indicator found in server-rendered checkout HTML.\n'
fi
session_status="$(curl -sS -o /dev/null -w '%{http_code}' --connect-timeout 15 -X POST -H 'content-type: application/json' --data '{"lines":[{"productHandle":"test","variantId":"test","quantity":1}]}' "https://${TARGET}/api/checkout/session" || true)"
printf 'Legacy checkout-session endpoint status: %s\n' "$session_status"

printf '\nResult guidance: run this script from an ordinary public network, not from the target ECS instance or an Alibaba Workbench allowlisted source. A successful precheck is not a PCI pass; only a new SAINT ASV scan can confirm compliance.\n'
