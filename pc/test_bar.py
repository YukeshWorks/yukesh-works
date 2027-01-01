import sys,time,types;sys.path.insert(0,'.')
from PySide6.QtWidgets import *;from PySide6.QtGui import *;from PySide6.QtCore import *;from PySide6.QtTest import QTest
a=QApplication([]);import features as F
sent=[];F.media_key=lambda v:sent.append(v)
pr=types.SimpleNamespace(b=types.SimpleNamespace(play_move=lambda m:None,size_pct=lambda:100));b=F.MediaBar(pr);b.show_for(400,300,"Starboy Tamil  - weeknd(vaara i…")
im=QPixmap(330*4,70*4*3);im.fill(QColor("#26332b"));p=QPainter(im);p.scale(4,4)
def shot(i):b.render(p,QPoint(8,8+70*i)) 
def grab(i):
    pm=QPixmap(b.size()*4);pm.setDevicePixelRatio(4);pm.fill(Qt.transparent);b.render(pm,QPoint(),QRegion(),QWidget.DrawChildren);p.drawPixmap(8,8+70*i,pm)
b.sync(True);grab(0);QTest.mouseClick(b.keys["play"],Qt.LeftButton);b.sync(True);assert not b.keys["play"].on and b.holding();grab(1)
b.pressed_at-=5;b.sync(False);assert b.holding();QTest.mouseClick(b.keys["play"],Qt.LeftButton);assert b.keys["play"].on and not b.holding()
QTest.mouseClick(b.keys["next"],Qt.LeftButton);QTest.mouseClick(b.keys["prev"],Qt.LeftButton);b.keys["next"].setAttribute(Qt.WA_UnderMouse);b.keys["play"].setAttribute(Qt.WA_UnderMouse);grab(2)
p.end();im.save('installer_out/bar.png');print([hex(x) for x in sent],b.size(),b.keys["play"].toolTip())
# the hover logic
cl=next(c for c in vars(F).values() if isinstance(c,type) and 'media_tick' in vars(c))
o=types.SimpleNamespace(b=types.SimpleNamespace(cfg={},trick=1,wait=0,dance=0,beat=0,beat_len=.5,loud=1),media=types.SimpleNamespace(playing=True,title='x',artist='y',peak=lambda:0,meter=None),mbar=b,mbar_t=0,buddy_global=lambda:(400,300),calm=lambda:False,beat_prev=0,dance_t=0,groove=lambda *a:None)
b.hide();cl.media_tick(o,QPoint(400,300),10,5,80);print('shown',b.isVisible());cl.media_tick(o,b.frameGeometry().center(),20,5,80);print('kept',b.isVisible());cl.media_tick(o,QPoint(0,0),30,500,80);print('hidden',not b.isVisible())
