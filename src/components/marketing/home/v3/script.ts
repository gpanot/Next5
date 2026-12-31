/**
 * Inline vanilla JS for homepage v3 (the page stays a server component).
 * Handles: audience toggle, hero build demo, link forms,
 * nav shadow and the sticky mobile CTA. Scroll reveals, count-ups and the hero
 * intro live in the GSAP layer (src/components/motion), smooth scroll in Lenis.
 * Audience copy is injected as JSON from copy.ts so server and client agree.
 */
import { SPLIT_JS } from '../../../motion/SplitWords';
import { AUDIENCE_COPY } from './copy';

const CORE_JS = String.raw`
  var q=function(s){return document.querySelector(s)};
  var qa=function(s){return Array.prototype.slice.call(document.querySelectorAll(s))};
  var root=document.getElementById("home-v3-root");
  var timers=[],reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
  var urlAud=(new URLSearchParams(location.search).get("for")||"").toLowerCase();
  var current=copy[urlAud]?urlAud:"realtor";

  function setText(sel,v){var el=q(sel);if(el)el.textContent=v}
  // Scroll through Lenis when it runs, so smooth scroll and ScrollTrigger stay in sync.
  function smoothTo(target,offset){
    if(window.__lenis){window.__lenis.scrollTo(target,{offset:offset||0});return}
    if(typeof target==="number"){scrollTo({top:target,behavior:reduce?"auto":"smooth"});return}
    target.scrollIntoView({block:"center",behavior:reduce?"auto":"smooth"});
  }
  function setAud(a){
    current=a;var c=copy[a];
    root.setAttribute("data-aud",a);
    history.replaceState(null,"",a==="realtor"?location.pathname:"?for="+a);
    qa("button[data-aud]").forEach(function(b){b.setAttribute("aria-pressed",b.dataset.aud===a?"true":"false")});
    setSplit(".js-h1a",c.h1);setText(".js-sub",c.sub);
    q(".js-input").placeholder=c.ph;q(".js-input2").placeholder=c.ph;
    setText(".js-s0",c.s0);
    setText(".js-statnum",c.statNum);setText(".js-stattext"," "+c.statText);setText(".js-src",c.src);
    setText(".js-noun",c.noun);setText(".js-photos",c.photos);
    setText(".js-pain1",c.pain1);setText(".js-fit1",c.fit1);
    q(".js-input").value="";runDemo(false);
  }
  function clearT(){timers.forEach(clearTimeout);timers=[]}
  // Hero: the tours play one after the other, then start again. Only the next one is loaded ahead.
  var tours=qa(".js-tour-video"),bars=qa(".js-tour-bar"),tour=0,tourSound=false,tourSeen=true;
  function showTour(n){
    var old=tours[tour],v=tours[n];tour=n;
    v.currentTime=0;v.muted=!tourSound;
    tours.forEach(function(o){o.classList.toggle("on",o===v)});
    if(old!==v)old.pause();
    bars.forEach(function(b,i){b.style.transform="scaleX("+(i<n?1:0)+")"});
    if(tourSeen)v.play().catch(function(){});
    tours[(n+1)%tours.length].preload="auto";
  }
  tours.forEach(function(v,i){
    v.addEventListener("ended",function(){if(i===tour)showTour((i+1)%tours.length)});
    v.addEventListener("timeupdate",function(){if(i===tour&&v.duration)bars[i].style.transform="scaleX("+v.currentTime/v.duration+")"});
  });
  // Off screen the tour pauses, sound included.
  new IntersectionObserver(function(e){
    tourSeen=e[0].isIntersecting;var v=tours[tour];
    if(!q(".js-tour").classList.contains("playing"))return;
    if(tourSeen)v.play().catch(function(){});else v.pause();
  },{threshold:.2}).observe(q(".js-tour"));
  function playTours(){
    q(".js-tour").classList.add("playing");q(".v3side-card").classList.add("mini");
    showTour(0);
  }
  function stopTours(){
    tours[tour].pause();q(".js-tour").classList.remove("playing");q(".v3side-card").classList.remove("mini");
  }
  var muteBtn=q(".js-mute-btn");
  muteBtn.addEventListener("click",function(){
    tourSound=!tourSound;tours[tour].muted=!tourSound;
    muteBtn.classList.toggle("sounding",tourSound);
    muteBtn.setAttribute("aria-label",tourSound?"Turn sound off":"Turn sound on");
  });
  function at(ms,fn){timers.push(setTimeout(fn,ms))}
  function setProgress(pct){var bar=q(".js-progress-bar");if(bar)bar.style.width=pct+"%"}
  // The demo types a sample link in the real field. The field goes back to the visitor on focus.
  var demoText=false;
  function dropDemoText(){if(demoText){demoText=false;q(".js-input").value=""}}
  q(".js-input").addEventListener("focus",dropDemoText);
  function runDemo(typeLink){
    dropDemoText();
    if(q(".js-input").value||document.activeElement===q(".js-input"))typeLink=false;
    clearT();var build=q(".js-build"),items=build.querySelectorAll("li"),th=q(".js-thumbs").children,card=q(".v3side-card");
    build.classList.remove("done");card.classList.remove("done");card.classList.remove("mini");
    stopTours();
    items.forEach(function(li){li.className=""});
    Array.prototype.forEach.call(th,function(t){t.classList.remove("in")});
    setProgress(0);
    if(reduce){items.forEach(function(li){li.className="ok"});build.classList.add("done");return}
    var t=0;
    if(typeLink){var inp=q(".js-input"),s=copy[current].demo,i=0;demoText=true;
      (function type(){if(demoText&&i<=s.length){inp.value=s.slice(0,i++);at(18,type)}})();t=s.length*18+300}
    at(t,function(){items[0].className="on";setProgress(5)});
    for(var k=0;k<th.length;k++){(function(k){at(t+50+k*47,function(){th[k].classList.add("in")})})(k)}
    at(t+500,function(){items[0].className="ok";items[1].className="on";setProgress(40)});
    at(t+833,function(){items[1].className="ok";items[2].className="on";setProgress(72)});
    at(t+1200,function(){items[2].className="ok";items[3].className="ok";setProgress(95)});
    at(t+1433,function(){setProgress(100);build.classList.add("done");card.classList.add("done");
      dropDemoText();
      playTours();});
  }
  qa("button[data-aud]").forEach(function(b){b.addEventListener("click",function(){setAud(b.dataset.aud)})});
  function submitLink(val){
    try{localStorage.setItem("next5-landing-link",val)}catch(x){}
    location.href="/start/brand";
  }
  q(".js-form").addEventListener("submit",function(e){
    e.preventDefault();var val=q(".js-input").value.trim();
    if(!val||demoText||val===copy[current].demo){runDemo(true);return}
    submitLink(val);
  });
  q(".js-form2").addEventListener("submit",function(e){
    e.preventDefault();var val=q(".js-input2").value.trim();
    if(!val){smoothTo(0);at(500,function(){runDemo(true)});return}
    submitLink(val);
  });
`;

