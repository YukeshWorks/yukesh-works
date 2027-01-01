#!/usr/bin/env bash
# Sets up My Cloud PC with whichever GitHub account you sign in to. Safe to run again.
set -euo pipefail
SITE="${PC_SITE:-https://your-profile-showcase.vercel.app/downloads/mycloudpc}"
[[ "${PREFIX:-}" == *com.termux* ]] || { echo "Run this in the My Cloud PC app or in Termux."; exit 1; }
die() { echo "$*" >&2; exit 1; }

tmp=$(mktemp -d); trap 'rm -rf "$tmp"; termux-wake-unlock >/dev/null 2>&1 || true' EXIT
curl -fsSL "$SITE/starter.tar.gz" | tar -xz -C "$tmp" && [ -f "$tmp/bin/wait.sh" ] || die "Download failed. Check the internet and run this again."
. "$tmp/bin/wait.sh"

echo
echo "The first setup takes about 15 to 30 minutes."
echo "You can leave and use other apps. Do not swipe this app away in Recents."
echo "If Android asks to let it run in the background, tap Allow."
echo
termux-wake-lock >/dev/null 2>&1 || true
export DEBIAN_FRONTEND=noninteractive
base() { apt-get update && apt-get full-upgrade -y -o Dpkg::Options::=--force-confold && apt-get install -y gh git curl; }
wait_for "Getting ready" 120 base

login() { gh auth login -h github.com -p https -w -s codespace; }
gh auth status -h github.com >/dev/null 2>&1 || login
me=$(gh api user --jq .login) || die "Cannot reach GitHub. Check the internet and run this again."
echo
echo "GitHub account: $me"
echo "Your cloud PC will be a private repository called mycloudpc in this account."
read -rp "Press Enter to use it, or type n for another account: " a
if [[ "$a" == [nN]* ]]; then
  echo "First switch the account in your browser at github.com."
  login; me=$(gh api user --jq .login); echo "GitHub account: $me"
fi
gh auth status -h github.com 2>&1 | grep -q "'codespace'" || gh auth refresh -h github.com -s codespace
gh auth setup-git -h github.com

dir="$HOME/mycloudpc"; r="$me/mycloudpc"
can_push() { [ "$(gh api "repos/$1" --jq .permissions.push 2>/dev/null)" = true ]; }
if [ -d "$dir/.git" ]; then
  old=$(git -C "$dir" config remote.origin.url 2>/dev/null | sed -E 's#^.*github\.com[:/]##; s#\.git$##') || old=
  if [ -z "$old" ] || ! can_push "$old"; then
    # Belongs to another account, or an earlier try stopped half way. Keep it, out of the way.
    keep="$dir-old-$(date +%Y%m%d-%H%M%S)"; mv "$dir" "$keep"; echo "Kept the earlier folder as $keep"
  fi
fi
if [ ! -d "$dir/.git" ]; then
  rmdir "$dir" 2>/dev/null || true
  [ ! -e "$dir" ] || die "Move or rename the folder $dir first, then run this again."
  found=$(gh repo list "$me" --limit 1000 --json name --jq '.[].name') || die "Cannot read your repositories. Run this again."
  if grep -qix mycloudpc <<< "$found" && gh api "repos/$r/contents/bin/pc" --silent 2>/dev/null; then
    gh repo clone "$r" "$dir"
  else
    if grep -qix mycloudpc <<< "$found"; then
      [ "$(gh api "repos/$r" --jq .size)" = 0 ] || die "$r already exists and is something else. Rename it on GitHub, then run this again."
      [ "$(gh api "repos/$r" --jq .private)" = true ] || die "$r is public. Make it private on GitHub, then run this again."
    else gh repo create "$r" --private; fi
    new=$(mktemp -d "$HOME/.mycloudpc-new.XXXXXX")
    cp -R "$tmp/." "$new/"
    git -C "$new" init -q; git -C "$new" symbolic-ref HEAD refs/heads/main
    git -C "$new" add -A
    git -C "$new" -c user.name="$me" -c user.email="$me@users.noreply.github.com" commit -q -m "My cloud PC"
    git -C "$new" remote add origin "https://github.com/$r.git"
    git -C "$new" push -q -u origin main || die "Could not upload to $r. Run this again."
    mv "$new" "$dir"
  fi
fi
git config --global user.name >/dev/null || git config --global user.name "$me"
git config --global user.email >/dev/null || git config --global user.email "$(gh api user --jq '"\(.id)+\(.login)@users.noreply.github.com"')"

# Bring older copies up to date, unless you changed these files yourself.
parts=(bin desktop phone .devcontainer .claude .mcp.json CLAUDE.md)
git -C "$dir" pull -q --ff-only 2>/dev/null || true
if [ -z "$(git -C "$dir" status --porcelain)" ] && ! git -C "$dir" log --format=%s -- "${parts[@]}" | grep -qvxE 'My cloud PC|Update My Cloud PC'; then
  for p in "${parts[@]}"; do cp -R "$tmp/$p" "$dir/"; done
  git -C "$dir" add -A
  if ! git -C "$dir" diff --cached --quiet; then
    git -C "$dir" commit -q -m "Update My Cloud PC"
    git -C "$dir" push -q || echo "Updated on this phone. Tap Save work later to upload it."
  fi
fi

bash "$dir/phone/setup.sh"
"$PREFIX/bin/pc" computer
echo "On a phone that is not yours, sign out when you finish: gh auth logout"
