(function(){
'use strict';
var $=function(s,el){return (el||document).querySelector(s)};
var LS={
  get:function(k,d){try{var v=localStorage.getItem(k);return v===null?d:JSON.parse(v)}catch(e){return d}},
  set:function(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}},
  del:function(k){try{localStorage.removeItem(k)}catch(e){}}
};
var esc=function(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var hash=function(s){var h=5381;s='cl|'+s;for(var i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))>>>0;return h.toString(36)};

/* ---------- data ---------- */
var CAT={Java:{tok:'public class',name:'Java',ds:'The language underneath everything'},
  Spring:{tok:'@Controller',name:'Spring',ds:'Spring MVC pages and REST endpoints'},
  Database:{tok:'SELECT *',name:'Database',ds:'SQL and MySQL through JDBC'},
  Frontend:{tok:'<section>',name:'Frontend',ds:'HTML, CSS and JavaScript in the browser'},
  Tools:{tok:'git commit',name:'Tools',ds:'Version control for team projects'}};
var CATS=['Frontend','Java','Spring','Database','Tools'];
var LEVELS=['Beginner','Intermediate','Advanced'];
function mk(id,title,cat,level,featured,desc,ls){
  return {id:id,title:title,cat:cat,level:level,featured:featured,desc:desc,
    lessons:ls.split(';').map(function(x,i){var p=x.split('|');return {id:'l'+(i+1),title:p[0].trim(),min:+p[1]}})};
}
var DEFAULTS=[
 mk('java-basics','Java Fundamentals','Java','Beginner',true,'Syntax, types, control flow and methods. Write, compile and debug your first Java programs.','Setting up the JDK|12;Variables and data types|18;Operators and control flow|22;Loops and arrays|25;Methods and scope|20;Debugging your first program|15'),
 mk('java-oop','Object-Oriented Java','Java','Intermediate',false,'Classes, inheritance, interfaces and the collections framework, with exceptions done properly.','Classes and objects|20;Encapsulation|15;Inheritance and polymorphism|25;Interfaces and abstract classes|22;Collections: List, Set and Map|28;Exceptions|18'),
 mk('spring-mvc','Spring MVC Essentials','Spring','Intermediate',true,'Controllers, views and model binding to build server-rendered pages the way real Spring apps do.','How Spring MVC handles a request|16;Controllers and mappings|24;Models and Thymeleaf views|26;Form handling and validation|28;Services and dependency injection|22;A project structure that scales|14'),
 mk('rest-spring','REST APIs with Spring','Spring','Advanced',false,'JSON endpoints, status codes, validation and error handling for a clean backend API.','REST principles|14;@RestController basics|22;Request bodies and validation|24;Error handling with @ControllerAdvice|20;Testing endpoints|22'),
 mk('sql-jdbc','SQL and JDBC with MySQL','Database','Intermediate',false,'Design tables, query data and connect a Java application to MySQL through JDBC.','Relational basics and keys|18;SELECT, WHERE and ORDER BY|20;Joins and aggregates|28;Creating tables and constraints|20;Connecting with JDBC|25;Prepared statements|18'),
 mk('html-css','HTML and CSS Foundations','Frontend','Beginner',true,'Semantic markup, the box model, flexbox and grid, with type and color that hold up.','Semantic HTML|14;The box model|16;Flexbox layouts|24;CSS Grid|24;Typography and color|18'),
 mk('js-dom','JavaScript DOM and Events','Frontend','Beginner',false,'Select elements, react to clicks and keep state in the page without a framework.','Selecting and changing elements|18;Events and listeners|20;Building a to-do list|26;Fetch and JSON|22;Saving data in localStorage|16'),
 mk('responsive','Responsive Design Principles','Frontend','Intermediate',false,'Mobile-first layouts, media queries and fluid type that work from phone to desktop.','Mobile-first thinking|12;Viewport and fluid units|16;Media queries|20;Responsive images|14;Testing across screen sizes|12'),
 mk('git-github','Git and GitHub Workflow','Tools','Beginner',false,'Commits, branches and pull requests for working in a team.','Repositories and commits|15;Branching and merging|22;Resolving conflicts|20;Pull requests and review|18')
];
var clone=function(o){return JSON.parse(JSON.stringify(o))};

/* ---------- state ---------- */
var courses=LS.get('cl_courses',null);
if(!Array.isArray(courses)||!courses.length)courses=clone(DEFAULTS);
var users=LS.get('cl_users',[]);
if(!Array.isArray(users))users=[];
users=users.filter(function(u){return u.email!=='admin@chalkline.test'});
var ADMIN_EMAIL='ashamobika88@mail.com';
if(!users.some(function(u){return u.email===ADMIN_EMAIL})){
  users.push({name:'Asha',email:ADMIN_EMAIL,hash:hash('asha'),role:'admin'});
}else{users.forEach(function(u){if(u.email===ADMIN_EMAIL&&u.role==='admin')u.hash=hash('asha')})}
LS.set('cl_users',users);
var session=LS.get('cl_session',null);
var user=users.filter(function(u){return u.email===session})[0]||null;
var ekey=function(){return 'cl_enroll_'+(user?user.email:'guest')};
var enroll=LS.get(ekey(),{});
var F={q:'',cat:'All',level:'All',sort:'featured'};
var P=null, timer=null, confirmKey=null, editing=null, authMode='in';
var SIM=30; // lesson seconds per real second at 1x

var byId=function(id){return courses.filter(function(c){return c.id===id})[0]};
var catOf=function(c){return CAT[c.cat]?c.cat:'Java'};
var mins=function(c){return c.lessons.reduce(function(a,l){return a+l.min},0)};
var fmtDur=function(m){var h=Math.floor(m/60),r=m%60;return h?(r?h+'h '+r+'m':h+'h'):r+'m'};
var clock=function(s){s=Math.max(0,Math.floor(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
var isEnrolled=function(id){return !!enroll[id]};
function doneSet(c){var e=enroll[c.id];var s={};if(e)e.done.forEach(function(id){if(c.lessons.some(function(l){return l.id===id}))s[id]=1});return s}
var doneN=function(c){return Object.keys(doneSet(c)).length};
var pct=function(c){return c.lessons.length?Math.round(doneN(c)/c.lessons.length*100):0};
var saveEnroll=function(){LS.set(ekey(),enroll)};
var saveCourses=function(){LS.set('cl_courses',courses)};
var fmtDate=function(d){return new Date(d).toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'})};

var tt;
function toast(m){var t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(tt);tt=setTimeout(function(){t.classList.remove('show')},3000)}

function doEnroll(id){
  var c=byId(id);if(!c||enroll[id])return;
  enroll[id]={done:[],at:new Date().toISOString()};saveEnroll();toast('Enrolled in '+c.title);
}
function setDone(cid,lid,val){
  var e=enroll[cid],c=byId(cid);if(!e||!c)return;
  var s={};e.done.forEach(function(x){s[x]=1});
  if(val)s[lid]=1;else delete s[lid];
  e.done=Object.keys(s);
  var full=c.lessons.every(function(l){return s[l.id]});
  if(full&&!e.completedAt){e.completedAt=new Date().toISOString();toast('Course complete. Your certificate is ready.')}
  else if(!full&&e.completedAt){delete e.completedAt}
  saveEnroll();
}

/* ---------- player ---------- */
function stopTick(){if(timer){clearInterval(timer);timer=null}}
function startTick(){stopTick();timer=setInterval(tick,250)}
function tick(){
  if(!P||!P.playing){stopTick();return}
  var c=byId(P.cid),l=c&&c.lessons.filter(function(x){return x.id===P.lid})[0];
  if(!l){stopTick();P=null;return}
  var total=l.min*60;
  P.t=Math.min(total,P.t+0.25*SIM*P.speed);
  if(P.t>=total){P.playing=false;stopTick();if(isEnrolled(c.id))setDone(c.id,l.id,true);render();return}
  var s=$('#pl-seek');if(s&&document.activeElement!==s)s.value=Math.floor(P.t);
  var tm=$('#pl-time');if(tm)tm.textContent=clock(P.t)+' / '+clock(total);
}
function playerHTML(c){
  if(!P||P.cid!==c.id)return '';
  var idx=c.lessons.findIndex(function(l){return l.id===P.lid});if(idx<0)return '';
  var l=c.lessons[idx],total=l.min*60,ended=P.t>=total;
  return '<section class="player" id="player" aria-label="Lesson player">'+
   '<div class="screen" data-cat="'+catOf(c)+'"><span class="tok" aria-hidden="true">'+esc(CAT[catOf(c)].tok)+'</span><span class="sim">Simulated lesson · '+SIM+'× speed</span>'+
   '<small>Lesson '+(idx+1)+' of '+c.lessons.length+'</small><strong>'+esc(l.title)+'</strong></div>'+
   '<div class="ctl"><button class="btn sm" id="pl-play" data-act="pl-toggle">'+(P.playing?'Pause':(ended?'Replay':'Play'))+'</button>'+
   '<input type="range" id="pl-seek" min="0" max="'+total+'" step="1" value="'+Math.floor(P.t)+'" aria-label="Seek within lesson">'+
   '<span class="mono" id="pl-time">'+clock(P.t)+' / '+clock(total)+'</span>'+
   '<button class="btn ghost sm" data-act="pl-speed" aria-label="Playback speed">'+P.speed+'×</button></div>'+
   '<div class="pnav"><button class="btn ghost sm" data-act="pl-go" data-d="-1"'+(idx===0?' disabled':'')+'>Previous lesson</button>'+
   '<button class="btn ghost sm" data-act="pl-go" data-d="1"'+(idx===c.lessons.length-1?' disabled':'')+'>Next lesson</button></div></section>';
}
function refreshPlayer(){
  if(!P)return;var el=$('#player');if(!el)return;
  el.outerHTML=playerHTML(byId(P.cid));var b=$('#pl-play');if(b)b.focus();
}

/* ---------- views ---------- */
function cardHTML(c){
  var en=isEnrolled(c.id),p=pct(c);
  return '<article class="card" data-cat="'+catOf(c)+'">'+
   '<div class="tile" aria-hidden="true"><span>'+esc(CAT[catOf(c)].tok)+'</span></div>'+
   '<div class="cbody"><div class="tags"><span class="pill">'+esc(c.cat)+'</span><span class="pill plain">'+esc(c.level)+'</span></div>'+
   '<h3><a class="stretch" href="#course-'+c.id+'">'+esc(c.title)+'</a></h3>'+
   '<p class="desc">'+esc(c.desc)+'</p>'+
   '<p class="meta">'+fmtDur(mins(c))+' · '+c.lessons.length+' lessons</p>'+
   (en?'<div class="prog"><div class="bar"><i style="--p:'+p+'%"></i></div><span>'+p+'%</span></div>':'')+
   '</div><div class="cfoot">'+(en?'<span class="enrolled">'+(p===100?'Completed':'Enrolled')+'</span>':'<button class="btn sm" data-act="enroll" data-id="'+c.id+'">Enroll</button>')+'</div></article>';
}
function enrolledList(){
  return courses.filter(function(c){return enroll[c.id]}).sort(function(a,b){return (enroll[b.id].at||'').localeCompare(enroll[a.id].at||'')});
}
var views={
home:function(){
  var feat=courses.filter(function(c){return c.featured}).slice(0,3);if(!feat.length)feat=courses.slice(0,3);
  var inprog=enrolledList().filter(function(c){return pct(c)<100}).slice(0,3);
  var layers=CATS.map(function(k){
    var cs=courses.filter(function(c){return c.cat===k});if(!cs.length)return '';
    var m=cs.reduce(function(a,c){return a+mins(c)},0);
    return '<li><button class="layer" data-cat="'+k+'" data-act="filtercat" data-c="'+k+'"><span class="tk">'+esc(CAT[k].tok)+'</span><span class="ct">'+cs.length+(cs.length===1?' course':' courses')+' · '+fmtDur(m)+'</span><span class="ds">'+esc(CAT[k].name)+': '+esc(CAT[k].ds)+'</span></button></li>';
  }).join('');
  var total=courses.reduce(function(a,c){return a+c.lessons.length},0);
  return '<div class="wrap pg"><section class="hero"><div class="copy"><h1>Build the whole stack, lesson by lesson.</h1>'+
   '<p class="lead">'+courses.length+' short courses covering Java, Spring MVC, SQL and the front end. Enroll, tick off lessons and watch your progress add up. Everything stays on this device.</p>'+
   '<div class="actions"><a class="btn" href="#courses">Browse courses</a><a class="btn ghost" href="#my-courses">My courses</a></div>'+
   '<p class="meta">'+total+' lessons in the catalogue</p></div>'+
   '<div><p class="lbl" style="margin-bottom:8px">What is inside</p><ul class="layers">'+layers+'</ul></div></section>'+
   (inprog.length?'<section class="stack-gap"><div class="sec-h"><h2>Continue learning</h2><a href="#my-courses">All my courses</a></div><div class="grid">'+inprog.map(cardHTML).join('')+'</div></section>':'')+
   '<section class="stack-gap"><div class="sec-h"><h2>Featured courses</h2><a href="#courses">See all courses</a></div><div class="grid">'+feat.map(cardHTML).join('')+'</div></section></div>';
},
courses:function(){
  var cats=CATS.filter(function(k){return courses.some(function(c){return c.cat===k})});
  var chips=['All'].concat(cats).map(function(k){return '<button class="chip" data-act="cat" data-c="'+k+'" aria-pressed="'+(F.cat===k)+'">'+k+'</button>'}).join('');
  var lv=['All'].concat(LEVELS).map(function(k){return '<option'+(F.level===k?' selected':'')+'>'+k+'</option>'}).join('');
  var so=[['featured','Featured first'],['short','Shortest first'],['az','Title A to Z']].map(function(x){return '<option value="'+x[0]+'"'+(F.sort===x[0]?' selected':'')+'>'+x[1]+'</option>'}).join('');
  return '<div class="wrap pg"><div class="stack-gap"><h1>Courses</h1><p class="lead">Pick a course, read what is inside, then enroll when you are ready.</p></div>'+
   '<div class="toolbar"><div class="field grow"><label for="q">Search</label><input id="q" type="search" placeholder="Try spring, sql or flexbox" value="'+esc(F.q)+'"></div>'+
   '<div class="field"><label for="lvl">Level</label><select id="lvl">'+lv+'</select></div>'+
   '<div class="field"><label for="srt">Sort</label><select id="srt">'+so+'</select></div></div>'+
   '<div class="chips" role="group" aria-label="Category">'+chips+'</div>'+
   '<p id="count" class="muted small" aria-live="polite"></p><div id="grid" class="grid"></div></div>';
},
'my-courses':function(){
  var list=enrolledList();
  if(!list.length)return '<div class="wrap pg narrow"><h1>My courses</h1><div class="panel"><p class="lead">You have not enrolled in anything yet. Enroll in a course and it shows up here with your progress.</p><a class="btn" href="#courses">Browse courses</a></div></div>';
  var lessonsDone=0,minsDone=0,certs=0;
  list.forEach(function(c){var d=doneSet(c);c.lessons.forEach(function(l){if(d[l.id]){lessonsDone++;minsDone+=l.min}});if(pct(c)===100)certs++});
  var rows=list.map(function(c){
    var p=pct(c),n=doneN(c);
    return '<article class="mrow" data-cat="'+catOf(c)+'"><div class="tile" aria-hidden="true"><span>'+esc(CAT[catOf(c)].tok)+'</span></div>'+
     '<div class="mb"><h3><a class="stretch" style="position:static" href="#course-'+c.id+'">'+esc(c.title)+'</a></h3>'+
     '<p class="meta">'+n+' of '+c.lessons.length+' lessons · '+fmtDur(mins(c))+' total</p>'+
     '<div class="prog"><div class="bar"><i style="--p:'+p+'%"></i></div><span>'+p+'%</span></div></div>'+
     '<div class="ma"><a class="btn sm" href="#course-'+c.id+'">'+(p===100?'Review':(n?'Continue':'Start'))+'</a>'+
     (p===100?'<a class="btn ghost sm" href="#certificate-'+c.id+'">Certificate</a>':'')+
     '<button class="btn danger sm'+(confirmKey==='leave:'+c.id?' armed':'')+'" data-act="leave" data-id="'+c.id+'">'+(confirmKey==='leave:'+c.id?'Confirm leave':'Leave')+'</button></div></article>';
  }).join('');
  return '<div class="wrap pg"><h1>My courses</h1><div class="stats">'+
   '<div class="stat"><b>'+list.length+'</b><span>Enrolled</span></div><div class="stat"><b>'+lessonsDone+'</b><span>Lessons completed</span></div>'+
   '<div class="stat"><b>'+fmtDur(minsDone)+'</b><span>Time learned</span></div><div class="stat"><b>'+certs+'</b><span>Certificates</span></div></div>'+
   '<div class="stack-gap">'+rows+'</div></div>';
},
course:function(r){
  var c=byId(r.id);
  if(!c)return '<div class="wrap pg narrow"><h1>Course not found</h1><p class="lead">That course does not exist or was removed by an admin.</p><a class="btn" href="#courses">Back to courses</a></div>';
  var en=isEnrolled(c.id),d=doneSet(c),p=pct(c),n=doneN(c);
  var next=c.lessons.filter(function(l){return !d[l.id]})[0];
  var lessons=c.lessons.map(function(l,i){
    var cur=P&&P.cid===c.id&&P.lid===l.id;
    return '<li class="lesson'+(d[l.id]?' is-done':'')+(cur?' is-current':'')+'"><input type="checkbox" data-act="toggle" data-c="'+c.id+'" data-l="'+l.id+'"'+(d[l.id]?' checked':'')+(en?'':' disabled')+' aria-label="Mark complete: '+esc(l.title)+'">'+
     '<div class="ltxt"><span class="ltitle">'+(i+1)+'. '+esc(l.title)+'</span><span class="lmeta">'+l.min+' min'+(en&&next&&next.id===l.id?' <span class="pill">Up next</span>':'')+'</span></div>'+
     (en?'<button class="btn ghost sm" data-act="play" data-c="'+c.id+'" data-l="'+l.id+'">Play</button>':'')+'</li>';
  }).join('');
  var actions=en?
    '<div class="prog"><div class="bar"><i style="--p:'+p+'%"></i></div><span>'+p+'%</span></div><div class="ch-actions">'+
    '<button class="btn" data-act="play" data-c="'+c.id+'" data-l="'+(next?next.id:c.lessons[0].id)+'">'+(p===100?'Watch again':(n?'Continue':'Start course'))+'</button>'+
    (p===100?'<a class="btn ghost" href="#certificate-'+c.id+'">View certificate</a>':'')+
    '<button class="btn danger'+(confirmKey==='leave:'+c.id?' armed':'')+'" data-act="leave" data-id="'+c.id+'">'+(confirmKey==='leave:'+c.id?'Confirm leave':'Leave course')+'</button></div>':
    '<div class="ch-actions"><button class="btn" data-act="enroll" data-id="'+c.id+'">Enroll in this course</button></div>';
  return '<div class="wrap pg"><p class="crumb"><a href="#courses">Courses</a> / '+esc(c.title)+'</p>'+
   '<header class="chero" data-cat="'+catOf(c)+'"><div class="art" aria-hidden="true">'+esc(CAT[catOf(c)].tok)+'</div><div class="ch-body">'+
   '<div class="tags"><span class="pill">'+esc(c.cat)+'</span><span class="pill plain">'+esc(c.level)+'</span></div><h1>'+esc(c.title)+'</h1><p class="lead" style="color:var(--fg)">'+esc(c.desc)+'</p>'+actions+'</div></header>'+
   '<div class="dgrid"><div class="dmain">'+playerHTML(c)+'<h2>Lessons</h2>'+(en?'':'<p class="muted small">Enroll to play lessons and tick them off.</p>')+'<ol class="lessons">'+lessons+'</ol></div>'+
   '<aside class="dside"><h2>At a glance</h2><dl><dt>Category</dt><dd>'+esc(c.cat)+'</dd><dt>Level</dt><dd>'+esc(c.level)+'</dd><dt>Duration</dt><dd>'+fmtDur(mins(c))+'</dd><dt>Lessons</dt><dd>'+c.lessons.length+'</dd>'+(en?'<dt>Done</dt><dd>'+n+' of '+c.lessons.length+'</dd>':'')+'</dl></aside></div></div>';
},
cert:function(r){
  var c=byId(r.id),e=c&&enroll[c.id];
  if(!c||!e||pct(c)<100)return '<div class="wrap pg narrow"><h1>Certificate not ready</h1><p class="lead">Finish every lesson in a course to unlock its certificate.</p><a class="btn" href="#my-courses">Go to My courses</a></div>';
  var name=LS.get('cl_certname','')||(user&&user.name)||'';
  var when=e.completedAt||new Date().toISOString();
  var id='CL-'+c.id.replace(/[^a-z0-9]/gi,'').slice(0,4).toUpperCase()+'-'+hash((name||'learner')+c.id+when).toUpperCase().slice(0,6);
  return '<div class="wrap pg"><p class="crumb"><a href="#my-courses">My courses</a> / Certificate</p>'+
   '<div class="cert" id="cert"><div class="cert-in"><p class="cert-org">Chalkline Learning</p><h1>Certificate of completion</h1><p>This certifies that</p>'+
   '<p class="cert-name">'+(name?esc(name):'Your name here')+'</p><p>has completed all '+c.lessons.length+' lessons of</p><p class="cert-course">'+esc(c.title)+'</p>'+
   '<p>'+fmtDur(mins(c))+' of study · Completed '+fmtDate(when)+'</p>'+
   '<div class="cert-foot"><span>ID '+id+'</span><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29" fill="none" stroke="#0B7A75" stroke-width="2"/><circle cx="32" cy="32" r="23" fill="none" stroke="#0B7A75" stroke-width="1"/><path d="M20 38 L28 24 L32 32 L36 27 L44 38" fill="none" stroke="#0B7A75" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></div></div></div>'+
   '<form class="nameform" id="name-form"><div class="field"><label for="cert-name">Name on certificate</label><input id="cert-name" type="text" maxlength="60" value="'+esc(name)+'" placeholder="Your full name"></div><button class="btn" type="submit">Update name</button><button class="btn ghost" type="button" data-act="copy-id" data-id="'+id+'">Copy certificate ID</button></form>'+
   '<p class="muted small">To keep a copy, take a screenshot of the certificate.</p></div>';
},
admin:function(){
  if(!user||user.role!=='admin')return '<div class="wrap pg narrow"><h1>Admin panel</h1><div class="panel"><p class="lead">Adding and editing courses is limited to admin accounts. Sign in with the admin account, or create an admin account from Sign up.</p><p class="mono small">ashamobika88@mail.com · asha</p><button class="btn" data-act="auth-open" data-mode="in">Sign in</button></div></div>';
  var ed=editing?byId(editing):null;
  var rows=courses.map(function(c){
    var k='del:'+c.id;
    return '<div class="arow"><div class="at"><strong>'+esc(c.title)+(c.featured?' <span class="pill">Featured</span>':'')+'</strong><span class="meta">'+esc(c.cat)+' · '+esc(c.level)+' · '+c.lessons.length+' lessons · '+fmtDur(mins(c))+'</span></div>'+
     '<div class="ab"><button class="btn ghost sm" data-act="edit" data-id="'+c.id+'">Edit</button><button class="btn danger sm'+(confirmKey===k?' armed':'')+'" data-act="del" data-id="'+c.id+'">'+(confirmKey===k?'Confirm delete':'Delete')+'</button></div></div>';
  }).join('');
  var opt=function(arr,val){return arr.map(function(x){return '<option'+(x===val?' selected':'')+'>'+x+'</option>'}).join('')};
  return '<div class="wrap pg"><div class="sec-h"><h1>Admin panel</h1><button class="btn danger sm'+(confirmKey==='reset'?' armed':'')+'" data-act="reset">'+(confirmKey==='reset'?'Confirm restore':'Restore sample courses')+'</button></div>'+
   '<div class="dgrid"><div class="dmain"><h2>Courses ('+courses.length+')</h2><div class="lessons">'+(rows||'<div class="arow"><span class="muted">No courses yet. Add one with the form.</span></div>')+'</div></div>'+
   '<form class="panel" id="admin-form" style="grid-column:1/-1"><h2>'+(ed?'Edit course':'Add a course')+'</h2><div class="aform">'+
   '<div class="field full"><label for="a-title">Title</label><input id="a-title" type="text" maxlength="80" value="'+(ed?esc(ed.title):'')+'"></div>'+
   '<div class="field"><label for="a-cat">Category</label><select id="a-cat">'+opt(CATS,ed?ed.cat:'Java')+'</select></div>'+
   '<div class="field"><label for="a-level">Level</label><select id="a-level">'+opt(LEVELS,ed?ed.level:'Beginner')+'</select></div>'+
   '<div class="field full"><label for="a-desc">Description</label><textarea id="a-desc" maxlength="300" style="min-height:80px">'+(ed?esc(ed.desc):'')+'</textarea></div>'+
   '<div class="field full"><label for="a-lessons">Lessons, one per line as: Title | minutes</label><textarea id="a-lessons" placeholder="Intro to servlets | 15&#10;Request and response | 20">'+(ed?esc(ed.lessons.map(function(l){return l.title+' | '+l.min}).join('\n')):'')+'</textarea></div>'+
   '<label class="check full"><input type="checkbox" id="a-feat"'+(ed&&ed.featured?' checked':'')+'> Show on the home page as featured</label></div>'+
   '<p class="err" id="a-err" role="alert"></p><div class="ch-actions"><button class="btn" type="submit">'+(ed?'Save changes':'Add course')+'</button>'+(ed?'<button class="btn ghost" type="button" data-act="cancel-edit">Cancel</button>':'')+'</div></form></div></div>';
}
};

/* ---------- render ---------- */
function route(){
  var h=location.hash.slice(1)||'home';
  if(h==='home'||h==='courses'||h==='my-courses'||h==='admin')return {name:h};
  if(h.indexOf('course-')===0)return {name:'course',id:h.slice(7)};
  if(h.indexOf('certificate-')===0)return {name:'cert',id:h.slice(12)};
  return {name:'home'};
}
function renderHeader(r){
  var n=Object.keys(enroll).filter(function(id){return byId(id)}).length;
  var nav=[['home','Home'],['courses','Courses'],['my-courses','My courses'+(n?' <span class="count">'+n+'</span>':'')]];
  if(user&&user.role==='admin')nav.push(['admin','Admin']);
  var cur=r.name==='course'?'courses':(r.name==='cert'?'my-courses':r.name);
  $('#nav').innerHTML=nav.map(function(x){return '<a href="#'+x[0]+'"'+(x[0]===cur?' aria-current="page"':'')+'>'+x[1]+'</a>'}).join('');
  $('#acct').innerHTML=user?
    '<span class="who"><span class="av" aria-hidden="true">'+esc((user.name.trim().charAt(0)||'?').toUpperCase())+'</span><span class="wn">'+esc(user.name)+'</span></span><button class="btn ghost sm" data-act="signout">Sign out</button>':
    '<button class="btn ghost sm" data-act="auth-open" data-mode="in">Sign in</button><button class="btn sm" data-act="auth-open" data-mode="up">Sign up</button>';
}
function paintGrid(){
  var g=$('#grid');if(!g)return;
  var q=F.q.trim().toLowerCase();
  var list=courses.filter(function(c){
    return (F.cat==='All'||c.cat===F.cat)&&(F.level==='All'||c.level===F.level)&&(!q||(c.title+' '+c.desc+' '+c.cat+' '+c.level).toLowerCase().indexOf(q)>-1);
  });
  if(F.sort==='short')list.sort(function(a,b){return mins(a)-mins(b)});
  else if(F.sort==='az')list.sort(function(a,b){return a.title.localeCompare(b.title)});
  else list.sort(function(a,b){return (b.featured?1:0)-(a.featured?1:0)});
  $('#count').textContent=list.length+(list.length===1?' course':' courses');
  g.innerHTML=list.length?list.map(cardHTML).join(''):'<div class="panel" style="grid-column:1/-1"><p>No courses match those filters.</p><button class="btn ghost sm" data-act="clear">Clear filters</button></div>';
}
function render(){
  var r=route();
  if(P&&!(r.name==='course'&&r.id===P.cid)){stopTick();P=null}
  renderHeader(r);
  $('#main').innerHTML=views[r.name](r);
  if(r.name==='courses')paintGrid();
}

/* ---------- auth ---------- */
function openAuth(mode){
  authMode=mode;var up=mode==='up';
  $('#modal').innerHTML='<div class="overlay" data-act="auth-close"><div class="dialog" role="dialog" aria-modal="true" aria-labelledby="auth-h">'+
   '<h2 id="auth-h">'+(up?'Create an account':'Welcome back')+'</h2>'+
   '<div class="tabs" role="tablist"><button role="tab" aria-selected="'+!up+'" data-act="auth-tab" data-mode="in">Sign in</button><button role="tab" aria-selected="'+up+'" data-act="auth-tab" data-mode="up">Sign up</button></div>'+
   '<form id="auth-form" class="stack-gap" novalidate>'+
   (up?'<div class="field"><label for="au-name">Name</label><input id="au-name" type="text" autocomplete="name" maxlength="60"></div>':'')+
   '<div class="field"><label for="au-email">Email</label><input id="au-email" type="email" autocomplete="email"></div>'+
   '<div class="field"><label for="au-pass">Password</label><input id="au-pass" type="password" autocomplete="'+(up?'new-password':'current-password')+'"></div>'+
   (up?'<div class="field"><label for="au-role">Account type</label><select id="au-role"><option value="learner">Learner</option><option value="admin">Admin (can edit courses)</option></select></div>':'<p class="small muted">Admin: <span class="mono">ashamobika88@mail.com</span> / <span class="mono">asha</span></p>')+
   '<p class="err" id="au-err" role="alert"></p><button class="btn" type="submit">'+(up?'Create account':'Sign in')+'</button></form>'+
   '<p class="small muted">Accounts live in this browser and nothing is sent anywhere.</p></div></div>';
  var f=$(up?'#au-name':'#au-email');if(f)f.focus();
}
function closeAuth(){$('#modal').innerHTML=''}
function afterIdentityChange(msg){
  enroll=LS.get(ekey(),{});closeAuth();toast(msg);
  if(route().name==='admin'&&(!user||user.role!=='admin')){render()}else render();
}
function submitAuth(){
  var email=$('#au-email').value.trim().toLowerCase(),pass=$('#au-pass').value,err=$('#au-err');
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){err.textContent='Enter a valid email address.';return}
  if(authMode==='up'){
    var name=$('#au-name').value.trim();
    if(!name){err.textContent='Enter your name.';return}
    if(pass.length<6){err.textContent='Use a password of at least 6 characters.';return}
    if(users.some(function(u){return u.email===email})){err.textContent='That email already has an account. Try signing in.';return}
    var u={name:name,email:email,hash:hash(pass),role:$('#au-role').value==='admin'?'admin':'learner'};
    users.push(u);LS.set('cl_users',users);
    var guest=LS.get('cl_enroll_guest',null);
    if(guest&&Object.keys(guest).length){LS.set('cl_enroll_'+email,guest);LS.del('cl_enroll_guest')}
    user=u;session=email;LS.set('cl_session',email);afterIdentityChange('Welcome, '+name);
  }else{
    var m=users.filter(function(x){return x.email===email&&x.hash===hash(pass)})[0];
    if(!m){err.textContent='Email or password does not match an account.';return}
    user=m;session=email;LS.set('cl_session',email);afterIdentityChange('Signed in as '+m.name);
  }
}
function signOut(){user=null;session=null;LS.del('cl_session');enroll=LS.get(ekey(),{});toast('Signed out');if(route().name==='admin')location.hash='#home';else render()}

/* ---------- admin save ---------- */
function slug(t){return t.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40)||'course'}
function saveCourse(){
  var err=$('#a-err');
  var title=$('#a-title').value.trim(),desc=$('#a-desc').value.trim();
  var lines=$('#a-lessons').value.split('\n').map(function(s){return s.trim()}).filter(Boolean);
  if(!title){err.textContent='Enter a course title.';return}
  if(!desc){err.textContent='Enter a short description.';return}
  if(!lines.length){err.textContent='Add at least one lesson, one per line.';return}
  var ed=editing?byId(editing):null,old=ed?ed.lessons:[],used={};
  var lessons=lines.map(function(ln,i){
    var parts=ln.split('|'),t=parts[0].trim()||('Lesson '+(i+1)),m=parseInt(parts[1],10);
    if(!(m>0))m=10;m=Math.min(m,600);
    var o=old.filter(function(x){return x.title.toLowerCase()===t.toLowerCase()&&!used[x.id]})[0];
    var id=o?o.id:'n'+Date.now().toString(36)+i;used[id]=1;
    return {id:id,title:t,min:m};
  });
  var data={title:title,cat:$('#a-cat').value,level:$('#a-level').value,desc:desc,featured:$('#a-feat').checked,lessons:lessons};
  if(ed){Object.keys(data).forEach(function(k){ed[k]=data[k]});toast('Saved '+title)}
  else{data.id=slug(title)+'-'+Math.random().toString(36).slice(2,6);courses.push(data);toast('Added '+title)}
  saveCourses();editing=null;render();
}

/* ---------- events ---------- */
document.addEventListener('click',function(e){
  var b=e.target.closest('[data-act]');if(!b)return;
  var a=b.dataset.act;
  if(a==='auth-close'){if(e.target===b)closeAuth();return}
  var d=b.dataset;
  switch(a){
  case 'enroll':doEnroll(d.id);render();break;
  case 'leave':
    if(confirmKey==='leave:'+d.id){delete enroll[d.id];saveEnroll();confirmKey=null;if(P&&P.cid===d.id){stopTick();P=null}toast('Left the course');render()}
    else{confirmKey='leave:'+d.id;render()}break;
  case 'play':
    P={cid:d.c,lid:d.l,t:0,playing:true,speed:(P&&P.speed)||1};startTick();render();
    var pl=$('#player');if(pl)pl.scrollIntoView({behavior:'smooth',block:'nearest'});break;
  case 'pl-toggle':
    if(!P)break;var cc=byId(P.cid),ll=cc.lessons.filter(function(x){return x.id===P.lid})[0];
    if(P.t>=ll.min*60)P.t=0;P.playing=!P.playing;if(P.playing)startTick();else stopTick();refreshPlayer();break;
  case 'pl-speed':if(!P)break;P.speed=P.speed===1?2:(P.speed===2?4:1);refreshPlayer();break;
  case 'pl-go':
    if(!P)break;var c2=byId(P.cid),i=c2.lessons.findIndex(function(x){return x.id===P.lid})+(+d.d);
    if(i>=0&&i<c2.lessons.length){P.lid=c2.lessons[i].id;P.t=0;P.playing=true;startTick();render()}break;
  case 'cat':F.cat=d.c;render();break;
  case 'filtercat':F.cat=d.c;F.q='';F.level='All';location.hash='#courses';break;
  case 'clear':F={q:'',cat:'All',level:'All',sort:F.sort};render();break;
  case 'auth-open':openAuth(d.mode);break;
  case 'auth-tab':openAuth(d.mode);break;
  case 'signout':signOut();break;
  case 'edit':editing=d.id;render();var t=$('#admin-form');if(t)t.scrollIntoView({behavior:'smooth',block:'start'});break;
  case 'cancel-edit':editing=null;render();break;
  case 'del':
    if(confirmKey==='del:'+d.id){courses=courses.filter(function(c){return c.id!==d.id});saveCourses();confirmKey=null;if(editing===d.id)editing=null;toast('Course deleted');render()}
    else{confirmKey='del:'+d.id;render()}break;
  case 'reset':
    if(confirmKey==='reset'){courses=clone(DEFAULTS);saveCourses();confirmKey=null;editing=null;toast('Sample courses restored');render()}
    else{confirmKey='reset';render()}break;
  case 'copy-id':
    var done=function(){toast('Certificate ID copied')},fail=function(){toast('Copy failed. Select the ID text instead.')};
    try{navigator.clipboard.writeText(d.id).then(done,fail)}catch(x){fail()}break;
  }
});
document.addEventListener('change',function(e){
  var t=e.target;
  if(t.dataset&&t.dataset.act==='toggle'){setDone(t.dataset.c,t.dataset.l,t.checked);render()}
  else if(t.id==='lvl'){F.level=t.value;paintGrid()}
  else if(t.id==='srt'){F.sort=t.value;paintGrid()}
});
document.addEventListener('input',function(e){
  var t=e.target;
  if(t.id==='q'){F.q=t.value;paintGrid()}
  else if(t.id==='pl-seek'&&P){P.t=+t.value;var c=byId(P.cid),l=c&&c.lessons.filter(function(x){return x.id===P.lid})[0];var tm=$('#pl-time');if(tm&&l)tm.textContent=clock(P.t)+' / '+clock(l.min*60)}
});
document.addEventListener('submit',function(e){
  e.preventDefault();var id=e.target.id;
  if(id==='auth-form')submitAuth();
  else if(id==='admin-form')saveCourse();
  else if(id==='name-form'){LS.set('cl_certname',$('#cert-name').value.trim());toast('Name updated');render()}
});
document.addEventListener('keydown',function(e){if(e.key==='Escape')closeAuth()});
window.addEventListener('hashchange',function(){confirmKey=null;window.scrollTo(0,0);render()});
render();
})();
