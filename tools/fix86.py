# Lehmfeld unten rechts: gedruckte 8 durch eine 6 ersetzen (Ziffer aus dem Wolle-6-Chip übernommen)
from PIL import Image; import numpy as np, cv2
Image.MAX_IMAGE_PIXELS=None
im=Image.open('brett/clean_full.png').convert('RGB'); A=np.asarray(im).copy()
def box(x,y,R=170): px,py=x+1700,y+1000; return py-R,py+R,px-R,px+R
y0,y1,x0,x1=box(7030,6535); ch=A[y0:y1,x0:x1].copy()
s0,s1,t0,t1=box(4676,4091); six=A[s0:s1,t0:t1].astype(int)
# Ziffer-Masken: sehr dunkle Pixel innerhalb des Chips
lum8=ch.astype(int).mean(2); lum6=six.mean(2)
yy,xx=np.mgrid[0:340,0:340]; inside=(yy-170)**2+(xx-170)**2<120**2
m8=((lum8<90)&inside).astype(np.uint8)*255
m8=cv2.dilate(m8,np.ones((9,9),np.uint8))
fill=cv2.inpaint(ch,m8,9,cv2.INPAINT_TELEA)
# weiche Alpha der 6 aus der Helligkeit
bg6=np.median(lum6[inside&(lum6>120)])
a6=np.clip((110-lum6)/70,0,1)*inside
dig=np.asarray([20,14,10])  # Ziffernfarbe wie die 8
out=(fill*(1-a6[...,None])+dig*a6[...,None]).astype(np.uint8)
A[y0:y1,x0:x1]=out
Image.fromarray(out).save('chip_fix.png')
Image.fromarray(A).save('brett/clean_full.png')
print('ok')
