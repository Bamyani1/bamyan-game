import { C } from './kilim';
const f = (n: string) => `${import.meta.env.BASE_URL}assets/fonts/${n}.woff2`;
export const CSS = /* css */ `
@font-face{font-family:Kufi;src:url(${f('reem-kufi-latin-wght-normal')}) format('woff2');font-weight:400 700;unicode-range:U+0000-05FF,U+2000-200B,U+200E-2FFF;font-display:block}
@font-face{font-family:Kufi;src:url(${f('reem-kufi-arabic-wght-normal')}) format('woff2');font-weight:400 700;unicode-range:U+0600-06FF,U+200C-200D,U+FB50-FEFF;font-display:block}
@font-face{font-family:Alegreya Sans;src:url(${f('alegreya-sans-latin-400-normal')}) format('woff2');font-weight:400}
@font-face{font-family:Alegreya Sans;src:url(${f('alegreya-sans-latin-400-italic')}) format('woff2');font-weight:400;font-style:italic}
@font-face{font-family:Alegreya Sans;src:url(${f('alegreya-sans-latin-700-normal')}) format('woff2');font-weight:700}
@font-face{font-family:Alegreya Sans;src:url(${f('alegreya-sans-latin-800-normal')}) format('woff2');font-weight:800}
@font-face{font-family:Vazirmatn;src:url(${f('vazirmatn-arabic-wght-normal')}) format('woff2');font-weight:100 900}
html{font-size:clamp(14.5px,min(1vw,1.7778vh),48px)}
html:not(.dari) .fa{display:none!important}
#ui h1,#ui h2,#ui h3,#ui .b-item,.b-obj b,.b-prompt,.b-toast b,.b-place,.b-title-fa,.b-sub b{word-spacing:.14em}
#ui{position:fixed;inset:0;z-index:20;pointer-events:none;overflow:hidden;color:${C.plaster};font:400 1.125rem/1.35 'Alegreya Sans',Vazirmatn,sans-serif;-webkit-font-smoothing:antialiased;--sh:0 .06rem .12rem rgba(18,12,6,.95),0 0 .3rem rgba(18,12,6,.6),0 0 .8rem rgba(18,12,6,.6)}
#ui *{box-sizing:border-box}
#ui .fa{font-family:Vazirmatn,sans-serif;direction:rtl;unicode-bidi:isolate}
#ui .kufi{font-family:Kufi,Vazirmatn,sans-serif}
#ui [hidden]{display:none!important}
#ui button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;text-align:left}
.b-hud{position:absolute;inset:0;transition:opacity .35s}
.b-hud.off,#ui.ended .b-hud,#ui.ended .b-toasts{opacity:0}
/* map corner */
.b-corner{position:absolute;left:2rem;bottom:1.9rem;width:12.5rem}
.b-corner canvas{display:block}
.b-mini{width:12.5rem;height:12.5rem}
.b-bars{width:12.5rem;height:1.7rem;margin-top:.3rem}
/* only while they help: Hud.need */
.b-mini,.b-bars,.b-timer{transition:opacity .4s}.b-hud.nomap .b-mini,.b-hud.nomap .b-place,.b-hud.novital .b-bars,.b-timer.rest,.b-hud.story .b-place.on.old{opacity:0!important}
.b-place{position:absolute;left:0;bottom:calc(100% + .45rem);font:500 1.05rem Kufi;text-shadow:var(--sh);white-space:nowrap;opacity:0;transition:opacity .6s}
.b-place::before{content:'';position:absolute;inset:-1.1rem -2.6rem -.9rem -2rem;z-index:-1;background:radial-gradient(closest-side,rgba(18,12,6,.5),rgba(18,12,6,.28) 55%,rgba(18,12,6,0))}.b-place.on{opacity:1}.b-place.on.old{opacity:.84}.b-place b{font-weight:500}.b-place .fa{margin-left:.6rem;font-size:.95em;color:#e5d6b6}.b-place small{display:block;font:500 1rem/1.3 'Alegreya Sans';color:#e5d6b6}.b-place small.by{margin-top:.15rem;color:#f2bd6b}.b-place small.by .fa{font-size:.95em}
.b-place .nw{color:#ffd592}
.b-heat{position:absolute;left:calc(100% + .9rem);bottom:0;display:flex;gap:.35rem;align-items:center;text-shadow:var(--sh);white-space:nowrap;font-weight:700}
.b-heat i{width:1.05rem;height:1.05rem;transform:rotate(45deg);background:rgba(26,20,17,.55);border:.12rem solid ${C.plaster};margin:0 .15rem}
.b-heat i.on{background:${C.madder}}
/* money that came in or went out */
.b-cash{position:absolute;left:calc(100% + .9rem);bottom:2.3rem;white-space:nowrap;text-shadow:var(--sh);transition:opacity .45s}.b-cash b{font:500 1.3rem Kufi;word-spacing:.14em;font-variant-numeric:tabular-nums}.b-cash span{margin-left:.7rem;font-weight:800;font-size:1.2rem;color:#ffd98a}.b-cash span.less{color:#ffb39e}.b-cash.in{animation:b-in .3s cubic-bezier(.2,.8,.2,1)}.b-cash.out{opacity:0}#ui:has(.b-sub:not([hidden])) .b-cash{bottom:7.2rem}
@keyframes b-in{from{opacity:0;transform:translateY(.9rem)}}@keyframes b-side-in{from{opacity:0;transform:translateX(-1.4rem)}}@keyframes b-drop{from{transform:translateY(-3.2rem);opacity:0}}@keyframes b-show{from{opacity:0}}
/* objective */
.b-obj{position:absolute;left:2rem;top:1.8rem;max-width:25rem;padding-left:1.15rem;text-shadow:var(--sh)}.b-obj::before{content:'';position:absolute;inset:-2rem -4rem -1.4rem -3rem;z-index:-1;background:radial-gradient(closest-side,rgba(18,12,6,.4),rgba(18,12,6,.22) 55%,rgba(18,12,6,0))}
#ui.busy .b-obj,#ui.titled .b-obj,#ui.titled .b-mk,#ui.titled .b-teach,#ui.titled .s-team,#ui.titled .k-key,#ui.titled .k-air{visibility:hidden}
.b-obj canvas{position:absolute;left:0;top:.25rem;width:.55rem;height:calc(100% - .4rem)}
.b-obj.new{animation:b-side-in .45s cubic-bezier(.2,.8,.2,1)}.b-obj.new canvas{animation:b-weave .7s cubic-bezier(.3,.1,.1,1)}@keyframes b-weave{from{clip-path:inset(0 0 100% 0)}to{clip-path:inset(0)}}.b-obj b{display:block;font:500 1.32rem/1.25 Kufi}
.b-obj>span{display:block;font-size:1.1rem;line-height:1.55;margin-top:.2rem}
.b-obj .aim{display:block;font:500 .95rem/1.3 Kufi;color:#f2bd6b;margin-bottom:.15rem}.b-obj:not(.why) .aim{display:none}.b-obj:not(.how) .full,.b-obj.how .gist,.b-obj.big .full,.b-obj.big .gist{display:none!important}
/* a new goal comes large into the middle and goes to its corner when he has read it */
.b-obj.big{left:50%;top:9%;max-width:46rem;width:max-content;padding:0;transform:translateX(-50%);text-align:center;animation:b-big .4s cubic-bezier(.2,.8,.2,1)}.b-obj.big canvas{display:none}.b-obj.big::before{inset:-2.4rem -7rem -2rem;background:radial-gradient(closest-side,rgba(18,12,6,.62),rgba(18,12,6,.4) 60%,rgba(18,12,6,0))}.b-obj.big b{font-size:2rem;line-height:1.2}.b-obj.big>span{font-size:1.3rem;line-height:1.4;margin-top:.35rem}.b-obj.big .aim{font-size:1.2rem;margin-bottom:.3rem}@keyframes b-big{from{opacity:0;transform:translateX(-50%) scale(1.12)}}
.b-obj.known>b+.fa~span{display:none}.b-obj.did b::after{content:'✓';margin-left:.6rem;color:#8fd6c6;font-weight:700}.b-obj.did b{color:#cfe9e0}.b-obj.did>b+.fa~span{display:none}.b-obj.did{animation:b-did 1.3s both}@keyframes b-did{0%{transform:none}12%{transform:scale(1.05)}30%{transform:none;opacity:1}80%{opacity:1}100%{opacity:0;transform:translateX(-1rem)}}.b-obj{transform-origin:left top}
.b-obj.look{animation:b-look 1.1s 3 ease-in-out}@keyframes b-look{50%{transform:scale(1.07);color:#ffd48a}}.look .b-mk>div{animation:b-mklook 1.1s 3 ease-in-out}@keyframes b-mklook{50%{scale:1.35}}
.b-teach{position:absolute;left:50%;bottom:27%;transform:translateX(-50%);max-width:44rem;text-align:center;text-shadow:var(--sh);animation:b-show .3s}.b-teach span{display:block;font:500 1.25rem/1.6 'Alegreya Sans'}.b-teach .b-key{display:inline-grid}.b-teach .fa{font:500 1.14rem/1.7 Vazirmatn;color:#f0e6d0}.b-teach::before{content:'';position:absolute;inset:-1rem -3rem;z-index:-1;background:radial-gradient(closest-side,rgba(20,13,8,.62),rgba(20,13,8,.42) 55%,rgba(20,13,8,0))}.b-teach.did{opacity:0;transition:opacity .5s .35s}.b-teach.did span:first-child::after{content:' ✓';color:#8fd6c6;font-weight:700}
.b-banner p.tip{margin-top:.9rem;color:#ffd48a}.b-banner p.tip+.tip{margin-top:.1rem}.b-now p.why{color:#eadfc9;margin-bottom:.2rem}
#ui .two{font:400 .82em/1.3 Vazirmatn;color:#c5b999;word-spacing:0;margin-left:.6rem;display:inline-block}#ui .b-item .two{font-size:1.05rem}#ui .b-item small .two,#ui .b-row small .two,#ui .b-ask b .two,#ui .b-ctl dd .two,#ui .b-map .b-tabs .two{display:block;margin:.1rem 0 0;font-size:.95rem;width:max-content;max-width:100%}#ui .b-tabs .two,#ui .b-book .tab .two{font-size:.72em;margin-left:.45rem;opacity:.85}#ui .b-ctl dd .two{font-size:.86em;margin:0;width:fit-content;white-space:normal;text-wrap:balance}.b-leg div{flex-wrap:wrap;row-gap:0}#ui .b-leg .two{flex-basis:100%;margin:-.15rem 0 0 1.75rem;text-align:left}.b-act h4 .fa{font:500 1.05rem/1.4 Vazirmatn;color:#e5d6b6;margin-left:.7rem;display:inline-block}.b-act p.fa,.b-book small.fa,.b-now p.fa,.b-more p.fa{font-size:.98rem;line-height:1.55;width:max-content;max-width:100%}.b-act .keys div{flex-wrap:wrap;row-gap:0}.b-act .keys .fa{flex-basis:100%;font-size:.95rem;color:#c5b999}#ui .b-item{display:flex;flex-wrap:wrap;align-items:baseline;column-gap:.6rem}#ui .b-item .two{margin-left:0}#ui .b-item small{flex-basis:100%}#ui .b-own button .two{margin:0;justify-self:start}#ui .b-say .two{display:block;direction:rtl;text-align:left;margin:.1rem 0 0}.b-main .go .fa{font:500 1.1rem Vazirmatn;color:#f0e6d0}.b-gauge .fa{font-weight:500;font-size:.98rem;margin-top:-.3rem}.b-book .foot .fa{margin-left:1.2rem;font-size:.98rem}.b-tip.fa{margin-top:.3rem}
.b-said{max-width:46rem;display:grid;gap:1.1rem}.b-said b{font:500 1.05rem/1.3 Kufi;color:#f2bd6b}.b-said p{margin:.15rem 0 0;font-size:1.25rem;line-height:1.35}.b-said p.fa{font-size:1.12rem;line-height:1.7;color:#d8cdb5;width:max-content;max-width:100%}
/* Dari under the English: goals, notices, prompts, marks */
.b-obj .fa,.b-toast .fa,.b-mk .fa{width:max-content;max-width:100%}.b-obj>.fa{font-size:1.02rem;line-height:1.6;margin-top:0;color:#f0e6d0}.b-obj>b+.fa{font-weight:600;font-size:1.14rem;color:#fff}.b-meter .fa{display:block;font-weight:500;font-size:.98rem;line-height:1.6}#ui .b-toast b.fa{font:600 1.06rem/1.6 Vazirmatn}.b-toast>span.fa{font-size:1rem;line-height:1.6;margin-top:.15rem;color:#e8dcc2}.b-prompt .fa{font-size:1.14rem;color:#f0e6d0}.b-mk .fa{font-weight:500;font-size:.95rem;line-height:1.4}.b-banner p.fa{font:500 1.2rem/1.7 Vazirmatn;color:#e5d6b6}.b-banner .go .fa{font:500 1.05rem/1.4 Vazirmatn;color:#e5d6b6}
.b-meter{margin-top:.6rem;font-weight:700;font-size:1rem}
.b-meter div{height:.42rem;width:13rem;margin-top:.25rem;background:rgba(26,20,17,.7);outline:.1rem solid rgba(234,223,201,.75)}
.b-obj.big .b-meter div{margin-inline:auto}
.b-meter div i{display:block;height:100%;background:${C.ochre};transform-origin:left}
.b-beat{position:absolute;left:50%;bottom:22%;width:17rem;height:.9rem;margin-left:-8.5rem;background:rgba(26,20,17,.7);outline:.1rem solid rgba(234,223,201,.75)}
.b-beat i{position:absolute;top:0;bottom:0;right:0;width:24%;background:${C.ochre};opacity:.75}
.b-beat b{position:absolute;top:-.35rem;bottom:-.35rem;width:.28rem;margin-left:-.14rem;background:#fff6e2;left:calc(var(--k)*100%)}
.b-beat.good i{opacity:1;background:#ffd98a}.b-beat.bad b{background:#ff9a7c}
.b-timer{position:absolute;top:1.6rem;left:50%;transform:translateX(-50%);font:500 2.2rem/1 Kufi;font-variant-numeric:tabular-nums;text-shadow:var(--sh)}
.b-timer.low{color:#ffb39e}
.b-count{position:absolute;left:0;right:0;top:27%;text-align:center;font:600 8.5rem/1 Kufi;text-shadow:var(--sh);opacity:0}
.b-count.in{animation:b-count .9s ease-out both}
@keyframes b-count{0%{opacity:0;transform:scale(1.7)}18%{opacity:1;transform:scale(1)}70%{opacity:1}100%{opacity:0;transform:scale(.92)}}
/* drift points */
.b-drift{position:absolute;left:0;right:0;top:13%;text-align:center;text-shadow:var(--sh);font:500 1.15rem/1.2 'Alegreya Sans'}.b-drift[hidden]{display:none}
.b-drift b{display:block;font:600 3.4rem/1.05 Kufi;font-variant-numeric:tabular-nums}.b-drift i{display:inline-block;font:600 1.5rem/1.2 Kufi;color:#ffd98a}
.b-drift.up i{animation:b-pop .35s ease-out}.b-drift.done b{color:#ffd98a}.b-drift.lost{color:#ff9a7c}@keyframes b-pop{0%{transform:scale(1.9)}100%{transform:scale(1)}}
/* speed */
.b-speed{position:absolute;right:2.2rem;bottom:1.7rem;text-align:right;text-shadow:var(--sh)}
.b-speed b{font:500 3.6rem/.9 Kufi;font-variant-numeric:tabular-nums}
.b-speed small{font-size:1.1rem;margin-left:.4rem}
.b-speed div{height:.36rem;width:9rem;background:rgba(26,20,17,.65);margin:.55rem 0 0 auto}
.b-speed .fuel{height:.22rem;margin-top:.3rem}.b-speed .fuel i{background:#d9a441}
.b-speed div i{display:block;height:100%;background:${C.turq};transform-origin:right}
/* prompt */
.b-prompt::before{content:'';position:absolute;inset:-1rem -3rem;z-index:-1;background:radial-gradient(closest-side,rgba(20,13,8,.62),rgba(20,13,8,.42) 55%,rgba(20,13,8,0))}.b-prompt{position:absolute;left:50%;bottom:27%;transform:translateX(-50%);display:flex;align-items:center;gap:.7rem;width:max-content;max-width:min(38rem,100vw - 38rem);font:500 1.25rem Kufi;text-shadow:var(--sh)}.b-prompt .b-key{flex:none}.b-prompt .fa{display:inline-block}.b-prompt.long .fa{display:block}.b-prompt div>span:first-child{margin-right:.7rem}
/* on foot beside the hero, not over him; one hint at a time */
#ui.foot .b-prompt,#ui.foot .b-teach{left:58%;transform:none;max-width:min(34rem,40vw);text-align:left}#ui.foot .b-teach .fa{margin-right:auto}#ui:has(.b-toast:not(.out)) .b-teach{visibility:hidden}
.b-key.b-key.sm{min-width:1.42rem;height:1.42rem;padding:0 .36rem;margin:0 .2rem .1rem 0;font-size:.88rem;vertical-align:middle;box-shadow:0 .13rem 0 #8d7650}.b-key.sm+.b-key.sm{margin-left:-.02rem}#ui .b-key.pic{background:none;box-shadow:none;padding:0;min-width:0;width:2.7rem;height:2.7rem;margin-block:-.35rem;filter:drop-shadow(0 .06rem .12rem rgba(18,12,6,.9))}#ui .b-key.sm.pic{width:2.1rem;height:2.1rem;margin:-.4rem .1rem -.3rem 0}.b-key.pic svg{width:100%;height:100%;display:block}.b-key{display:inline-grid;place-items:center;min-width:2rem;height:2rem;padding:0 .5rem;background:${C.plaster};color:${C.soot};font:700 1.05rem 'Alegreya Sans';text-shadow:none;box-shadow:0 .2rem 0 #8d7650,0 .35rem .7rem rgba(18,12,6,.5);border-radius:.22rem}
/* subtitles */
.b-sub{position:absolute;left:50%;bottom:7.5%;transform:translateX(-50%);width:max-content;max-width:min(46rem,56vw,100vw - 35rem);text-align:center;padding:.55rem 1.5rem .65rem;text-shadow:0 .06rem .1rem #140d08,0 0 .35rem rgba(20,13,8,.95),0 0 .9rem rgba(20,13,8,.8)}.b-sub::before{content:'';position:absolute;inset:-1.4rem -5rem;z-index:-1;background:radial-gradient(closest-side,rgba(20,13,8,.74),rgba(20,13,8,.6) 45%,rgba(20,13,8,.24) 75%,rgba(20,13,8,0))}
.b-sub b{display:block;font:500 1.02rem/1.3 Kufi;color:#f2bd6b}
.b-sub p{margin:.1rem 0 0;font-size:calc(1.42rem*var(--subs,1));line-height:1.28;text-wrap:balance}
.b-sub p.fa{font-size:calc(1.26rem*var(--subs,1));line-height:1.7;color:#f0e6d0}
.subbox .b-sub{background:rgba(14,9,5,.86)}.subbox .b-sub::before{display:none}
/* toasts */
.b-toasts{position:absolute;right:2.2rem;top:1.8rem;width:21rem;display:grid;grid-template-columns:minmax(0,1fr);gap:.7rem;transition:top .35s}
/* under a goal that is large */#ui:has(.b-obj.big) .b-toasts{top:9.5rem}
.b-toast{background:var(--wv) 0 0/.55rem auto repeat-y,rgba(18,34,63,.92);padding:.75rem 1rem .8rem 1.45rem;animation:b-in .32s cubic-bezier(.2,.8,.2,1);transition:opacity .5s,transform .5s}
.b-toast b{display:block;font:500 1.15rem/1.3 Kufi}.b-toast>span{display:block;font-size:1.08rem;line-height:1.32}
.b-toast.out{opacity:0;transform:translateX(1.5rem)}
/* markers */
.b-mk{position:absolute;left:0;top:0;will-change:transform;text-align:center}
.b-mk>div{position:absolute;transform:translate(var(--tx,-50%),-.85rem);display:grid;justify-items:center;white-space:nowrap;font-weight:700;font-size:1rem;line-height:1.15;text-shadow:var(--sh)}
.b-mk.l{--tx:-.85rem}.b-mk.l>div{justify-items:start}.b-mk.r{--tx:calc(-100% + .85rem)}.b-mk.r>div{justify-items:end}
.b-mk.up>div{transform:translate(var(--tx,-50%),calc(-100% + .85rem))}.b-mk.up canvas{order:9}
.b-mk canvas{width:1.7rem;height:1.7rem}.b-mk.bare span:not(.ar){display:none}.b-mk.under span,.b-mk.mute span:not(.ar):not(.d),.b-mk.second .d{display:none}.b-mk.second canvas{width:1.2rem;height:1.2rem}
.b-mk .ar{position:absolute;width:0;height:0;border:.42rem solid transparent;border-left:.72rem solid ${C.plaster};left:0;top:0;margin:-.42rem 0 0 -.3rem;filter:drop-shadow(0 0 .15rem #140d08)}
/* photo */
.b-photo{position:absolute;inset:16% 25% 14%}
.b-photo i{position:absolute;width:3.4rem;height:3.4rem;border:.16rem solid ${C.plaster};opacity:.9;filter:drop-shadow(0 0 .2rem rgba(0,0,0,.6))}
.b-photo i:nth-child(1){left:0;top:0;border-right:0;border-bottom:0}.b-photo i:nth-child(2){right:0;top:0;border-left:0;border-bottom:0}.b-photo i:nth-child(3){left:0;bottom:0;border-right:0;border-top:0}.b-photo i:nth-child(4){right:0;bottom:0;border-left:0;border-top:0}
.b-photo u{position:absolute;left:50%;top:50%;width:2.4rem;height:2.4rem;margin:-1.2rem;border:.13rem solid ${C.plaster};border-radius:50%;opacity:.85}
.b-photo.good u{border-color:${C.ochre};background:rgba(220,154,53,.35)}
.b-photo b{position:absolute;left:0;right:0;top:-2.7rem;text-align:center;font:500 1.15rem Kufi;white-space:pre;text-shadow:var(--sh)}
.b-photo p{position:absolute;left:50%;transform:translateX(-50%);width:max-content;max-width:90vw;bottom:-3.3rem;text-align:center;margin:0;padding:.25rem .9rem;background:rgba(16,11,7,.6);text-shadow:var(--sh)}
.b-photo p:empty{display:none}.shoot .b-obj{visibility:hidden}
#ui:has(.b-sub:not([hidden])) .b-photo p{visibility:hidden}
.b-flash{position:absolute;inset:0;background:#fff;opacity:0}
.b-ear{position:absolute;left:50%;top:80%;width:74vh;height:74vh;margin:-37vh 0 0 -37vh;border-radius:50%;opacity:0;transform:perspective(90vh) rotateX(62deg);background:radial-gradient(closest-side,transparent 86%,rgba(255,232,190,.16) 89%,rgba(255,232,190,.16) 91%,transparent 95%),conic-gradient(from calc(var(--a) - var(--w)),transparent 0deg,rgba(255,206,120,.7) calc(var(--w)*.55),#ffe2a0 var(--w),rgba(255,206,120,.7) calc(var(--w)*1.45),transparent calc(var(--w)*2));-webkit-mask:radial-gradient(closest-side,transparent 74%,#000 84%,#000 93%,transparent);mask:radial-gradient(closest-side,transparent 72%,#000 82%,#000 93%,transparent);filter:drop-shadow(0 0 .5rem rgba(255,170,70,.6))}
.b-old{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);transition:opacity .25s;filter:drop-shadow(0 .5rem 1.4rem rgba(18,12,6,.55))}.b-old canvas{display:block;height:100%}
.b-old.side{height:58%;left:23%;top:43%;transform:translate(-50%,-50%) rotate(-2deg);animation:b-side .5s cubic-bezier(.2,.8,.2,1)}@keyframes b-side{from{opacity:0;transform:translate(-50%,-38%) rotate(3deg)}}.b-old.gone{opacity:0}.b-old.thin{opacity:.28}.b-old.good{filter:drop-shadow(0 0 1.1rem rgba(220,154,53,.95))}
.b-old p{position:absolute;left:50%;top:0;transform:translate(-50%,-50%);width:max-content;margin:0;padding:.3rem 1rem .5rem;background:rgba(16,11,7,.82);font-weight:700;font-size:1.05rem;text-align:center}.b-old p i{display:block;height:.3rem;width:11rem;margin:.3rem auto 0;background:linear-gradient(90deg,${C.ochre} var(--k,0%),rgba(234,223,201,.25) 0)}
.b-old:not(.gone)~.b-photo{inset:0}.b-old:not(.gone)~.b-photo :is(i,u,b){display:none}.b-old:not(.gone)~.b-photo p{bottom:.7rem}
.b-was{position:absolute;left:50%;top:0;height:100%;transform:translateX(-50%);opacity:0}.b-was canvas{display:block;height:100%}
.b-print{position:absolute;right:3rem;bottom:8rem;width:19rem;padding:.7rem .7rem .6rem;background:#f4eedf;color:${C.soot};transform:rotate(-3deg);box-shadow:0 .8rem 2rem rgba(18,12,6,.55);transition:opacity .5s,transform .6s cubic-bezier(.2,.8,.2,1);font-size:1.05rem}
.b-print small{display:block;color:#7a6248;font-size:.95rem}.b-print canvas{width:100%;display:block;margin-bottom:.4rem}.b-print.pre{opacity:0;transform:translateY(5rem) rotate(4deg)}
/* banner */
.b-banner{position:absolute;left:2rem;bottom:min(23.5rem,100vh - 13.7rem);max-width:34rem;text-align:left;text-shadow:0 .1rem .3rem rgba(18,12,6,.9),0 0 1.6rem rgba(18,12,6,.8);transition:opacity .5s}
.b-banner{isolation:isolate}.b-banner::before{content:'';position:absolute;inset:-4rem -11rem -3.4rem -7rem;z-index:-1;background:linear-gradient(90deg,rgba(18,12,6,.8),rgba(18,12,6,.66) 52%,rgba(18,12,6,0));-webkit-mask-image:linear-gradient(180deg,transparent,#000 24%,#000 80%,transparent);mask-image:linear-gradient(180deg,transparent,#000 24%,#000 80%,transparent)}
.b-banner.lb{left:4rem;bottom:calc(11vh + 2.2rem)}
/* the end of a mission, in the middle, on the dark */
.b-veil{position:absolute;inset:0;background:radial-gradient(ellipse 62% 46% at 50% 47%,rgba(12,8,4,.72),rgba(12,8,4,.34));animation:b-show .5s}
.b-banner.end{left:50%;bottom:auto;top:46%;transform:translate(-50%,-50%);text-align:center;max-width:min(56rem,86vw);width:max-content;display:grid;justify-items:center}.b-banner.end::before{display:none}.b-banner.end canvas{clip-path:inset(0 50%)}.b-banner.end.in canvas{clip-path:inset(0 0)}.b-banner.end h2{margin-top:1.3rem}.b-banner.end p{max-width:40rem;text-wrap:balance}
.b-banner dl{display:flex;margin:1.6rem 0 0}.b-banner dl div{padding:.1rem 2.2rem;animation:b-in .5s .45s cubic-bezier(.2,.8,.2,1) both}.b-banner dl div+div{border-left:.1rem solid rgba(234,223,201,.35);animation-delay:.6s}.b-banner dl div:nth-child(3){animation-delay:.75s}.b-banner dt{font-size:1.1rem;color:#d8cdb5}.b-banner dd{margin:.1rem 0 0;font:500 1.75rem/1.2 Kufi;word-spacing:.14em;font-variant-numeric:tabular-nums}
.b-banner .go{display:flex;align-items:center;gap:.7rem;margin-top:1.8rem;font-size:1.15rem;animation:b-show .4s .6s both}
.b-banner .near{position:relative;width:min(34rem,56vw);margin:1.5rem 0 0;font-size:1.2rem;line-height:1.35;animation:b-show .3s .1s both}.b-banner .near+.go{margin-top:1.1rem}
.near .at,.near .best{position:relative;left:calc(var(--k)*100%);transform:translateX(calc(var(--k)*-100%));width:max-content;display:flex;gap:.5rem}.near .at{font-weight:700;font-size:1.35rem;margin-bottom:.35rem}.near .at span+span:not(.fa){color:#ffd48a}
.near .bar{position:relative;height:1rem;background:rgba(26,20,17,.75);outline:.12rem solid rgba(234,223,201,.8)}.near .bar i{position:absolute;inset:0;width:calc(var(--k)*100%);background:${C.madder};border-right:.22rem solid ${C.plaster};transform-origin:left;animation:b-near .45s .15s cubic-bezier(.2,.8,.2,1) both}@keyframes b-near{from{transform:scaleX(0)}}
.near .bar u{position:absolute;left:calc(var(--k)*100%);top:-.3rem;bottom:-.55rem;width:.24rem;margin-left:-.12rem;background:#ffd48a}.near .best{margin-top:.6rem;color:#ffd48a}
.near .end{position:absolute;left:calc(100% + 1rem);top:50%;transform:translateY(-50%);white-space:nowrap;color:#d8cdb5}
.b-banner canvas{height:1.8rem;display:block;clip-path:inset(0 100% 0 0);transition:clip-path .9s cubic-bezier(.3,.1,.1,1)}
.b-banner.in canvas{clip-path:inset(0 0)}
.b-banner h2{font:500 4rem/1.1 Kufi;margin:.8rem 0 0}.b-banner .fa{font:500 1.9rem/1.5 Kufi;direction:rtl;width:max-content}.b-banner p{font-size:1.35rem;margin:.3rem 0 0;max-width:30rem}.b-banner dl .fa{width:auto;font:400 1.02rem/1.5 Vazirmatn;word-spacing:0}.b-banner dl dd.fa{font:500 1.35rem/1.45 Kufi;color:#eadfc9}
.b-bar{position:absolute;left:0;right:0;height:11vh;background:#0d0906;transition:transform .6s}
.b-bar.t{top:0;transform:translateY(-101%)}.b-bar.b{bottom:0;transform:translateY(101%)}.b-lb .b-bar{transform:none}
/* narrow window: speech between the small map and the speed */
@media (max-width:1100px){.b-sub{left:17.5rem;right:12rem;width:fit-content;max-width:none;margin:0 auto;transform:none}}
@media (max-width:960px){#ui.titled .b-toasts{top:17rem}}
#ui:has(.b-act:not([hidden])) .b-sub{left:17.5rem;right:24.5rem;width:fit-content;max-width:none;margin:0 auto;transform:none}#ui:has(.b-act:not([hidden])):has(.b-sub:not([hidden])) .b-main{bottom:calc(7.5% + 9.4rem)}
.b-lb .b-sub{left:50%;right:auto;width:max-content;max-width:min(46rem,80vw);margin:0;transform:translateX(-50%);bottom:12.5%}
.b-fade{position:absolute;inset:0;background:#0d0906;opacity:0}
.b-hold{display:none;position:absolute;right:2.6rem;bottom:2.4rem;gap:.8rem}.b-fade.on .b-hold{display:flex;animation:b-show .6s 1.5s both}#ui:has(.b-banner:not([hidden])) .b-hold{display:none}.b-hold i{width:.66rem;height:.66rem;transform:rotate(45deg);background:${C.ochre};animation:b-hold 1.3s infinite both}.b-hold i:nth-child(2){animation-delay:.22s}.b-hold i:nth-child(3){animation-delay:.44s}@keyframes b-hold{0%,65%,100%{opacity:.22}30%{opacity:1}}.calm .b-hold i{animation:none;opacity:.7}
.b-look{position:absolute;left:50%;top:14%;transform:translateX(-50%);font-size:1.15rem;text-shadow:var(--sh)}
.b-skip{position:absolute;right:2.2rem;bottom:3.4vh;display:flex;gap:.6rem;align-items:center;font-size:1.05rem;color:#d8cdb5}
.b-skip .b-key{height:1.7rem;font-size:.95rem}
/* menus */
.b-menu{position:absolute;inset:0;pointer-events:auto}
.b-dim{position:absolute;inset:0;background:rgba(16,10,6,.42)}
.b-rug{position:absolute;top:0;left:5vw;filter:drop-shadow(.6rem 1rem 1.6rem rgba(16,10,6,.6))}
.b-rug>canvas{display:block}
.b-in{position:absolute;display:flex;flex-direction:column}
.b-title-fa{font:500 1.55rem/1.5 Kufi;color:${C.plaster}}
.b-items{display:grid;justify-items:start;gap:.15rem}.b-head{margin-bottom:1.9rem}.many .b-head{margin-bottom:calc(1.5rem*var(--s,1))}#ui .many .b-items{gap:0}#ui .b-items.long{overflow-y:auto;scrollbar-color:${C.ochre} transparent}#ui .many .b-item{font-size:calc(1.3rem*var(--s,1));padding-top:calc(.36rem*var(--s,1));padding-bottom:calc(.4rem*var(--s,1));column-gap:.5rem}#ui .many .b-items .two{font-size:calc(.96rem*var(--s,1))}#ui .many .b-items small{margin-top:.1rem;font-size:calc(.96rem*var(--s,1))}#ui .many .b-item>span.fa{font-size:calc(1.06rem*var(--s,1))}#ui .b-item small span.fa{margin-left:.7rem;font-size:.95em}#ui .b-few{display:flex;gap:.2rem;margin-left:-.1rem}#ui .b-few .b-item{font-size:calc(1.12rem*var(--s,1));padding-right:.3rem}#ui .b-items .b-few .two{font-size:calc(.86rem*var(--s,1));margin-left:.3rem}
#ui .b-item{font:500 1.42rem/1 Kufi;padding:.58rem 1rem .62rem 1.7rem;position:relative;color:${C.plaster}}
.b-item:before{content:'';position:absolute;left:.35rem;top:50%;width:.62rem;height:.62rem;margin-top:-.31rem;transform:rotate(45deg) scale(0);background:${C.ochre};transition:transform .15s}
#ui .b-item[aria-current]{color:#ffd592}.b-item[aria-current]:before{transform:rotate(45deg) scale(1)}#ui .b-item:focus{outline:none;color:#ffd592}.b-item:focus:before{transform:rotate(45deg) scale(1)}
#ui .b-item:focus-visible{outline:none}
#ui .b-item[disabled]{opacity:.45;cursor:default}#ui .b-item[data-id=next]{opacity:1;font-size:1.12rem;color:#f2bd6b;margin-top:.5rem}#ui .b-item[data-id=next] small{white-space:pre-line;line-height:1.6;font-size:1.08rem;color:#d8cdb5}.b-item>span.fa{font-size:1.12rem;margin-left:.7rem;color:#d8cdb5}.b-toast .fa{display:block}.b-toast b .fa{display:inline;margin-left:.4rem}
.b-item small{display:block;word-spacing:0;font:400 1.02rem/1.3 'Alegreya Sans';margin-top:.35rem;color:#d8cdb5}
.b-sheet{position:absolute;background:${C.night};top:0;bottom:0;left:38rem;right:0;padding:3rem min(5rem,5vw) 2rem min(3.6rem,3.6vw);container-type:inline-size;overflow:auto;scrollbar-color:${C.ochre} transparent}
.b-sheet h2{font:500 2.3rem/1.1 Kufi;margin:0 0 1rem}
.b-row{display:grid;grid-template-columns:15rem minmax(12rem,24rem);align-items:center;gap:1.4rem;padding:.36rem 0;font-size:1.2rem}
.b-mine .b-btn{margin:.2rem .6rem .2rem 0!important}.b-row small{display:block;color:#c5b999;font-size:1.02rem;line-height:1.3}
.b-seg{display:flex;flex-wrap:wrap;gap:.35rem}
#ui .b-seg button{padding:.4rem .95rem .45rem;box-shadow:inset 0 0 0 .1rem rgba(234,223,201,.4)}
#ui .b-seg button[aria-checked=true]{background:${C.plaster};color:${C.soot};font-weight:700;box-shadow:none}
#ui .b-seg button:focus-visible,#ui .b-sheet button:focus-visible,.b-row input:focus-visible,.b-side button:focus-visible{outline:.16rem solid ${C.ochre};outline-offset:.15rem}
.b-row input[type=range]{-webkit-appearance:none;appearance:none;width:100%;height:1.6rem;background:none;margin:0;cursor:pointer}
.b-row input::-webkit-slider-runnable-track{height:.4rem;background:linear-gradient(${C.ochre},${C.ochre}) 0/var(--p) 100% no-repeat,rgba(234,223,201,.25)}
.b-row input::-webkit-slider-thumb{-webkit-appearance:none;width:1.05rem;height:1.05rem;margin-top:-.33rem;background:${C.plaster};transform:rotate(45deg)}
.b-row input::-moz-range-track{height:.4rem;background:rgba(234,223,201,.25)}.b-row input::-moz-range-thumb{width:.9rem;height:.9rem;border:0;border-radius:0;background:${C.plaster};transform:rotate(45deg)}
@media (max-height:920px){.b-sheet{padding-top:1.7rem;padding-bottom:.8rem}.b-sheet h2{margin-bottom:.7rem}}
/* a question, and a wait */
.b-ask{margin:0 .35rem 1.2rem;font-size:1.25rem;line-height:1.35}.b-ask b{display:block;font:500 1.5rem Kufi;margin-bottom:.3rem}
.b-wait{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2;padding:1rem 1.6rem;background:${C.night};border-left:0;padding-left:2rem;background:var(--wv) 0 0/.55rem auto repeat-y,${C.night};font:500 1.3rem Kufi;box-shadow:0 0 0 100vmax rgba(16,10,6,.42)}
#ui .b-btn{margin-top:1rem;font:500 1.1rem 'Alegreya Sans';padding:.55rem 1.1rem;color:#fffaf0;background:rgba(234,223,201,.12);border:.1rem solid rgba(234,223,201,.4)}#ui .b-btn:hover,#ui .b-btn:focus{background:#eadfc9;color:#1a1411}
.b-ctl{columns:3 13rem;column-gap:1.8rem;margin-right:calc(1.6rem - min(5rem,5vw))}.b-ctl section{break-inside:avoid;margin-bottom:.9em}
@media (max-width:1380px){.b-sheet{padding-left:min(2.2rem,3vw)}.b-ctl{column-gap:1rem;margin-right:calc(.8rem - min(5rem,5vw));font-size:.94em}}
@container (max-width:28.5rem){.b-row{grid-template-columns:1fr;gap:.3rem;padding:.4rem 0}}
.b-ctl h3{font:500 1.2em Kufi;margin:0 0 .3em;color:#f2bd6b}
.b-ctl dl{display:grid;grid-template-columns:7.2em minmax(0,1fr);gap:.26em .5em;line-height:1.15;margin:0;align-items:center}
.b-ctl dt{display:flex;gap:.22em;flex-wrap:wrap}.b-ctl dd{margin:0}
.b-ctl .b-key{height:1.7em;min-width:1.7em;padding:0 .4em;font-size:.88em;box-shadow:0 .16rem 0 #8d7650}
.b-rng{display:grid;grid-template-columns:1fr 4.2rem;gap:1rem;align-items:center}.b-rng output{font-variant-numeric:tabular-nums;color:#f2bd6b;font-weight:700}
.b-sheet .b-tabs{margin:-.2rem 0 1.3rem;gap:1.8rem}#ui .b-sheet .b-tabs button{font-size:1.22rem}#ui .b-tabs button:hover{opacity:1}.b-sheet .b-row{padding:.55rem 0}
#ui .b-sheet[data-sheet=controls]{padding-top:1.7rem;padding-bottom:.6rem}.b-ctl section:last-child{margin-bottom:0}.b-ctl.pad dl{grid-template-columns:5.4em minmax(0,1fr)}.b-sheet.near .b-ctl dd{display:flex;flex-wrap:wrap;column-gap:.5em}#ui .b-sheet.near .b-ctl dd .two{text-align:left}.b-sheet.near .b-ctl section{margin-bottom:.6em}.b-sheet.near .b-ctl h3{margin-bottom:.15em}#ui .b-sheet.near[data-sheet=controls]{padding-top:1rem}.b-sheet.near h2{display:inline-block;font-size:1.55rem;margin:0 1.6rem .6rem 0}.b-sheet.near .b-tabs{display:inline-flex;gap:1.2rem;margin:0 0 .6rem}#ui .b-sheet.near .b-tabs button{font-size:1.1rem}
.b-say{margin:0 0 1rem;font-size:1.15rem;color:#e5d6b6;min-height:1.5em}.b-own{columns:3 13rem;column-gap:2rem}.b-own section{break-inside:avoid;margin-bottom:1.2rem}.b-own h3{font:500 1.2rem Kufi;margin:0 0 .35rem;color:#f2bd6b}
#ui .b-own button{display:grid;grid-template-columns:1fr auto;align-items:center;text-align:left;column-gap:.8rem;width:100%;padding:.34rem .6rem;font-size:1.12rem;border-bottom:.08rem solid rgba(234,223,201,.16)}#ui .b-own button:hover{background:rgba(234,223,201,.1)}#ui .b-own button.wait{background:#eadfc9;color:#1a1411}.b-own .b-key{grid-column:2;grid-row:1/span 2;height:1.55rem;min-width:1.55rem;padding:0 .4rem;font-size:.92rem}.b-own .b-key.new{background:#f2bd6b}
/* the pause screen: where you stand */
.b-now h2 .fa{white-space:nowrap}.b-now{z-index:1;position:absolute;right:min(7vw,8rem);top:7vh;width:min(27rem,40vw);padding:1.7rem 1.8rem 1.6rem 2.5rem;background:var(--wv) 0 0/.75rem auto repeat-y,rgba(18,34,63,.94);box-shadow:0 1.2rem 2.8rem rgba(12,8,4,.5)}
.b-now .up{color:#f2bd6b;font-size:1.08rem}.b-now h2{font:500 2.3rem/1.15 Kufi;margin:.1rem 0 .5rem;display:flex;align-items:baseline;justify-content:space-between;gap:1rem}.b-now h2 .fa{font:500 1.4rem Kufi;color:#e5d6b6}.b-now>b{display:block;font:500 1.22rem/1.3 Kufi;word-spacing:.14em;margin-top:.8rem}.b-now>b.fa{width:max-content;max-width:100%;margin-top:.2rem}.b-now p{margin:.25rem 0 0;font-size:1.12rem;line-height:1.55;color:#d8cdb5}
.b-now .dots{display:flex;flex-wrap:wrap;gap:.75rem;margin:1.4rem .2rem 1.2rem}.b-now .dots i{width:.72rem;height:.72rem;transform:rotate(45deg);box-shadow:inset 0 0 0 .1rem rgba(234,223,201,.55)}.b-now .dots i.on{background:${C.ochre};box-shadow:none}.b-now .dots i.me{background:${C.plaster};box-shadow:0 0 0 .16rem ${C.madder}}
.b-now dl{margin:0;border-top:.08rem solid rgba(234,223,201,.2);padding-top:.7rem}.b-now dl div{display:flex;justify-content:space-between;padding:.24rem 0;font-size:1.12rem}.b-now dt{color:#d8cdb5}.b-now dd{margin:0;font-weight:700;font-variant-numeric:tabular-nums}
.b-legend{position:absolute;right:2.2rem;bottom:1.5rem;display:flex;gap:1.6rem;font-size:1.08rem;padding:.4rem .9rem;text-shadow:var(--sh);background:rgba(14,9,5,.5)}.b-legend .b-key{text-shadow:none}.b-menu:has(.b-legend) .b-sheet{border-bottom:4.6rem solid ${C.night}}.b-menu:has(.b-sheet) .b-legend{background:none}
.b-menu.come .b-dim{animation:b-show .2s}.b-menu.come .b-rug{animation:b-drop .34s cubic-bezier(.2,.9,.25,1)}.b-menu.come .b-now,.b-menu.come .b-legend{animation:b-show .35s .08s both}.b-sheet.come{animation:b-side-in .26s cubic-bezier(.2,.8,.2,1)}
.calm #ui *{animation-duration:.01s!important;animation-delay:0s!important;transition-duration:.01s!important}
/* full map */
.b-map{position:absolute;inset:0;background:#c9b18c}
.b-map>canvas{position:absolute;inset:0;width:100%;height:100%;cursor:grab;touch-action:none}
.b-side .hd{display:flex;align-items:baseline;justify-content:space-between}.b-side .hd .fa{font:500 1.5rem Kufi}
#ui .b-find{font:500 1.12rem 'Alegreya Sans';width:100%;box-sizing:border-box;padding:.5rem .8rem .55rem;color:#fffaf0;background:rgba(234,223,201,.12);border:0;border-bottom:.14rem solid ${C.ochre};outline:none;border-radius:0}#ui .b-find::placeholder{color:#c5b999}#ui .b-find:focus{background:rgba(234,223,201,.2)}
.b-tabs{display:flex;gap:1.3rem;margin-top:-.2rem}#ui .b-tabs button,.b-pick b,#ui .b-book .tab{word-spacing:.18em}#ui .b-tabs button{font:500 1.08rem Kufi;padding:.2rem 0 .3rem;opacity:.65;border-bottom:.16rem solid transparent}#ui .b-tabs [aria-selected=true]{opacity:1;border-color:${C.ochre}}
.b-tabbody{flex:1;min-height:0;overflow:auto;scrollbar-color:${C.ochre} transparent;display:flex;flex-direction:column;gap:.1rem;padding:0 .5rem;margin:0 -.5rem}.b-inf{margin-top:1.2rem;font-size:1.1rem;line-height:1.5}.b-tabbody>.b-tip{padding-top:1.4rem}
#ui .b-pl{display:grid;grid-template-columns:1.9rem 1fr auto;gap:0 .7rem;align-items:center;width:100%;padding:.36rem .5rem;margin-left:-.5rem;font-size:1.08rem;line-height:1.2}#ui .b-pl canvas{width:1.9rem;height:1.9rem}#ui .b-pl .fa{display:block;text-align:left;font-size:.94rem;color:#c5b999}#ui .b-pl em{font-style:normal;color:#c5b999;font-size:.98rem;white-space:nowrap}#ui .b-pl:hover,#ui .b-pl:focus-visible{background:rgba(234,223,201,.12)}
.b-lay{display:grid;gap:.1rem;margin-bottom:1.1rem}#ui .b-lay button{display:flex;justify-content:space-between;align-items:center;padding:.36rem .5rem;margin:0 -.5rem;font-size:1.1rem;text-align:left}#ui .b-lay button::after{content:'Off';color:#c5b999}#ui .b-lay button[aria-checked=true]::after{content:'On';color:#f2bd6b;font-weight:700}#ui .b-lay button:hover,#ui .b-lay button:focus-visible{background:rgba(234,223,201,.12)}
#ui .b-trip-to{display:grid;grid-template-columns:auto 1fr auto;gap:0 .7rem;align-items:baseline;width:100%;box-sizing:border-box;padding:.45rem .8rem .5rem;background:#1b4f9b;box-shadow:inset 0 0 0 .12rem #f2efe2;color:#f2efe2;font:500 1.12rem Kufi}#ui .b-trip-to .fa{text-align:left;font-size:1rem}#ui .b-trip-to em{font:700 1.08rem 'Alegreya Sans'}#ui .b-trip-to:hover,#ui .b-trip-to:focus-visible{background:#2a68bf}.b-pick p.fa{margin:.3rem 0 0;direction:rtl;text-align:right;font-size:1rem;line-height:1.6}
.b-land{font:500 1.1rem Kufi;color:#f2bd6b;margin:1.1rem 0 .4rem}.b-land small{display:block;font:400 1rem 'Alegreya Sans';color:#d8cdb5;margin-top:.15rem}.b-pick{position:absolute;left:27rem;bottom:1.8rem;background:var(--wv) 0 0/.55rem auto repeat-y,${C.night};box-shadow:0 .5rem 1.4rem rgba(18,12,6,.35);padding:.8rem 1.2rem .9rem 1.6rem;max-width:26rem;font-size:1.1rem}.b-pick[hidden]{display:none}.b-pick b{font:500 1.25rem Kufi}.b-pick .fa{margin-left:.7rem;color:#e5d6b6}.b-pick p{margin:.25rem 0 0}#ui .b-pick button{margin:.6rem 1.2rem 0 0;color:#f2bd6b;border-bottom:.1rem solid rgba(242,189,107,.6)}#ui .b-pick button:hover,#ui .b-pick button:focus-visible{color:#ffe0ae}
.b-zoom{position:absolute;right:1.2rem;top:1.4rem;display:grid;gap:.4rem}#ui .b-zoom button{width:2.8rem;height:2.8rem;background:${C.night};font:500 1.5rem/1 Kufi;text-align:center}#ui .b-zoom .me{font-size:1rem}#ui .b-zoom button:hover,#ui .b-zoom button:focus-visible{background:${C.lapis}}
.b-side{position:absolute;left:0;top:0;bottom:0;width:25rem;background:${C.night};padding:2.4rem 1.6rem 2rem 3.1rem;display:flex;flex-direction:column;gap:1.3rem;overflow:auto;scrollbar-color:${C.ochre} transparent}
.b-side>canvas{position:absolute;left:0;top:0;width:1.75rem;height:100%}
.b-side h2{font:500 2rem/1.1 Kufi;margin:0}.b-side h3{font:500 1.15rem Kufi;margin:0 0 .4rem;color:#f2bd6b}
#ui .b-ms{display:grid;grid-template-columns:.8rem 1fr auto;width:100%;padding:.27rem .5rem;margin-left:-.5rem;gap:0 .9rem;align-items:center}.b-ms i{width:.62rem;height:.62rem;transform:rotate(45deg);box-shadow:inset 0 0 0 .1rem rgba(234,223,201,.55)}.b-ms i.on{background:${C.ochre};box-shadow:none}.b-ms i.me{background:${C.plaster};box-shadow:0 0 0 .14rem ${C.madder}}.b-ms>span{display:flex;flex-wrap:wrap;align-items:baseline;column-gap:.6rem}.b-ms .fa{white-space:nowrap;color:#c5b999;font-size:.98rem}
#ui .b-ms:hover:not([disabled]),#ui .b-ms:focus-visible,#ui .b-ms[aria-expanded=true]{background:rgba(234,223,201,.12)}
#ui .b-ms[disabled]{opacity:.62;cursor:default}.b-ms em{font-style:normal;color:#c5b999;font-size:1rem}.b-sheet .b-ms{max-width:44rem;font-size:1.2rem}.b-sheet .b-city{font:500 1.3rem Kufi;color:#f2bd6b;margin:1.4rem 0 .3rem}.b-hint{margin:.1rem 0 .7rem 1.2rem;max-width:42rem;color:#c5b999;display:flex;flex-wrap:wrap;column-gap:1rem}
.b-more{padding:.1rem .5rem .8rem 1.7rem;animation:b-show .2s}.b-more p{margin:0 0 .5rem;color:#d8cdb5;line-height:1.35}#ui .b-more button{color:#f2bd6b;border-bottom:.1rem solid rgba(242,189,107,.6);margin-right:1.3rem}#ui .b-more button:hover,#ui .b-more button:focus-visible{color:#ffe0ae}
.b-tag{position:absolute;left:0;top:0;max-width:21rem;pointer-events:none;padding:.55rem .9rem .65rem 1.3rem;background:var(--wt) 0 0/.5rem auto repeat-y,${C.night};box-shadow:0 .5rem 1.4rem rgba(18,12,6,.35);font-size:1.05rem;line-height:1.3}.b-tag b{font:500 1.15rem Kufi;word-spacing:.14em}.b-tag .fa{margin-left:.6rem;color:#e5d6b6;font-weight:400}.b-tag p{margin:.15rem 0 0;color:#d8cdb5}
.b-leg{display:grid;grid-template-columns:1fr 1fr;gap:.35rem .8rem;font-size:1.05rem}.b-leg div{display:flex;align-items:center;gap:.55rem}.b-leg canvas,.b-leg i{width:1.2rem;height:1.2rem;flex:none}
.b-tip{margin-top:auto;font-size:1.05rem;color:#d8cdb5}
/* credits */
.b-cred .b-skip{left:0;right:0;bottom:0;justify-content:center;padding:.7rem 0 .9rem;background:#0d0906}
.b-cred{position:absolute;inset:0;pointer-events:auto;background:rgba(13,9,6,.55);text-align:center;text-wrap:balance;overflow:hidden}
.b-roll{position:absolute;left:0;right:0;top:0;padding:0 8vw;will-change:transform}
.b-roll h1{font:500 1.6rem/1.4 Kufi;margin:.5rem 0 0}.b-roll h2{font:500 1.75rem Kufi;color:#f2bd6b;margin:4rem 0 .9rem}.b-roll p{margin:.3rem auto;max-width:46rem;font-size:1.2rem}.b-roll p small{color:#c5b999;font-size:1.02rem}
@media (prefers-reduced-motion:reduce){#ui *{animation-duration:.01s!important;animation-delay:0s!important;transition-duration:.01s!important}.b-print.pre{transform:none}}
`;
