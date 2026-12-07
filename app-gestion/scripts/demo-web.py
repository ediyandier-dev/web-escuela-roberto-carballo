# Genera la web de la demo de Batuta (batuta/demo/web/) a partir de la web real, con datos inventados.
# Uso: python3 app-gestion/scripts/demo-web.py   (luego quitar "Olivos 9" en inglés si vuelve a salir)
import re
s=open(''+__import__('os').path.join(__import__('os').path.dirname(__file__),'../../index.html')+'',encoding='utf-8').read()
R=[
('<script src="gestion/config.js"></script>',''),
('function api(fn,body){','function api(fn,body){return new Promise(function(ok){setTimeout(function(){ok(fn==="public_reviews"?[]:true)},400)});'),
('Escuela de Música Roberto Carballo','Escuela de Música Demo'),
('Roberto Carballo Music School','Demo Music School'),
('Roberto <span>Carballo</span>','Escuela <span>Demo</span>'),
('Roberto Carballo','Escuela Demo'),
('calle de los Olivos, 9','calle de la Música, 1'),('Calle de los Olivos, 9','Calle de la Música, 1'),('C. de los Olivos, 9','C. de la Música, 1'),
('03501 Benidorm (Alicante)','28013 Madrid'),('03501 Benidorm, Alicante','28013 Madrid'),('03501 Benidorm','28013 Madrid'),
('Benidorm (Alicante)','Madrid'),('Benidorm, Alicante','Madrid'),('Benidorm','Madrid'),
('https://wa.me/34666281128','https://wa.me/34604835164'),('666 28 11 28','604 83 51 64'),
('https://maps.app.goo.gl/wsk7SrFygNdPqBEB8','https://www.google.com/maps/search/Puerta+del+Sol+Madrid'),
('https://share.google/fVO0oaVVWt2uBtCFj','#opiniones'),
('img/concierto.jpg','img/escenario.jpg'),
]
for a,b in R:
  s=s.replace(a,b)
s=re.sub(r'https://www\.google\.com/maps\?q=[^"]*output=embed','https://www.google.com/maps?q=Puerta%20del%20Sol%2C%20Madrid&amp;z=16&amp;hl=es&amp;output=embed',s)
# reseñas inventadas
rev_old=re.search(r'(<div class="rev rv" id="rev"[^>]*>)(.*?)(</div>\s*<div class="rowbar)',s,re.S)
fake='''
<blockquote><div class="stars" aria-hidden="true">★★★★★</div><p>«Mi hija empezó con 6 años en jardín musical y ahora no suelta el violín. Los profes tienen una paciencia infinita.»</p><cite>Ana M.</cite></blockquote>
<blockquote><div class="stars" aria-hidden="true">★★★★★</div><p>«Empecé guitarra a los 40 sin saber nada. Ambiente cercano y clases que se pasan volando.»</p><cite>Jorge R.</cite></blockquote>
<blockquote><div class="stars" aria-hidden="true">★★★★★</div><p>«Muy bien organizados: te avisan de la clase el día antes y la factura llega por WhatsApp.»</p><cite>Lucía P.</cite></blockquote>
'''
s=s[:rev_old.start(2)]+fake+s[rev_old.end(2):]
for a,b in [('>4,8<','>4,9<'),('data-count="4.8"','data-count="4.9"'),('4,8 de valoración','4,9 de valoración'),('>37<','>52<'),('data-count="37"','data-count="52"'),('37 reseñas','52 reseñas')]:
  s=s.replace(a,b)
# iconos y manifest
s=re.sub(r'<link rel="manifest"[^>]*>\n?','',s)
s=re.sub(r'href="(favicon\.png|icons/[^"]*)"','href="../icons/icon-192.png"',s)
s=s.replace('<head>','<head>\n<meta name="robots" content="noindex">',1)
bar='''<script>
(function(){var b=document.createElement("div");b.id="demo-bar";b.setAttribute("style","position:fixed;left:50%;transform:translateX(-50%);bottom:"+(innerWidth<900?84:14)+"px;z-index:99999;background:#171433;color:#fff;font:600 13px/1.2 system-ui,sans-serif;padding:6px 6px 6px 14px;border-radius:999px;display:flex;gap:6px;align-items:center;box-shadow:0 10px 30px -10px rgba(0,0,0,.5);white-space:nowrap");
function a(l,h,on){return '<a href="'+h+'" style="padding:6px 11px;border-radius:999px;text-decoration:none;color:'+(on?'#171433':'#fff')+';background:'+(on?'#fff':'rgba(255,255,255,.12)')+';font:700 12px system-ui,sans-serif">'+l+'</a>'}
b.innerHTML='<span style="opacity:.85">🎼 Demo</span>'+a("Web","./",true)+a("Dirección","../",false)+a("Profesor","../profesor/?c=DEMO2",false);
document.body.appendChild(b)})();
</script>
</body>'''
s=s.replace('</body>',bar,1)
open(''+__import__('os').path.join(__import__('os').path.dirname(__file__),'../../../batuta/demo/web/index.html')+'','w',encoding='utf-8').write(s)
for w in ['Roberto','Carballo','Olivos','666','Benidorm','Saladina','Salma','Lorenzo','khfmaj','config.js','share.google','concierto','03501']:
  n=s.count(w)
  if n: print('LEFT',w,n,[m.start() for m in re.finditer(w,s)][:3])
