#!/bin/bash
# The new look for the parts that are not in the Java source: first page, older pages, widgets.
set -euo pipefail
cd "$1"; grep -q "versionName: '\?2\.8" apktool.yml || { echo "the base must be PulseDeck 2.8"; exit 1; }
sed -i "s/versionCode: .*/versionCode: 20/;s/versionName: .*/versionName: '3.0'/" apktool.yml
python3 -I - <<'P'
import re
def edit(p, *pairs):
    s = open(p).read()
    for a, b in pairs:
        assert a in s, (p, a); s = s.replace(a, b)
    open(p, 'w').write(s)
# Home is the first page; the old name stays as a door to it, so icons and widgets already on the phone keep working
s = open('AndroidManifest.xml').read()
m = re.search(r'\n *<activity [^>]*android:name="\.Dashboard">.*?</activity>', s, re.S); old = m.group(0)
new = '\n        <activity android:exported="false" android:launchMode="singleTop" android:name=".Home"/>' + old.replace('<activity ', '<activity-alias android:targetActivity=".Home" ').replace('</activity>', '</activity-alias>').replace(' android:launchMode="singleTop"', '')
open('AndroidManifest.xml', 'w').write(s.replace(old, new))
# soft fills, no outlines
for n, c, r in (('outer', '101011', 26), ('panel', '1b1b1d', 16), ('chip', '232326', 16)):
    open(f'res/drawable/{n}.xml', 'w').write(f'<?xml version="1.0" encoding="utf-8"?>\n<shape xmlns:android="http://schemas.android.com/apk/res/android"><solid android:color="#ff{c}"/><corners android:radius="{r}.0dip"/></shape>\n')
# numbers under an animation: plain text with a shadow instead of a box
edit('res/layout/anim_widget.xml', ('android:background="@drawable/anim_card"', 'android:shadowColor="#e6000000" android:shadowRadius="5.0" android:shadowDy="1.0" android:fontFamily="sans-serif-medium"'))
edit('res/layout/widget.xml', ('android:fontFamily="monospace"', 'android:fontFamily="sans-serif"'), ('#ff9cdffd', '#ff9a9aa2'), ('text="Dashboard"', 'text="Open app"'), ('text="RAM USED"', 'text="Memory"'), ('text="BATTERY"', 'text="Battery"'), ('text="STORAGE"', 'text="Storage"'), ('text="NETWORK"', 'text="Network"'), ('#ffd8d8dc', '#ff7cf2c6'))
edit('res/xml/widget.xml', ('<appwidget-provider ', '<appwidget-provider android:previewLayout="@layout/widget" '))
# the pages from before: same colours, no outlines
T = {'-0xdecbbd': '-0xdcdcda', '-0xefe6dd': '-0xe4e4e3', '-0xf4ede6': '-0xefefef', '-0xf1e8e0': '-0xe9e9e8', '-0x110901': '-0xb0b0b', '-0x6e1511': '-0x830d3a', '-0x513e30': '-0x65655e'}
n = 0
for f in ('SideUi', 'SideHub', 'EdgePanelService', 'EdgeHandle'):
    p = f'smali/app/pulsedeck/{f}.smali'; s = open(p).read()
    for a, b in T.items(): s, k = re.subn(r'(const v\d+, )' + a + r'\b', r'\g<1>' + b, s); n += k
    if f == 'SideUi':
        s, k = re.subn(r'(\.method static tile.*?)    invoke-virtual \{v0, p0, p2\}, Landroid/graphics/drawable/GradientDrawable;->setStroke\(II\)V\n', r'\1', s, flags=re.S); assert k == 1
    open(p, 'w').write(s)
assert n >= 8, n
P
