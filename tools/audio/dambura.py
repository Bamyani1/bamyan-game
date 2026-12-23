# Own tune on two plucked strings (Karplus-Strong), strummed in a galloping rhythm.
import numpy as np, wave, sys
R=44100; rng=np.random.default_rng(7)
def pluck(f,d,bright=.5,damp=.996):
    n=int(R*d); p=R/f; N=int(p); fr=p-N-.5
    x=rng.uniform(-1,1,N)
    for _ in range(int(3*(1-bright))+1): x=.5*(x+np.roll(x,1))
    x-=np.roll(x,int(N*.17))*.8
    out=np.empty(n+N); out[:N]=x; prev=0
    # block-wise averaging filter
    i=N
    while i<n+N:
        m=min(N-1,n+N-i); a=out[i-N:i-N+m]; b=np.concatenate([[out[i-N-1] if i-N-1>=0 else 0],a[:-1]])
        out[i:i+m]=damp*((.5+max(0,.5-fr)*.0)*a+.5*b); i+=m
    return out[:n]
base=146.8 # D3
S=[0,2,3,5,7,9,10,12,14,15] # minor-ish mode with raised sixth
f=lambda s:base*2**(s/12)
phr=[[7,7,9,7,5,3],[5,5,7,5,3,2],[3,2,0,2,3,5],[7,5,3,2,0,0],[12,12,10,9,7,9],[10,9,7,5,7,7],[5,7,5,3,2,3],[2,3,2,0,0,0]]
order=[0,1,0,3,4,5,6,7,2,3,4,5,0,1,6,7]
beat=.31; T=len(order)*6*beat; L=int(R*T); mix=np.zeros(L+R*3)
def put(t,s,g): i=int(t*R); mix[i:i+len(s)]+=s*g
t=0
for bi,b in enumerate(order):
    for k,s in enumerate(phr[b]):
        h=rng.normal(0,.006); acc=1. if k in(0,3) else .72
        put(max(0,t+h),pluck(f(s)*(1+rng.normal(0,.0006)),1.5,.55,.9955),.5*acc)
        put(max(0,t+h+.008),pluck(f(-5),1.3,.4,.995),.33*acc)          # open lower string
        if k%3!=2 or bi%4==3: put(t+beat*.5+h,pluck(f(s),.7,.7,.992),.24); put(t+beat*.5+h+.006,pluck(f(-5),.6,.6,.99),.17)
        if k in(0,3):                                                   # finger tap on the wood
            n=int(R*.05); put(max(0,t+h),np.sin(2*np.pi*190*np.arange(n)/R)*np.exp(-np.arange(n)/(R*.011)),.12)
        t+=beat
mix[:R*3]+=mix[L:L+R*3]; mix=mix[:L]                                    # tail wraps for a clean loop
F=np.fft.rfft(mix); q=np.fft.rfftfreq(L,1/R)
body=1+1.3*np.exp(-((q-210)/70)**2)+1.0*np.exp(-((q-480)/120)**2)+.5*np.exp(-((q-1150)/300)**2)
F*=body/(1+(q/4200)**4)*(q>70); mix=np.fft.irfft(F,L); mix/=np.abs(mix).max(); mix=np.tanh(mix*1.6)*.7
pad=int(.12*R); out=np.concatenate([mix[-pad:],mix,mix[:pad*2]])
w=wave.open(sys.argv[1],'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(R); w.writeframes((out*32000).astype('<i2').tobytes()); print(T)
