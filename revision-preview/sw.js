/* Cache the full SILE shell. Updates only replace this app’s shell caches. */
const CACHE="sile-revision-preview-shell-v82";
const ASSETS=[
 "./simulation-tools.js?v=26","./simulation-tools.js?v=25","./simulation-tools.js?v=24","./simulation-tools.js?v=23","./simulation-tools.js?v=22","./app.js?v=41","./app.js?v=40","./retrieval-enhancements.js?v=55",
 "./retrieval-enhancements.js?v=54",
 "./simulation-tools.js?v=21","./simulation-tools.js?v=20","./simulation-tools.js?v=19","./simulation-tools.js?v=18","./paper-two-tools.js?v=5","./tools-enhancements.js?v=59",
 "./simulation-tools.js?v=15",
 "./simulation-tools.js?v=14",
 "./paper-two-tools.js?v=2","./simulation-tools.js?v=13",
 "./simulation-tools.js?v=12","./retrieval-enhancements.js?v=52",
 "./app.js?v=39","./tools-enhancements.js?v=58","./retrieval-enhancements.js?v=51","./simulation-tools.js?v=11",
 "./app.js?v=36","./app.js?v=37","./app.js?v=38",
 "./tools-enhancements.js?v=52","./tools-enhancements.js?v=53","./tools-enhancements.js?v=57",
 "./retrieval-enhancements.js?v=50",
 "./simulation-tools.js?v=10",
 "./styles.css?v=27","./styles.css?v=28","./styles.css?v=29",
 "./","./index.html","./reader.html","./offline-study.html","./reading.html","./styles.css?v=23","./styles.css?v=24","./styles.css?v=25","./styles.css?v=26","./app.js?v=28","./app.js?v=30","./app.js?v=31","./app.js?v=32","./app.js?v=33","./app.js?v=34","./app.js?v=35","./calculator-inputs.js?v=1","./study-ux.js?v=23","./tools-enhancements.js?v=23","./tools-enhancements.js?v=43","./simulation-tools.js?v=1","./simulation-tools.js?v=2","./simulation-tools.js?v=3","./simulation-tools.js?v=4","./simulation-tools.js?v=5","./simulation-tools.js?v=6","./simulation-tools.js?v=7","./simulation-tools.js?v=8","./simulation-tools.js?v=9","./tool-law.js?v=1","./tools-enhancements.js?v=47","./tools-enhancements.js?v=48","./tools-enhancements.js?v=49","./tools-enhancements.js?v=50","./tools-enhancements.js?v=51","./paper-two-tools.js?v=1","./tools-enhancements.js?v=46","./tools-enhancements.js?v=45","./tools-enhancements.js?v=44",
 "./retrieval-enhancements.js?v=25","./retrieval-enhancements.js?v=41","./retrieval-enhancements.js?v=42","./retrieval-enhancements.js?v=43","./retrieval-enhancements.js?v=44","./retrieval-enhancements.js?v=45","./retrieval-enhancements.js?v=46","./retrieval-enhancements.js?v=47","./retrieval-enhancements.js?v=48","./retrieval-enhancements.js?v=49","./diagnostic.html","./reset.html","./manifest.webmanifest",
 "./icon-192.png","./icon-512.png","./apple-touch-icon.png"
];
const scope=new URL(self.registration.scope);
const shellAssets=new Set(ASSETS.map(path=>new URL(path,scope).href));
const OWNED_CACHE=/^sile-revision-preview-shell-v/;
self.addEventListener("install",event=>event.waitUntil(
 caches.open(CACHE).then(cache=>cache.addAll(ASSETS.map(path=>new Request(new URL(path,scope),{cache:"reload"}))))
  .then(()=>self.skipWaiting())
));
self.addEventListener("activate",event=>event.waitUntil(
 caches.keys().then(keys=>Promise.all(keys.filter(k=>OWNED_CACHE.test(k)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())
));
async function appRequest(request,navigation){
 const cache=await caches.open(CACHE);
 const path=new URL(request.url).pathname;
 const cached=await cache.match(navigation?new URL(path===scope.pathname?"index.html":path,scope):request);
 return cached||fetch(request);
}
self.addEventListener("fetch",event=>{
 if(event.request.method!=="GET")return;
 const url=new URL(event.request.url);
 const navigation=event.request.mode==="navigate"&&url.origin===scope.origin&&
  [scope.pathname,new URL("index.html",scope).pathname,new URL("reader.html",scope).pathname,new URL("offline-study.html",scope).pathname,new URL("reading.html",scope).pathname].includes(url.pathname);
 if(navigation||shellAssets.has(url.href)){event.respondWith(appRequest(event.request,navigation));return;}
});

