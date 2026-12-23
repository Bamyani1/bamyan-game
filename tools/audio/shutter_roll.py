# A steel roller shutter going up: slats clicking over the drum, a rattle and a stop.
import numpy as np, wave, sys
R=44100; rng=np.random.default_rng(3); n=int(R*3.5); t=np.arange(n)/R; x=np.zeros(n)
def ring(d,fs,dec): k=np.arange(int(R*d))/R; return sum(rng.uniform(.4,1)*np.sin(2*np.pi*f*k+rng.uniform(0,6))*np.exp(-k/dec/rng.uniform(.7,1.3)) for f in fs)
def put(at,s,g): i=int(at*R); m=min(len(s),n-i); x[i:i+m]+=s[:m]*g
at=.05
while at<3.05:
    u=at/3.05; sp=np.sin(np.pi*min(1,max(.06,u)))*.8+.25
    put(at,ring(.09,rng.uniform([420,900,1700,2900],[620,1300,2500,4300]),.014),.32*rng.uniform(.6,1)); at+=.052/sp*rng.uniform(.9,1.1)
noise=np.convolve(rng.normal(0,1,n),np.ones(9)/9,'same')*(.05+.05*np.sin(2*np.pi*11*t)**2)*np.clip(np.sin(np.pi*np.clip(t/3.1,0,1)),0,1); x+=noise
put(3.08,ring(.4,[140,230,510,880,1500],.07),.9); x/=np.abs(x).max(); x=np.tanh(x*1.5)*.7
w=wave.open(sys.argv[1],'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(R); w.writeframes((x*32000).astype('<i2').tobytes())
