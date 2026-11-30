/* REIMPACT shared page code: header, nav, state selector, data helpers, map, memorial ticker, intro. */
(function(){
  var D = window.REIMPACT_DATA || {metrics:[],latest:{},state_policies:{},memorial:{cases:[]},manifest:{}};
  var STATES = {US:'Nationwide',AL:'Alabama',AK:'Alaska',AZ:'Arizona',AR:'Arkansas',CA:'California',CO:'Colorado',CT:'Connecticut',DE:'Delaware',DC:'District of Columbia',FL:'Florida',GA:'Georgia',HI:'Hawaii',ID:'Idaho',IL:'Illinois',IN:'Indiana',IA:'Iowa',KS:'Kansas',KY:'Kentucky',LA:'Louisiana',ME:'Maine',MD:'Maryland',MA:'Massachusetts',MI:'Michigan',MN:'Minnesota',MS:'Mississippi',MO:'Missouri',MT:'Montana',NE:'Nebraska',NV:'Nevada',NH:'New Hampshire',NJ:'New Jersey',NM:'New Mexico',NY:'New York',NC:'North Carolina',ND:'North Dakota',OH:'Ohio',OK:'Oklahoma',OR:'Oregon',PA:'Pennsylvania',RI:'Rhode Island',SC:'South Carolina',SD:'South Dakota',TN:'Tennessee',TX:'Texas',UT:'Utah',VT:'Vermont',VA:'Virginia',WA:'Washington',WV:'West Virginia',WI:'Wisconsin',WY:'Wyoming'};
  var GRID = {AK:[0,0],ME:[0,10],WI:[1,5],VT:[1,9],NH:[1,10],WA:[2,0],ID:[2,1],MT:[2,2],ND:[2,3],MN:[2,4],IL:[2,5],MI:[2,6],NY:[2,8],MA:[2,9],OR:[3,0],NV:[3,1],WY:[3,2],SD:[3,3],IA:[3,4],IN:[3,5],OH:[3,6],PA:[3,7],NJ:[3,8],CT:[3,9],RI:[3,10],CA:[4,0],UT:[4,1],CO:[4,2],NE:[4,3],MO:[4,4],KY:[4,5],WV:[4,6],VA:[4,7],MD:[4,8],DE:[4,9],AZ:[5,1],NM:[5,2],KS:[5,3],AR:[5,4],TN:[5,5],NC:[5,6],SC:[5,7],DC:[5,8],OK:[6,3],LA:[6,4],MS:[6,5],AL:[6,6],GA:[6,7],HI:[7,0],TX:[7,3],FL:[7,8]};
  var NAV = [['index.html','Overview'],['immigration.html','Immigration'],['crime.html','Crime'],['dei.html','DEI &amp; Transgenderism'],['academia.html','Academia'],['economy.html','Affordability'],['claims.html','Claims vs Truth'],['memorial.html','In Memoriam']];
  var KEY='reimpact.geo', listeners=[];
  function store(get,val){ try{ if(get) return localStorage.getItem(KEY); localStorage.setItem(KEY,val); }catch(e){ return null; } }
  var geo = (function(){ var g=store(true); return STATES[g]?g:'US'; })();

  function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
  function fmt(n,d){ return Number(n).toLocaleString('en-US',{maximumFractionDigits:d==null?1:d}); }

  function chrome(page, extraTools){
    var top=document.getElementById('chrome-top'), bot=document.getElementById('chrome-bottom');
    var opts=Object.keys(STATES).map(function(k){ return '<option value="'+k+'"'+(k===geo?' selected':'')+'>'+STATES[k]+'</option>'; }).join('');
    if(top) top.innerHTML=
      '<div class="strip pad"><div class="wrap"><span>An independent data project. Not a government website.</span><span>Every figure links to its source. Data built '+esc((D.manifest.built||'').slice(0,10))+'.</span></div></div>'+
      '<div class="stick" id="stick"><header class="site-header pad"><div class="wrap">'+
        '<a class="brand" href="index.html"><div class="mark">R</div><div><div class="brand-name">REIMPACT</div><div class="brand-sub">Impact of Republicans in 2026</div></div></a>'+
        '<div class="head-tools">'+(extraTools||'')+'<div class="geo"><label for="geoSel">View</label><select id="geoSel" aria-label="Show figures for">'+opts+'</select></div></div>'+
      '</div></header>'+
      '<nav class="site-nav pad" aria-label="Sections"><div class="wrap">'+NAV.map(function(n){ return '<a href="'+n[0]+'"'+(n[0]===page?' aria-current="page"':'')+'>'+n[1]+'</a>'; }).join('')+'</div></nav></div>';
    if(bot) bot.innerHTML='<footer class="site-footer pad"><div class="wrap"><div style="max-width:620px"><span class="serif" style="font-weight:900;color:#fff">REIMPACT</span> is an independent project. It is not a government website and is not affiliated with any agency whose data it cites.</div><div>Download the data: <a href="data/csv/metrics.csv">CSV</a> · <a href="data/json/metrics.json">JSON</a> · <a href="data/reimpact.xlsx">Excel</a></div></div></footer>';
    var sel=document.getElementById('geoSel');
    if(sel) sel.addEventListener('change',function(){ setGeo(sel.value); });
    var st=document.getElementById('stick');
    if(st){ var on=false; var chk=function(){ var c=window.scrollY>90; if(c!==on){ on=c; st.classList.toggle('compact',c); } }; window.addEventListener('scroll',chk,{passive:true}); chk(); }
  }
  function setGeo(g){ geo=STATES[g]?g:'US'; store(false,geo); var sel=document.getElementById('geoSel'); if(sel) sel.value=geo; listeners.forEach(function(fn){ fn(geo); }); }
  function onGeo(fn){ listeners.push(fn); fn(geo); }

  function latest(id,g){ var m=D.latest[id]; return m ? (m[g||'US']||null) : null; }
  function rows(id,g){ return D.metrics.filter(function(r){ return r.metric_id===id && r.geo===(g||'US'); }); }
  function row(id,g,period){ for(var i=0;i<D.metrics.length;i++){ var r=D.metrics[i]; if(r.metric_id===id&&r.geo===(g||'US')&&r.period===period) return r; } return null; }
  function policy(code){ return D.state_policies[code]||null; }
  function badge(isState, text){ return '<span class="geo-note'+(isState?' state':'')+'">'+esc(text)+'</span>'; }
  function src(r){ return r ? '<a href="'+esc(r.source_url)+'" target="_blank" rel="noopener">'+esc(r.source_name)+'</a>' : ''; }

  /* tile-grid map. opts: {color(code)->css, label(code)->aria text, selected, onPick(code)} */
  function tileMap(el, opts){
    var cells=[]; for(var r=0;r<8;r++) for(var c=0;c<11;c++) cells.push(null);
    Object.keys(GRID).forEach(function(k){ cells[GRID[k][0]*11+GRID[k][1]]=k; });
    el.className='usmap'; el.setAttribute('role','group'); el.setAttribute('aria-label','Map of U.S. states');
    el.innerHTML=cells.map(function(k){
      if(!k) return '<span aria-hidden="true"></span>';
      var col=opts.color(k), light=/^#(F|E|D|C|B[89A-F])/i.test(col)||col.indexOf('flag')>-1;
      return '<button type="button" data-st="'+k+'" aria-pressed="'+(opts.selected===k)+'" aria-label="'+esc(opts.label(k))+'" title="'+esc(opts.label(k))+'" style="background:'+col+';color:'+(light?'#0A2A52':'#fff')+'">'+k+'</button>';
    }).join('');
    el.onclick=function(e){ var b=e.target.closest('[data-st]'); if(b&&opts.onPick) opts.onPick(b.getAttribute('data-st')); };
  }


  /* Real U.S. map (d3 + us-atlas, pre-projected Albers). Nationwide: states colored by governor party
     (Democratic = blue, Republican = red/white/blue stripes) or by a data color. A state selected: that
     state's counties, colored by 2024 presidential result in the same scheme.
     opts: {mode:'party'|'data', dataColor(code), label(code), marker(code)->'full'|'half'|'ring'|null,
            onPick(code), title, forceNational}  */
  var BLUE_D='#2F5FA7', STRIPE='url(#rpStripe)';
  var FIPS2CODE={}; Object.keys(D.state_policies||{}).forEach(function(k){ FIPS2CODE[D.state_policies[k].fips]=k; });
  function party(code){ var p=D.state_policies[code]; return p?p.governor_party:null; }
  function usMap(el, opts){
    opts=opts||{};
    if(!window.d3||!window.topojson||!window.US_ATLAS){ el.innerHTML='<p style="color:#5C6773">Map files not loaded.</p>'; return; }
    var A=window.US_ATLAS, g=opts.forceNational?'US':geo, W=975, H=610;
    var defs='<defs><pattern id="rpStripe" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#fff"/><rect width="3" height="8" fill="#B22234"/><rect x="4" width="3" height="8" fill="#0A2A52"/></pattern></defs>';
    var path=d3.geoPath(), html='', legend='', albers=d3.geoAlbersUsa().scale(1300).translate([487.5,305]);
    function pts(project, filt){
      return (opts.points||[]).filter(filt||function(){return true;}).map(function(p){
        var xy=albers([p.lon,p.lat]); if(!xy) return ''; if(project) xy=project(xy); if(!xy) return '';
        return '<g class="pt"><title>'+esc(p.label)+'</title><circle cx="'+xy[0].toFixed(1)+'" cy="'+xy[1].toFixed(1)+'" r="'+(p.r||6)+'" fill="'+p.fill+'" stroke="'+(p.stroke||'#fff')+'" stroke-width="'+(p.sw||1.5)+'"/></g>';
      }).join('');
    }
    if(g==='US' || !D.state_policies[g]){
      var states=topojson.feature(A,A.objects.states).features;
      html=states.map(function(f){
        var code=FIPS2CODE[f.id]; if(!code) return '';
        var fill = opts.mode==='data' && opts.dataColor ? opts.dataColor(code) : (party(code)==='R'?STRIPE:BLUE_D);
        var c=path.centroid(f), mk=opts.marker?opts.marker(code):null, m='';
        if(mk==='full') m='<circle cx="'+c[0].toFixed(1)+'" cy="'+c[1].toFixed(1)+'" r="7" fill="#fff" stroke="#0A2A52" stroke-width="2.5"/><circle cx="'+c[0].toFixed(1)+'" cy="'+c[1].toFixed(1)+'" r="3.5" fill="#0A2A52"/>';
        else if(mk==='half') m='<circle cx="'+c[0].toFixed(1)+'" cy="'+c[1].toFixed(1)+'" r="7" fill="#fff" stroke="#0A2A52" stroke-width="2.5"/>';
        else if(mk==='ring') m='<circle cx="'+c[0].toFixed(1)+'" cy="'+c[1].toFixed(1)+'" r="7" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="3 2"/>';
        var lab=esc(opts.label?opts.label(code):STATES[code]);
        return '<g class="st" data-st="'+code+'" tabindex="0" role="button" aria-label="'+lab+'"><title>'+lab+'</title><path d="'+path(f)+'" fill="'+fill+'" stroke="#fff" stroke-width="1"/>'+m+'</g>';
      }).join('');
      legend = opts.mode==='data' && opts.legend ? opts.legend : '<span><i style="background:'+BLUE_D+'"></i>Democratic governor</span><span><i style="background:var(--flag);border:1px solid #0A2A52"></i>Republican governor</span>';
      el.innerHTML='<div class="map-title">'+esc(opts.title||'United States')+'</div><svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(opts.title||'Map of the United States')+'">'+defs+html+pts(null)+'</svg><div class="map-key">'+legend+(opts.markerLegend||'')+(opts.pointLegend||'')+'</div>';
    } else {
      var fips=D.state_policies[g].fips, cty=topojson.feature(A,A.objects.counties).features.filter(function(f){ return f.id.slice(0,2)===fips; });
      var stF=topojson.feature(A,A.objects.states).features.filter(function(f){ return f.id===fips; })[0];
      var proj=d3.geoIdentity().fitExtent([[10,10],[W-10,H-10]],stF), p2=d3.geoPath(proj), C=window.COUNTY_2024||{}, won={R:0,D:0};
      html=cty.map(function(f){
        var r=C[f.id], fill='#E9EDF2', lab=STATES[g];
        if(r){ var R_=r[1]>r[2]; won[R_?'R':'D']++; fill=R_?STRIPE:BLUE_D; lab=r[0]+': Trump '+r[1]+'%, Harris '+r[2]+'%'; }
        return '<path class="cty" data-fips="'+f.id+'" tabindex="0" d="'+p2(f)+'" fill="'+fill+'" stroke="#fff" stroke-width=".8"><title>'+esc(lab)+'</title></path>';
      }).join('')+'<path d="'+p2(stF)+'" fill="none" stroke="#0A2A52" stroke-width="2" pointer-events="none"/>'+pts(proj,function(p){ return p.state===g || (p.states&&p.states.indexOf(g)>-1); });
      el.innerHTML='<div class="map-title">'+esc(STATES[g])+' by county · 2024 presidential result</div><svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Counties of '+esc(STATES[g])+'">'+defs+html+'</svg>'+
        '<div class="map-key"><span><i style="background:'+BLUE_D+'"></i>Won by Harris (D): '+won.D+'</span><span><i style="background:var(--flag);border:1px solid #0A2A52"></i>Won by Trump (R): '+won.R+'</span><button type="button" class="map-back">← Back to U.S. map</button></div>';
      el.querySelector('.map-back').onclick=function(){ setGeo('US'); };
    }
    el.classList.add('geomap');
    el.onclick=function(e){
      var cf=e.target.closest('[data-fips]');
      if(cf&&opts.onCounty){ var r=(window.COUNTY_2024||{})[cf.getAttribute('data-fips')]; el.querySelectorAll('.cty.sel').forEach(function(x){ x.classList.remove('sel'); }); cf.classList.add('sel'); opts.onCounty(cf.getAttribute('data-fips'), r); return; }
      var t=e.target.closest('[data-st]'); if(t&&opts.onPick) opts.onPick(t.getAttribute('data-st'));
    };
    el.onkeydown=function(e){ if((e.key==='Enter'||e.key===' ')){ var t=e.target.closest('[data-st]'); if(t&&opts.onPick){ e.preventDefault(); opts.onPick(t.getAttribute('data-st')); } } };
  }

  /* memorial ticker: continuous scroll of names, linking to memorial.html#id */
  function ticker(el){
    var cases=((D.memorial&&D.memorial.cases)||[]).filter(function(c){ return (c.loss_type||'killed')==='killed'; });
    if(!el||!cases.length) return;
    function item(c){
      var ini=c.name.split(' ').map(function(p){return p[0];}).join('').slice(0,2);
      var ph = (c.photo&&c.photo_permission) ? '<img src="'+esc(c.photo)+'" alt="">' : esc(ini);
      var place=[c.city,c.state||c.country].filter(Boolean).join(', ');
      return '<a href="memorial.html#'+esc(c.id)+'"><span class="ph" aria-hidden="true">'+ph+'</span><span><span class="tn">'+esc(c.name)+'</span><br><span class="tm">'+esc(c.age)+' · '+esc(place)+' · '+esc((c.date_of_death||'').slice(0,4))+'</span></span></a>';
    }
    var one=cases.map(item).join(''), reps=Math.max(2, Math.ceil(8/cases.length));
    var set=''; for(var i=0;i<reps;i++) set+=one;
    el.className='ticker';
    el.innerHTML='<div class="ticker-head">Never forget them</div><div class="ticker-track" style="--dur:'+(cases.length*reps*5)+'s">'+set+set.replace(/<a /g,'<a tabindex="-1" aria-hidden="true" ')+'</div>';
  }

  /* opening animation: shown once per browser session */
  function intro(lines){
    var seen=false; try{ seen=sessionStorage.getItem('reimpact.intro')==='1'; sessionStorage.setItem('reimpact.intro','1'); }catch(e){}
    if(seen || (window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    var ov=document.createElement('div'); ov.className='intro'; ov.setAttribute('role','dialog'); ov.setAttribute('aria-label','Introduction');
    ov.innerHTML=lines.map(function(l,i){ return '<div class="l'+(i===lines.length-1?' b':'')+'" aria-hidden="true"></div>'; }).join('')+'<div class="rule"></div><button type="button" class="skip">Skip</button><span class="sr" style="position:absolute;left:-9999px">'+esc(lines.join(' '))+'</span>';
    document.body.appendChild(ov);
    var els=ov.querySelectorAll('.l'), done=false, timers=[];
    function finish(){ if(done) return; done=true; timers.forEach(clearTimeout); ov.classList.add('out'); setTimeout(function(){ ov.remove(); },1300); }
    ov.querySelector('.skip').addEventListener('click',finish);
    document.addEventListener('keydown',function k(e){ if(e.key==='Escape'){ finish(); document.removeEventListener('keydown',k); } });
    var li=0;
    function typeLine(){
      if(li>=lines.length){ ov.querySelector('.rule').classList.add('on'); timers.push(setTimeout(finish,2600)); return; }
      var el=els[li], txt=lines[li], i=0;
      (function step(){
        el.innerHTML=esc(txt.slice(0,i))+'<span class="cur"></span>';
        if(i<txt.length){ i++; timers.push(setTimeout(step, txt[i-1]===' '?60:85)); }
        else { el.innerHTML=esc(txt); li++; timers.push(setTimeout(typeLine,700)); }
      })();
    }
    timers.push(setTimeout(typeLine,500));
  }

  /* small SVG charts shared by pages (viewBox 240x46). colors: 'pre' grey, 'post' flag stripes, or any css color */
  var FLAGDEF='<defs><pattern id="flagP" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="14" height="14" fill="#fff"/><rect width="4" height="14" fill="#B22234"/><rect x="7" width="4" height="14" fill="#0A2A52"/></pattern></defs>';
  function paint(c){ return c==='pre'?'#4A72B8':c==='post'?'url(#flagP)':c; }
  function bars(vals, labels, colors, max, valLabels){
    max=max||Math.max.apply(null,vals.map(Math.abs)); var n=vals.length, w=240/n, s='';
    vals.forEach(function(v,i){
      var h=Math.max(2,Math.abs(v)/max*(valLabels?20:28)), x=i*w+w*0.2, bw=w*0.6, c=paint(colors[i]);
      s+='<rect x="'+x.toFixed(1)+'" y="'+(32-h).toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+h.toFixed(1)+'" fill="'+c+'"'+(colors[i]==='post'?' stroke="#0A2A52" stroke-width=".8"':'')+'/>';
      s+='<text x="'+(x+bw/2).toFixed(1)+'" y="44" font-size="9" text-anchor="middle" fill="#5C6773" font-family="Public Sans">'+labels[i]+'</text>';
      if(valLabels) s+='<text x="'+(x+bw/2).toFixed(1)+'" y="'+(30-h).toFixed(1)+'" font-size="9" font-weight="700" text-anchor="middle" fill="#0A2A52" font-family="Public Sans">'+valLabels[i]+'</text>';
    });
    return '<svg viewBox="0 0 240 46" aria-hidden="true">'+FLAGDEF+s+'</svg>';
  }

  window.REIMPACT = {data:D, STATES:STATES, chrome:chrome, onGeo:onGeo, setGeo:setGeo, geo:function(){return geo;},
    latest:latest, rows:rows, row:row, policy:policy, badge:badge, src:src, esc:esc, fmt:fmt,
    tileMap:tileMap, usMap:usMap, party:party, ticker:ticker, intro:intro, bars:bars};
})();
