/**
 * Inline vanilla JS for homepage v3 (the page stays a server component).
 * Handles: audience toggle, hero videos, sample link typing, link forms,
 * nav shadow and the sticky mobile CTA. Scroll reveals, count-ups and the hero
 * intro live in the GSAP layer (src/components/motion), smooth scroll in Lenis.
 * Audience copy is injected as JSON from copy.ts so server and client agree.
 */
import { SPLIT_JS } from '../../../motion/SplitWords';
import { ZILLOW_HOME_IN_TEXT } from '../../../../lib/listingPhotos';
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
    setText(".js-statnum",c.statNum);setText(".js-stattext"," "+c.statText);setText(".js-src",c.src);
    setText(".js-noun",c.noun);setText(".js-photos",c.photos);
    setText(".js-pain1",c.pain1);setText(".js-fit1",c.fit1);
    clearT();demoText=false;q(".js-input").value="";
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
    q(".js-tour").classList.add("playing");
    showTour(0);
  }
  var muteBtn=q(".js-mute-btn");
  muteBtn.addEventListener("click",function(){
    tourSound=!tourSound;tours[tour].muted=!tourSound;
    muteBtn.classList.toggle("sounding",tourSound);
    muteBtn.setAttribute("aria-label",tourSound?"Turn sound off":"Turn sound on");
  });
  function at(ms,fn){timers.push(setTimeout(fn,ms))}
  // The demo types a sample link in the real field. The field goes back to the visitor on focus.
  var demoText=false;
  function dropDemoText(){if(demoText){demoText=false;q(".js-input").value=""}}
  q(".js-input").addEventListener("focus",dropDemoText);
  function typeDemo(){
    var inp=q(".js-input"),s=copy[current].demo,i=0;
    if(inp.value||document.activeElement===inp)return;
    demoText=true;
    (function type(){if(demoText&&i<=s.length){inp.value=s.slice(0,i++);at(18,type)}})();
    at(s.length*18+1700,dropDemoText);
  }
  qa("button[data-aud]").forEach(function(b){b.addEventListener("click",function(){setAud(b.dataset.aud)})});
  // Both link boxes: only a Zillow home link goes on, with or without https:// and with the text the Zillow app adds.
  function linkForm(formSel,inputSel){
    var inp=q(inputSel),err=q(formSel+" .v3linkerr");
    function say(msg){err.textContent=msg;err.hidden=!msg;if(msg)inp.setAttribute("aria-invalid","true");else inp.removeAttribute("aria-invalid")}
    inp.addEventListener("input",function(){say("")});
    q(formSel).addEventListener("submit",function(e){
      e.preventDefault();
      if(inputSel===".js-input")dropDemoText();
      var val=inp.value.trim(),link=val.match(zillowHome);
      if(!link){say(val?"Paste the Zillow link of one home. It looks like zillow.com/homedetails/…":"Paste your Zillow link first.");inp.focus();return}
      say("");
      try{localStorage.setItem("next5-landing-link","https://"+link[1]+"/")}catch(x){}
      location.href="/start/brand";
    });
  }
  linkForm(".js-form",".js-input");
  linkForm(".js-form2",".js-input2");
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
  // The videos start when they are on screen (on phones they sit below the fold).
  // Reduced motion keeps the still picture.
  if(!reduce){var demoIO=new IntersectionObserver(function(e){
    if(!e[0].isIntersecting)return;demoIO.disconnect();
    playTours();
    var r=q(".js-form").getBoundingClientRect();if(r.top>=0&&r.bottom<=innerHeight)typeDemo();
  },{threshold:.35});
  demoIO.observe(q(".js-tour"));}
`;

export function buildHomeScript(): string {
  return `(function(){var copy=${JSON.stringify(AUDIENCE_COPY)},zillowHome=${String(ZILLOW_HOME_IN_TEXT)};${SPLIT_JS}${CORE_JS}${MOTION_JS}})();`;
}
