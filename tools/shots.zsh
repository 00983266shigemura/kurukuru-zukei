# くるくる ずけい ── 画面の撮影（CCが目で確かめる用・無音の複製で）。使い方＝ zsh tools/shots.zsh [--pre=なまえ] [tag…]
#   tag＝home / play1〜3 / ans1〜3 / result1〜3 / homeafter / zukan / zukancat1〜5 / zukanall1〜5 / zukanfull1〜5 / zbig / grown
#   （tools/fit_check.html の meas の なまえ。zbig・grown は 撮影だけの 入口）。timer〈tag〉＝そのまま（この アプリは 制限時間が いつも 出る）
#   --pre＝できる ファイルの 頭（ふだん shot → logs/shot_〈tag〉.png。直す前は --pre=before）
#   写し元＝ちえの もり tools/shots.zsh（v14）。ブラウザは 時間上限つき・終わったら 必ず 消える 道具（headless_run.zsh）だけで 開く
ROOT="${0:A:h:h}"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
PRE="shot"
if [[ "${1:-}" == --pre=* ]]; then PRE="${1#--pre=}"; shift; fi
[[ $# -ge 1 ]] || set -- home play1 ans1 play2 ans2 play3 ans3 result1 zukan zbig grown
mkdir -p "$ROOT/logs"
/usr/bin/python3 "$ROOT/tools/mkpage.py" > /dev/null || exit 1
for t in "$@"; do
  zsh /Users/shigemurasatoshi/dev/AI_Operating_Vault/50_tools/headless_run.zsh 90 "$CHROME" --headless=new --disable-gpu --no-sandbox --allow-file-access-from-files --virtual-time-budget=20000 --window-size=1024,700 --hide-scrollbars --blink-settings=preferredColorScheme=1 \
    --screenshot="$ROOT/logs/${PRE}_$t.png" "file://$ROOT/tools/fit_check.html#size=1024x640&shot=$t" > /dev/null 2>&1
  [[ -s "$ROOT/logs/${PRE}_$t.png" ]] && print "✓ $t → logs/${PRE}_$t.png" || print "✕ $t"
done
