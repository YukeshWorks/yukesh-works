import os,shutil,glob
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
A='/home/claude/apkbuild/pd/assets/anim/';M=dict(box='boxer',camp='campfire',smk='smoke_a',smk2='smoke_b',roof='guitar',pulse='pulse_spider',hex='hex_spider',mechspider='mech_spider',w_spider='spider')
def one(k):
    d=A+M.get(k,k[2:] if k.startswith('w_') else k);assert os.path.isdir(d),d;shutil.rmtree(d);os.makedirs(d);n=0
    for f in sorted(glob.glob(f'/tmp/reel/{k}/*.webp')):o=d+'/'+os.path.basename(f);Image.open(f).convert('RGBA').save(o,quality=82,alpha_quality=80,method=5);n+=os.path.getsize(o)
    shutil.copy(f'/tmp/reel/{k}/reel',d+'/reel');return os.path.basename(d),n//1024
with ThreadPoolExecutor(2) as e:r=list(e.map(one,sorted(os.listdir('/tmp/reel'))));print(len(r),sum(x[1] for x in r)//1024,'MB',r)
print([k for k in os.listdir(A) if not os.path.exists(A+k+'/reel')])
