import numpy as np, sys
from PIL import Image
from scipy.ndimage import gaussian_filter as G
def height(nm):
    n=np.asarray(nm.convert('RGB')).astype(np.float32)/127.5-1; z=np.maximum(n[...,2],0.2); p=-n[...,0]/z; q=n[...,1]/z  # slope to the right and down
    H,W=p.shape; fx=np.fft.fftfreq(W)*2*np.pi; fy=np.fft.fftfreq(H)*2*np.pi; X,Y=np.meshgrid(fx,fy); d=X*X+Y*Y; d[0,0]=1; F=(-1j*X*np.fft.fft2(p)-1j*Y*np.fft.fft2(q))/d; F[0,0]=0; return np.real(np.fft.ifft2(F)).astype(np.float32)
def cavity(h,scales):  # 0 flat, >0 deep
    o=0
    for s,w in scales: d=G(h,s*2)-G(h,s*.5); o=o+w*d/s
    return o