const MOTION_JS = String.raw`
  function chrome(){
    var nav=q(".v3nav"),sc=q(".js-sticky-cta"),form=q(".js-form"),fin=q(".v3final-box"),formOut=false,finIn=false;
    function upd(){sc.classList.toggle("on",formOut&&!finIn)}
    addEventListener("scroll",function(){nav.classList.toggle("scrolled",scrollY>8)},{passive:true});
    new IntersectionObserver(function(e){formOut=!e[0].isIntersecting&&e[0].boundingClientRect.top<0;upd()}).observe(form);
    new IntersectionObserver(function(e){finIn=e[0].isIntersecting;upd()}).observe(fin);
  }
  qa('a.v3btn[href="#top"]').forEach(function(a){a.addEventListener("click",function(e){
    var inp=q(".js-input");if(!inp)return;e.preventDefault();
    inp.focus({preventScroll:true});smoothTo(inp,-Math.round(innerHeight/2-inp.offsetHeight/2)+(parseFloat(getComputedStyle(inp).scrollMarginTop)||0));
  })});
  chrome();
  // Start the build demo when the tour is on screen. On phones it sits below
  // the fold, so running it on load would finish before anyone sees it.
  var demoIO=new IntersectionObserver(function(e){
    if(!e[0].isIntersecting)return;demoIO.disconnect();
    var r=q(".js-form").getBoundingClientRect();runDemo(r.top>=0&&r.bottom<=innerHeight);
  },{threshold:.35});
  demoIO.observe(q(".js-tour"));
`;

export function buildHomeScript(): string {
  return `(function(){var copy=${JSON.stringify(AUDIENCE_COPY)};${SPLIT_JS}${CORE_JS}${MOTION_JS}})();`;
}
